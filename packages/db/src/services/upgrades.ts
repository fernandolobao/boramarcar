import type { CollectionCandidate } from '@boramarcar/core/analysis';
import { and, eq, isNotNull, ne, notInArray, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { cards, collectionCards, deckCards, decks } from '../schema';
import { requireOwnedDeck } from './decks';

/**
 * Cartas da coleção do dono que podem ajudar o deck (17.2), por nome, com as cópias que tem e as
 * livres (fora dos outros decks publicados dele). Só cartas com dados do Scryfall (texto, cores,
 * legalidade). Só o dono.
 */
export async function collectionCandidates(
  db: Database,
  input: { deckId: string; userId: string },
): Promise<CollectionCandidate[]> {
  await requireOwnedDeck(db, input.deckId, input.userId);
  const [owned, used] = await Promise.all([
    db
      .select({
        name: cards.name,
        quantity: collectionCards.quantity,
        typeLine: cards.typeLine,
        oracleText: cards.oracleText,
        roles: cards.roles,
        colorIdentity: cards.colorIdentity,
        legalities: cards.legalities,
        cmc: cards.cmc,
        manaCost: cards.manaCost,
        imageUri: cards.imageUri,
        edhrecRank: cards.edhrecRank,
      })
      .from(collectionCards)
      .innerJoin(cards, eq(cards.scryfallId, collectionCards.scryfallId))
      .where(and(eq(collectionCards.userId, input.userId), isNotNull(collectionCards.scryfallId))),
    db
      .select({
        name: sql<string>`lower(${deckCards.cardName})`,
        quantity: sql<number>`sum(${deckCards.quantity})`.mapWith(Number),
      })
      .from(deckCards)
      .innerJoin(decks, eq(decks.id, deckCards.deckId))
      .where(
        and(
          eq(decks.ownerId, input.userId),
          eq(decks.status, 'published'),
          ne(decks.id, input.deckId),
          eq(deckCards.isProxy, false),
          notInArray(deckCards.board, ['maybeboard', 'tokens']),
        ),
      )
      .groupBy(sql`lower(${deckCards.cardName})`),
  ]);
  const usedBy = new Map(used.map((u) => [u.name, u.quantity]));
  const byName = new Map<string, CollectionCandidate>();
  for (const row of owned) {
    const key = row.name.toLowerCase();
    const entry = byName.get(key);
    if (entry) {
      entry.owned += row.quantity;
      continue;
    }
    byName.set(key, {
      name: row.name,
      typeLine: row.typeLine,
      oracleText: row.oracleText,
      roles: row.roles,
      colorIdentity: row.colorIdentity,
      legalities: row.legalities,
      cmc: row.cmc,
      manaCost: row.manaCost,
      imageUri: row.imageUri,
      edhrecRank: row.edhrecRank,
      owned: row.quantity,
      free: 0,
    });
  }
  for (const [key, entry] of byName) entry.free = Math.max(0, entry.owned - (usedBy.get(key) ?? 0));
  return [...byName.values()];
}
