import { periodBounds, personalYearRecap, type RecordDecks } from '@boramarcar/core/integration';
import { and, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { decks, user } from '../schema';
import { listGroupsForUser } from './groups';
import { displayNames } from './recap';
import { loadGroupGames } from './records';

const DEFAULT_TIME_ZONE = 'America/Sao_Paulo';

/**
 * O ano de uma pessoa (17.1), em todos os grupos dela: partidas, vitórias, deck e cores, rival,
 * melhor mês, sequência e decks montados no ano. Só primeiros nomes (dela e do rival), sem nome de
 * grupo, local ou e-mail: a página pode ser compartilhada. `null` se a pessoa não existe, o ano é
 * inválido ou ainda não começou.
 */
export async function getPersonalYearRecap(
  db: Database,
  input: { userId: string; year: string; now?: Date },
) {
  if (!/^\d{4}$/.test(input.year)) return null;
  const [person] = await db
    .select({ name: user.name, timeZone: user.timeZone })
    .from(user)
    .where(eq(user.id, input.userId))
    .limit(1);
  if (!person) return null;
  const timeZone = person.timeZone ?? DEFAULT_TIME_ZONE;
  const now = input.now ?? new Date();
  const bounds = periodBounds(input.year, timeZone)!;
  if (bounds.from > now) return null;

  const groups = await listGroupsForUser(db, input.userId);
  const games: Parameters<typeof personalYearRecap>[0][number][] = [];
  const allDecks: RecordDecks = {};
  for (const group of groups) {
    // Como a própria pessoa vê: decks escondidos dos outros não entram.
    const { list, decks: groupDecks } = await loadGroupGames(db, group.id, input.userId);
    Object.assign(allDecks, groupDecks);
    for (const g of list) {
      if (g.playedAt < bounds.from || g.playedAt >= bounds.to) continue;
      if (!g.players.some((p) => p.userId === input.userId)) continue;
      games.push({ ...g, groupId: group.id });
    }
  }
  const recap = personalYearRecap(games, {
    userId: input.userId,
    year: input.year,
    timeZone,
    decks: allDecks,
  });

  const [built] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(decks)
    .where(
      and(
        eq(decks.ownerId, input.userId),
        gte(decks.createdAt, bounds.from),
        lt(decks.createdAt, bounds.to),
      ),
    );

  const ids = [input.userId, ...(recap.rival ? [recap.rival.userId] : [])];
  const people = await db
    .select({ userId: user.id, name: user.name })
    .from(user)
    .where(inArray(user.id, ids));
  return {
    year: input.year,
    partial: bounds.to > now,
    timeZone,
    recap,
    decksBuilt: built?.count ?? 0,
    names: Object.fromEntries(displayNames(people)) as Record<string, string>,
  };
}
export type PersonalYearRecapView = NonNullable<Awaited<ReturnType<typeof getPersonalYearRecap>>>;
