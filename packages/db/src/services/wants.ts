import { DomainError } from '@boramarcar/core';
import { and, eq, inArray, ne, notInArray, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { collectionCards, deckCards, decks, groupMembers, user } from '../schema';

/** Pessoas dos grupos de `userId` (sem ela), com o nome e se compartilha o que tem. */
async function groupMates(db: Database, userId: string) {
  const mine = await db
    .select({ groupId: groupMembers.groupId })
    .from(groupMembers)
    .where(eq(groupMembers.userId, userId));
  if (!mine.length) return [];
  return db
    .selectDistinct({ userId: user.id, name: user.name, shares: user.shareWantedCards })
    .from(groupMembers)
    .innerJoin(user, eq(user.id, groupMembers.userId))
    .where(
      and(
        inArray(
          groupMembers.groupId,
          mine.map((g) => g.groupId),
        ),
        ne(groupMembers.userId, userId),
      ),
    );
}

/**
 * Cópias livres (na coleção, fora dos decks publicados, sem proxies) de cada pessoa para cada
 * nome de carta. Chave: `userId|nome em minúsculas`.
 */
async function freeCopies(db: Database, userIds: string[], names: string[]) {
  const free = new Map<string, number>();
  if (!userIds.length || !names.length) return free;
  const lower = [...new Set(names.map((n) => n.toLowerCase()))];
  const [owned, used] = await Promise.all([
    db
      .select({
        userId: collectionCards.userId,
        name: sql<string>`lower(${collectionCards.cardName})`,
        quantity: sql<number>`sum(${collectionCards.quantity})`.mapWith(Number),
      })
      .from(collectionCards)
      .where(
        and(
          inArray(collectionCards.userId, userIds),
          inArray(sql`lower(${collectionCards.cardName})`, lower),
        ),
      )
      .groupBy(collectionCards.userId, sql`lower(${collectionCards.cardName})`),
    db
      .select({
        userId: decks.ownerId,
        name: sql<string>`lower(${deckCards.cardName})`,
        quantity: sql<number>`sum(${deckCards.quantity})`.mapWith(Number),
      })
      .from(deckCards)
      .innerJoin(decks, eq(decks.id, deckCards.deckId))
      .where(
        and(
          inArray(decks.ownerId, userIds),
          eq(decks.status, 'published'),
          eq(deckCards.isProxy, false),
          notInArray(deckCards.board, ['maybeboard', 'tokens']),
          inArray(sql`lower(${deckCards.cardName})`, lower),
        ),
      )
      .groupBy(decks.ownerId, sql`lower(${deckCards.cardName})`),
  ]);
  const usedBy = new Map(used.map((u) => [`${u.userId}|${u.name}`, u.quantity]));
  for (const o of owned) {
    const key = `${o.userId}|${o.name}`;
    const n = o.quantity - (usedBy.get(key) ?? 0);
    if (n > 0) free.set(key, n);
  }
  return free;
}

/** Terrenos básicos: num rascunho, não contam como "falta" (todo mundo tem ou arranja). */
const BASICS = new Set(
  ['plains', 'island', 'swamp', 'mountain', 'forest', 'wastes'].flatMap((b) => [
    b,
    `snow-covered ${b}`,
  ]),
);

export interface DeckNeed {
  userId: string;
  deckId: string;
  deckName: string;
  status: 'draft' | 'published';
  /** Nome da carta como está no deck. */
  name: string;
  /** Cópias que faltam neste deck. */
  missing: number;
}

/**
 * O que falta nos decks de cada pessoa (17.5): nos publicados, as proxies (a carta de verdade
 * ainda não está com ela); nos rascunhos, também as cartas sem cópia livre na coleção (fora dos
 * decks publicados). Sem "talvez" e fichas; básicos dos rascunhos não contam.
 */
export async function deckNeeds(db: Database, userIds: string[]): Promise<DeckNeed[]> {
  if (!userIds.length) return [];
  const lines = await db
    .select({
      userId: decks.ownerId,
      deckId: decks.id,
      deckName: decks.name,
      status: decks.status,
      key: sql<string>`lower(${deckCards.cardName})`,
      name: sql<string>`min(${deckCards.cardName})`,
      quantity: sql<number>`sum(${deckCards.quantity})`.mapWith(Number),
      proxies:
        sql<number>`sum(case when ${deckCards.isProxy} then ${deckCards.quantity} else 0 end)`.mapWith(
          Number,
        ),
    })
    .from(deckCards)
    .innerJoin(decks, eq(decks.id, deckCards.deckId))
    .where(
      and(inArray(decks.ownerId, userIds), notInArray(deckCards.board, ['maybeboard', 'tokens'])),
    )
    .groupBy(decks.ownerId, decks.id, decks.name, decks.status, sql`lower(${deckCards.cardName})`);
  const draftNames = lines.filter((l) => l.status === 'draft').map((l) => l.key);
  const free = await freeCopies(
    db,
    [...new Set(lines.filter((l) => l.status === 'draft').map((l) => l.userId))],
    draftNames,
  );
  return lines.flatMap((l) => {
    const status = l.status === 'draft' ? 'draft' : 'published';
    const real = l.quantity - l.proxies;
    const missing =
      status === 'published'
        ? l.proxies
        : BASICS.has(l.key)
          ? 0
          : l.proxies + Math.max(0, real - (free.get(`${l.userId}|${l.key}`) ?? 0));
    return missing > 0
      ? [
          {
            userId: l.userId,
            deckId: l.deckId,
            deckName: l.deckName,
            status,
            name: l.name,
            missing,
          },
        ]
      : [];
  });
}

/** As faltas de uma pessoa, por carta: o maior número que falta num deck e em quais decks. */
function byCard(needs: DeckNeed[]) {
  const map = new Map<
    string,
    { name: string; missing: number; decks: { id: string; name: string; missing: number }[] }
  >();
  for (const n of needs) {
    const key = n.name.toLowerCase();
    const entry = map.get(key) ?? { name: n.name, missing: 0, decks: [] };
    entry.missing = Math.max(entry.missing, n.missing);
    entry.decks.push({ id: n.deckId, name: n.deckName, missing: n.missing });
    map.set(key, entry);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Procuro / Tenho (17.5), para `userId`:
 * - `wants`: o que falta nos decks dela (publicados: proxies; rascunhos: o que não tem livre) e,
 *   para cada carta, quem dos grupos dela tem cópias livres (só quem compartilha);
 * - `iHave`: o que falta nos decks de quem compartilha e ela tem livre;
 * - `sharing`: se ela participa (mostra ao grupo o que falta nos decks dela e o que ela tem livre
 *   disso que o grupo procura). Rascunhos são privados: sem compartilhar, ninguém vê o que falta.
 */
export async function getWantsView(db: Database, userId: string) {
  const [me] = await db
    .select({ shares: user.shareWantedCards })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!me) throw new DomainError('not_found', 'Usuário não encontrado');
  const mates = await groupMates(db, userId);
  const sharers = mates.filter((m) => m.shares);
  const nameOf = new Map(mates.map((m) => [m.userId, m.name]));
  const [mineNeeds, theirNeeds] = await Promise.all([
    deckNeeds(db, [userId]),
    deckNeeds(
      db,
      sharers.map((s) => s.userId),
    ),
  ]);
  const mine = byCard(mineNeeds);
  const [havesOfMine, myFree] = await Promise.all([
    freeCopies(
      db,
      sharers.map((s) => s.userId),
      mine.map((w) => w.name),
    ),
    freeCopies(
      db,
      [userId],
      theirNeeds.map((n) => n.name),
    ),
  ]);
  const wants = mine.map((w) => ({
    ...w,
    haves: sharers
      .map((s) => ({
        userId: s.userId,
        name: s.name,
        free: havesOfMine.get(`${s.userId}|${w.name.toLowerCase()}`) ?? 0,
      }))
      .filter((h) => h.free > 0)
      .sort((a, b) => b.free - a.free || a.name.localeCompare(b.name)),
  }));

  const iHaveByName = new Map<
    string,
    { name: string; free: number; wantedBy: { userId: string; name: string }[] }
  >();
  for (const n of theirNeeds) {
    const key = n.name.toLowerCase();
    const free = myFree.get(`${userId}|${key}`) ?? 0;
    if (!free) continue;
    const entry = iHaveByName.get(key) ?? { name: n.name, free, wantedBy: [] };
    if (!entry.wantedBy.some((p) => p.userId === n.userId))
      entry.wantedBy.push({ userId: n.userId, name: nameOf.get(n.userId) ?? '' });
    iHaveByName.set(key, entry);
  }
  return {
    sharing: me.shares,
    wants,
    iHave: [...iHaveByName.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/**
 * Liga ou desliga participar do Procuro / Tenho: mostrar ao grupo o que falta nos seus decks e,
 * do que o grupo procura, quantas cópias livres você tem.
 */
export async function setWantSharing(db: Database, input: { userId: string; enabled: boolean }) {
  await db.update(user).set({ shareWantedCards: input.enabled }).where(eq(user.id, input.userId));
  return { sharing: input.enabled };
}
