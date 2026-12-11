import type { GameResult } from './index';

/**
 * Força (ELO) para mesas de várias pessoas — só para análise; a ordem do ranking continua pelos
 * pontos (proposta em `docs/propostas/2026-12-09-ranking-equilibrado.md`, variante E0):
 *
 * - todo mundo (e todo deck) começa com `ELO_START`;
 * - numa partida de _n_, quem vence "ganha" de cada um dos outros (pares vencedor × perdedor) e o
 *   K de cada par é `ELO_K / (n − 1)`, para um pod de 4 não valer três partidas; empate entre
 *   duas pessoas vale meio a meio; entre dois perdedores não há disputa;
 * - ganhar de quem tem força maior rende mais (e perder para quem tem menor custa mais);
 * - só contam partidas de encontros com 3+ pessoas (tira os 1×1 combinados entre duas pessoas);
 * - não zera com a temporada; as partidas entram em ordem de data (o ELO é sequencial).
 */
export const ELO_START = 1500;
export const ELO_K = 32;
/** Com menos partidas que isso, a força ainda é provisória (mexe muito a cada partida). */
export const ELO_PROVISIONAL_GAMES = 5;
/** Encontros com menos pessoas que isso não contam. */
export const ELO_MIN_EVENT_PLAYERS = 3;

export interface EloGame {
  gameId: string;
  eventId: string;
  playedAt: Date;
  players: readonly { userId: string; deckId?: string | null; result: GameResult }[];
}

export interface EloRating {
  rating: number;
  games: number;
  wins: number;
  /** A variação na última partida (arredondada). */
  last: number;
  provisional: boolean;
}

const SCORE: Record<GameResult, number> = { win: 2, draw: 1, loss: 0 };

/** As partidas que contam: as de encontros em que jogaram 3+ pessoas, na ordem em que aconteceram. */
export function eloGames(games: readonly EloGame[]): EloGame[] {
  const people = new Map<string, Set<string>>();
  for (const g of games) {
    const set = people.get(g.eventId) ?? new Set<string>();
    for (const p of g.players) set.add(p.userId);
    people.set(g.eventId, set);
  }
  return games
    .filter((g) => (people.get(g.eventId)?.size ?? 0) >= ELO_MIN_EVENT_PLAYERS)
    .filter((g) => g.players.length >= 2)
    .sort(
      (a, b) => a.playedAt.getTime() - b.playedAt.getTime() || a.gameId.localeCompare(b.gameId),
    );
}

/** Chance de `a` vencer `b` pela diferença de força. */
export const eloExpected = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));

/**
 * Força de cada participante (`key`: a pessoa ou o deck; `null` fica de fora da partida) ao longo
 * das partidas que contam. As variações de uma partida usam as forças de antes dela.
 */
export function computeElo(
  games: readonly EloGame[],
  key: (player: EloGame['players'][number]) => string | null,
): Map<string, EloRating> {
  const out = new Map<string, EloRating>();
  const get = (k: string) => {
    let r = out.get(k);
    if (!r) {
      r = { rating: ELO_START, games: 0, wins: 0, last: 0, provisional: true };
      out.set(k, r);
    }
    return r;
  };
  for (const game of eloGames(games)) {
    const seats = game.players.flatMap((p) => {
      const k = key(p);
      return k ? [{ k, result: p.result }] : [];
    });
    // O mesmo participante duas vezes (ex.: deck emprestado na mesma mesa) conta uma vez só.
    const unique = [...new Map(seats.map((s) => [s.k, s])).values()];
    if (unique.length < 2) continue;
    const kPair = ELO_K / (unique.length - 1);
    const before = new Map(unique.map((s) => [s.k, get(s.k).rating]));
    const delta = new Map(unique.map((s) => [s.k, 0]));
    for (let i = 0; i < unique.length; i++) {
      for (let j = i + 1; j < unique.length; j++) {
        const a = unique[i]!;
        const b = unique[j]!;
        if (a.result === 'loss' && b.result === 'loss') continue;
        const scoreA =
          SCORE[a.result] > SCORE[b.result] ? 1 : SCORE[a.result] < SCORE[b.result] ? 0 : 0.5;
        const change = kPair * (scoreA - eloExpected(before.get(a.k)!, before.get(b.k)!));
        delta.set(a.k, delta.get(a.k)! + change);
        delta.set(b.k, delta.get(b.k)! - change);
      }
    }
    for (const s of unique) {
      const r = get(s.k);
      const d = delta.get(s.k)!;
      r.rating += d;
      r.games += 1;
      if (s.result === 'win') r.wins += 1;
      r.last = Math.round(d);
      r.provisional = r.games < ELO_PROVISIONAL_GAMES;
    }
  }
  for (const r of out.values()) r.rating = Math.round(r.rating);
  return out;
}
