import type { GameResult } from '../ranking';

/** Uma partida do deck, do ponto de vista de quem o pilotou. */
export interface DeckGame {
  gameId: string;
  playedAt: Date;
  result: GameResult;
  /** Quantas pessoas na mesa (com o deck). */
  players: number;
  /** Turno em que a partida acabou (se foi registrado). */
  winningTurn: number | null;
  /** Começou jogando? `null` quando ninguém registrou quem começou. */
  onThePlay: boolean | null;
  /** Mulligans de quem pilotou (17.9); `null` = não registrado. */
  mulligans?: number | null;
  /** Comandantes dos oponentes ("Atraxa" ou "Thrasios & Tymna"); decks ocultos ficam de fora. */
  opponents: readonly string[];
}

export interface RecordLine {
  games: number;
  wins: number;
  /** Entre 0 e 1. */
  winRate: number;
}

export interface VsCommander extends RecordLine {
  commander: string;
}

export interface DeckPerformance extends RecordLine {
  draws: number;
  /** Chance média de vencer pelo tamanho das mesas (1 ÷ pessoas), entre 0 e 1. */
  expectedWinRate: number;
  /** Turno médio das vitórias (com turno registrado), arredondado a 0,1. */
  averageWinTurn: number | null;
  fastestWin: number | null;
  onThePlay: RecordLine;
  onTheDraw: RecordLine;
  /**
   * Confrontos acima e abaixo do esperado pelo tamanho das mesas (mínimo `minGames` partidas
   * contra o comandante), do melhor para o pior e do pior para o melhor.
   */
  best: VsCommander[];
  worst: VsCommander[];
  /** Os últimos resultados, do mais recente ao mais antigo. */
  recent: GameResult[];
  /**
   * Vitórias por número de mulligans (0, 1 e 2 ou mais), só nas partidas em que os mulligans
   * foram registrados; faixas sem partida ficam de fora.
   */
  byMulligans: (RecordLine & { mulligans: 0 | 1 | 2 })[];
}

const line = (games: number, wins: number): RecordLine => ({
  games,
  wins,
  winRate: games ? wins / games : 0,
});

/**
 * Desempenho de um deck nas partidas (17.9): vitórias e a chance esperada pelo tamanho das mesas
 * (vencer 40% num pod de 4 é muito; numa mesa de 2, é pouco), turno médio e mais rápido das
 * vitórias, começando ou não, e contra quais comandantes vai melhor ou pior. Confronto com menos
 * de `minGames` partidas fica de fora (uma partida não diz nada).
 */
export function deckPerformance(
  games: readonly DeckGame[],
  options: { minGames?: number; top?: number; recent?: number } = {},
): DeckPerformance {
  const minGames = options.minGames ?? 2;
  const top = options.top ?? 3;
  const sorted = [...games].sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime());
  const wins = sorted.filter((g) => g.result === 'win');
  const winTurns = wins.flatMap((g) => (g.winningTurn ? [g.winningTurn] : []));
  const vs = new Map<string, { games: number; wins: number }>();
  for (const g of sorted) {
    for (const commander of new Set(g.opponents)) {
      const v = vs.get(commander) ?? { games: 0, wins: 0 };
      v.games += 1;
      if (g.result === 'win') v.wins += 1;
      vs.set(commander, v);
    }
  }
  const matchups = [...vs]
    .filter(([, v]) => v.games >= minGames)
    .map(([commander, v]) => ({ commander, ...line(v.games, v.wins) }));
  const expectedWinRate = sorted.length
    ? sorted.reduce((sum, g) => sum + 1 / Math.max(2, g.players), 0) / sorted.length
    : 0;
  const byRate = (dir: 1 | -1) => (a: VsCommander, b: VsCommander) =>
    dir * (b.winRate - a.winRate) || b.games - a.games || a.commander.localeCompare(b.commander);
  // Melhor e pior em relação ao esperado pelo tamanho das mesas, não entre si: perder 2 de 3 para
  // um comandante num pod de 4 ainda é acima do esperado (25%).
  const best = matchups
    .filter((m) => m.winRate > expectedWinRate)
    .sort(byRate(1))
    .slice(0, top);
  const worst = matchups
    .filter((m) => m.winRate < expectedWinRate)
    .sort(byRate(-1))
    .slice(0, top);
  const onPlay = sorted.filter((g) => g.onThePlay === true);
  const onDraw = sorted.filter((g) => g.onThePlay === false);
  return {
    ...line(sorted.length, wins.length),
    draws: sorted.filter((g) => g.result === 'draw').length,
    expectedWinRate,
    averageWinTurn: winTurns.length
      ? Math.round((winTurns.reduce((s, t) => s + t, 0) / winTurns.length) * 10) / 10
      : null,
    fastestWin: winTurns.length ? Math.min(...winTurns) : null,
    onThePlay: line(onPlay.length, onPlay.filter((g) => g.result === 'win').length),
    onTheDraw: line(onDraw.length, onDraw.filter((g) => g.result === 'win').length),
    best,
    worst,
    recent: sorted.slice(0, options.recent ?? 10).map((g) => g.result),
    byMulligans: ([0, 1, 2] as const).flatMap((m) => {
      const bucket = sorted.filter(
        (g) => g.mulligans != null && (m === 2 ? g.mulligans >= 2 : g.mulligans === m),
      );
      return bucket.length
        ? [
            {
              mulligans: m,
              ...line(bucket.length, bucket.filter((g) => g.result === 'win').length),
            },
          ]
        : [];
    }),
  };
}
