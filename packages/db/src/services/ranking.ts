import {
  computeElo,
  computeStandings,
  eloGames,
  pointsTableOf,
  type EloGame,
  type GameRecord,
  type PointsTable,
} from '@boramarcar/core';
import { and, eq, gte, inArray, lt } from 'drizzle-orm';
import type { Database } from '../client';
import { decks, gamePlayers, games, user } from '../schema';
import { requireMembership } from './groups';

export async function getGroupRanking(
  db: Database,
  input: {
    groupId: string;
    userId: string;
    from?: Date;
    to?: Date;
    /** Só partidas deste tipo de jogo. */
    format?: string;
    /** Sem tabela explícita, vale a do grupo (2.7). */
    points?: PointsTable;
  },
) {
  const group = await requireMembership(db, input.groupId, input.userId);
  const points = input.points ?? pointsTableOf(group);
  const rows = await db
    .select({
      gameId: games.id,
      playedAt: games.playedAt,
      userId: gamePlayers.userId,
      name: user.name,
      image: user.image,
      result: gamePlayers.result,
      deckId: gamePlayers.deckId,
    })
    .from(games)
    .innerJoin(gamePlayers, eq(gamePlayers.gameId, games.id))
    .innerJoin(user, eq(user.id, gamePlayers.userId))
    .where(
      and(
        eq(games.groupId, input.groupId),
        input.from ? gte(games.playedAt, input.from) : undefined,
        input.to ? lt(games.playedAt, input.to) : undefined,
        input.format ? eq(games.format, input.format) : undefined,
      ),
    );

  const byGame = new Map<string, GameRecord>();
  const people = new Map<string, { name: string; image: string | null }>();
  for (const row of rows) {
    people.set(row.userId, { name: row.name, image: row.image });
    const game = byGame.get(row.gameId) ?? {
      gameId: row.gameId,
      playedAt: row.playedAt,
      players: [],
    };
    (game.players as GameRecord['players'][number][]).push({
      userId: row.userId,
      result: row.result,
      deckId: row.deckId,
    });
    byGame.set(row.gameId, game);
  }

  return {
    totalGames: byGame.size,
    points,
    standings: computeStandings([...byGame.values()], points).map((s) => ({
      ...s,
      name: people.get(s.userId)?.name ?? s.userId,
      image: people.get(s.userId)?.image ?? null,
    })),
  };
}

/**
 * Força (ELO) do grupo, só para análise (a ordem do ranking continua pelos pontos): cada pessoa e
 * cada deck, com todo o histórico do grupo (não zera com a temporada). Deck privado só aparece
 * para o dono. Ordenado pela força.
 */
export async function getGroupElo(db: Database, input: { groupId: string; userId: string }) {
  await requireMembership(db, input.groupId, input.userId);
  const rows = await db
    .select({
      gameId: games.id,
      eventId: games.eventId,
      playedAt: games.playedAt,
      userId: gamePlayers.userId,
      name: user.name,
      result: gamePlayers.result,
      deckId: gamePlayers.deckId,
    })
    .from(games)
    .innerJoin(gamePlayers, eq(gamePlayers.gameId, games.id))
    .innerJoin(user, eq(user.id, gamePlayers.userId))
    .where(eq(games.groupId, input.groupId));

  const byGame = new Map<string, EloGame & { players: EloGame['players'][number][] }>();
  const names = new Map<string, string>();
  for (const r of rows) {
    names.set(r.userId, r.name);
    const game = byGame.get(r.gameId) ?? {
      gameId: r.gameId,
      eventId: r.eventId,
      playedAt: r.playedAt,
      players: [],
    };
    game.players.push({ userId: r.userId, deckId: r.deckId, result: r.result });
    byGame.set(r.gameId, game);
  }
  const all = [...byGame.values()];
  const counted = eloGames(all).length;
  const people = computeElo(all, (p) => p.userId);
  const deckRatings = computeElo(all, (p) => p.deckId ?? null);

  const deckIds = [...deckRatings.keys()];
  const deckRows = deckIds.length
    ? await db
        .select({
          id: decks.id,
          name: decks.name,
          ownerId: decks.ownerId,
          visibility: decks.visibility,
        })
        .from(decks)
        .where(inArray(decks.id, deckIds))
    : [];
  const byRating = <T extends { rating: number; games: number }>(a: T, b: T) =>
    b.rating - a.rating || b.games - a.games;

  return {
    /** Partidas que entraram na conta (as de encontros com 3+ pessoas). */
    counted,
    total: all.length,
    people: [...people]
      .map(([userId, r]) => ({ userId, name: names.get(userId) ?? '', ...r }))
      .sort(byRating),
    decks: deckRows
      .filter((d) => d.visibility !== 'private' || d.ownerId === input.userId)
      .map((d) => ({
        deckId: d.id,
        name: d.name,
        ownerId: d.ownerId,
        ownerName: names.get(d.ownerId) ?? '',
        ...deckRatings.get(d.id)!,
      }))
      .sort(byRating),
  };
}
