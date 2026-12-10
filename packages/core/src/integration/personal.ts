import { utcToZonedLocalInput } from '../time';
import type { RecordDecks, RecordGame } from './records';

const WUBRG = ['W', 'U', 'B', 'R', 'G'] as const;

/**
 * O ano de uma pessoa (17.1), em todos os grupos dela: calculado das partidas em que jogou, sem
 * dado novo. Recebe só as partidas do período (já filtradas) que têm a pessoa.
 */
export interface PersonalYearRecap {
  games: number;
  wins: number;
  draws: number;
  /** Vitórias ÷ partidas (0 a 1); `null` sem partidas. */
  winRate: number | null;
  /** Encontros com ao menos uma partida dela. */
  nights: number;
  /** Grupos em que jogou no ano. */
  groups: number;
  /** O deck (pelos comandantes) que mais usou: partidas e vitórias com ele. */
  topDeck: { deckId: string; commanders: string; games: number; wins: number } | null;
  /** Cores mais jogadas (WUBRG), pela identidade dos decks usados, da mais jogada para a menos. */
  colors: { color: (typeof WUBRG)[number]; games: number }[];
  /** Quem mais dividiu mesa com ela, com as vitórias de cada um nessas partidas. */
  rival: { userId: string; games: number; myWins: number; theirWins: number } | null;
  /** Mês ("AAAA-MM") com mais vitórias (empate: o primeiro). */
  bestMonth: { month: string; wins: number } | null;
  /** Maior sequência de vitórias seguidas (2 ou mais). */
  longestStreak: number;
  /** Vitória no turno mais cedo (com turno registrado). */
  fastestWin: number | null;
  /** Partidas por mês, de janeiro a dezembro. */
  activity: { month: string; games: number }[];
}

export function personalYearRecap(
  games: readonly (RecordGame & { groupId: string })[],
  input: { userId: string; year: string; timeZone: string; decks: RecordDecks },
): PersonalYearRecap {
  const { userId, year, timeZone, decks } = input;
  const ordered = [...games].sort((a, b) => a.playedAt.getTime() - b.playedAt.getTime());
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  const perMonth = new Map(months.map((m) => [m, { games: 0, wins: 0 }]));
  const deckUse = new Map<string, { games: number; wins: number }>();
  const colorUse = new Map<string, number>();
  const opponents = new Map<string, { games: number; myWins: number; theirWins: number }>();
  let wins = 0;
  let draws = 0;
  let streak = 0;
  let longestStreak = 0;
  let fastestWin: number | null = null;

  for (const g of ordered) {
    const me = g.players.find((p) => p.userId === userId);
    if (!me) continue;
    const won = me.result === 'win';
    if (won) wins += 1;
    if (me.result === 'draw') draws += 1;
    streak = won ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
    if (won && g.winningTurn !== null && (fastestWin === null || g.winningTurn < fastestWin))
      fastestWin = g.winningTurn;

    const month = perMonth.get(utcToZonedLocalInput(g.playedAt, timeZone).slice(0, 7));
    if (month) {
      month.games += 1;
      if (won) month.wins += 1;
    }

    if (me.deckId && decks[me.deckId]) {
      const use = deckUse.get(me.deckId) ?? { games: 0, wins: 0 };
      use.games += 1;
      if (won) use.wins += 1;
      deckUse.set(me.deckId, use);
      for (const c of decks[me.deckId]!.colorIdentity)
        colorUse.set(c.toUpperCase(), (colorUse.get(c.toUpperCase()) ?? 0) + 1);
    }

    for (const p of g.players) {
      if (p.userId === userId) continue;
      const o = opponents.get(p.userId) ?? { games: 0, myWins: 0, theirWins: 0 };
      o.games += 1;
      if (won) o.myWins += 1;
      if (p.result === 'win') o.theirWins += 1;
      opponents.set(p.userId, o);
    }
  }

  let topDeck: PersonalYearRecap['topDeck'] = null;
  for (const [deckId, use] of deckUse) {
    if (
      !topDeck ||
      use.games > topDeck.games ||
      (use.games === topDeck.games && use.wins > topDeck.wins)
    )
      topDeck = { deckId, commanders: decks[deckId]!.commanders, ...use };
  }

  let rival: PersonalYearRecap['rival'] = null;
  for (const [id, o] of opponents) {
    if (o.games < 2) continue;
    if (
      !rival ||
      o.games > rival.games ||
      (o.games === rival.games && o.theirWins > rival.theirWins)
    )
      rival = { userId: id, ...o };
  }

  let bestMonth: PersonalYearRecap['bestMonth'] = null;
  for (const m of months) {
    const w = perMonth.get(m)!.wins;
    if (w > 0 && (!bestMonth || w > bestMonth.wins)) bestMonth = { month: m, wins: w };
  }

  const played = ordered.filter((g) => g.players.some((p) => p.userId === userId));
  return {
    games: played.length,
    wins,
    draws,
    winRate: played.length ? wins / played.length : null,
    nights: new Set(played.map((g) => g.eventId)).size,
    groups: new Set(played.map((g) => g.groupId)).size,
    topDeck,
    colors: WUBRG.filter((c) => colorUse.has(c))
      .map((color) => ({ color, games: colorUse.get(color)! }))
      .sort((a, b) => b.games - a.games),
    rival,
    bestMonth,
    longestStreak: longestStreak >= 2 ? longestStreak : 0,
    fastestWin,
    activity: months.map((month) => ({ month, games: perMonth.get(month)!.games })),
  };
}
