import { DomainError } from '@boramarcar/core';
import { and, eq, inArray, ne, notInArray, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { cardWants, collectionCards, deckCards, decks, groupMembers, user } from '../schema';

const MAX_WANTS = 200;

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

/**
 * Procuro / Tenho (17.5), para `userId`:
 * - `wants`: o que ela procura e, para cada carta, quem dos grupos dela tem cópias livres (só
 *   quem ligou o compartilhamento);
 * - `iHave`: o que o grupo procura e ela tem livre (é a própria coleção: aparece sempre);
 * - `sharing`: se ela mostra ao grupo o que tem.
 */
export async function getWantsView(db: Database, userId: string) {
  const [me] = await db
    .select({ shares: user.shareWantedCards })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!me) throw new DomainError('not_found', 'Usuário não encontrado');
  const [mates, mine] = await Promise.all([
    groupMates(db, userId),
    db
      .select({ id: cardWants.id, name: cardWants.cardName, quantity: cardWants.quantity })
      .from(cardWants)
      .where(eq(cardWants.userId, userId))
      .orderBy(sql`lower(${cardWants.cardName})`),
  ]);
  const sharers = mates.filter((m) => m.shares);
  const nameOf = new Map(mates.map((m) => [m.userId, m.name]));
  const theirWants = mates.length
    ? await db
        .select({ userId: cardWants.userId, name: cardWants.cardName })
        .from(cardWants)
        .where(
          inArray(
            cardWants.userId,
            mates.map((m) => m.userId),
          ),
        )
    : [];
  const [havesOfMine, myFree] = await Promise.all([
    freeCopies(
      db,
      sharers.map((s) => s.userId),
      mine.map((w) => w.name),
    ),
    freeCopies(
      db,
      [userId],
      theirWants.map((w) => w.name),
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
  for (const w of theirWants) {
    const key = w.name.toLowerCase();
    const free = myFree.get(`${userId}|${key}`) ?? 0;
    if (!free) continue;
    const entry = iHaveByName.get(key) ?? { name: w.name, free, wantedBy: [] };
    if (!entry.wantedBy.some((p) => p.userId === w.userId))
      entry.wantedBy.push({ userId: w.userId, name: nameOf.get(w.userId) ?? '' });
    iHaveByName.set(key, entry);
  }
  return {
    sharing: me.shares,
    wants,
    iHave: [...iHaveByName.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** Marca uma carta como procurada (pelo nome certo, já conferido no Scryfall). Repetir não duplica. */
export async function addWant(
  db: Database,
  input: { userId: string; name: string; quantity?: number },
) {
  const quantity = input.quantity ?? 1;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99)
    throw new DomainError('invalid_input', 'Quantidade inválida');
  const [{ count } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(cardWants)
    .where(eq(cardWants.userId, input.userId));
  if (count >= MAX_WANTS)
    throw new DomainError('invalid_input', `No máximo ${MAX_WANTS} cartas procuradas`);
  // O índice único é por nome em minúsculas: atualiza se já existe, senão insere.
  const [existing] = await db
    .select({ id: cardWants.id })
    .from(cardWants)
    .where(
      and(
        eq(cardWants.userId, input.userId),
        eq(sql`lower(${cardWants.cardName})`, input.name.toLowerCase()),
      ),
    )
    .limit(1);
  const [row] = existing
    ? await db.update(cardWants).set({ quantity }).where(eq(cardWants.id, existing.id)).returning()
    : await db
        .insert(cardWants)
        .values({ userId: input.userId, cardName: input.name, quantity })
        .returning();
  return row!;
}

/** Tira uma carta da lista (só a própria pessoa). */
export async function removeWant(db: Database, input: { userId: string; wantId: string }) {
  const removed = await db
    .delete(cardWants)
    .where(and(eq(cardWants.id, input.wantId), eq(cardWants.userId, input.userId)))
    .returning({ id: cardWants.id });
  if (!removed.length) throw new DomainError('not_found', 'Carta não encontrada na sua lista');
}

/** Liga ou desliga mostrar ao grupo as cartas que a pessoa tem e alguém procura. */
export async function setWantSharing(db: Database, input: { userId: string; enabled: boolean }) {
  await db.update(user).set({ shareWantedCards: input.enabled }).where(eq(user.id, input.userId));
  return { sharing: input.enabled };
}
