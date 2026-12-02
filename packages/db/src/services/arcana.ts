import { DomainError, deckListHash, parseBracketSignals, spellbookDeck } from '@boramarcar/core';
import { eq } from 'drizzle-orm';
import type { Database } from '../client';
import { decks } from '../schema';
import { getDeck } from './decks';

/**
 * Dados do Bracket Arcana de um deck (quem pode ver o deck): as cartas, os combos do Commander
 * Spellbook guardados para esta mesma lista e o motor escolhido pelo dono.
 */
export async function getDeckArcanaData(
  db: Database,
  input: { deckId: string; viewerId: string; viewerIsAdmin?: boolean },
) {
  const deck = await getDeck(db, input);
  const [row] = await db
    .select({
      bracketSignals: decks.bracketSignals,
      bracketHash: decks.bracketHash,
      arcanaEngine: decks.arcanaEngine,
    })
    .from(decks)
    .where(eq(decks.id, deck.id));
  const hash = deckListHash(spellbookDeck(deck.entries));
  const signals = row?.bracketHash === hash ? parseBracketSignals(row.bracketSignals) : null;
  return {
    deck,
    combos: signals?.combos ?? [],
    engineOverride: row?.arcanaEngine?.length ? row.arcanaEngine : null,
  };
}

/** O dono escolhe as peças do motor (cartas do deck); `null` volta ao automático. */
export async function setDeckArcanaEngine(
  db: Database,
  input: { deckId: string; userId: string; cards: string[] | null },
) {
  const deck = await getDeck(db, { deckId: input.deckId, viewerId: input.userId });
  if (!deck.isOwner) throw new DomainError('forbidden', 'Só o dono ajusta o motor do deck');
  const cards = input.cards ? [...new Set(input.cards)] : null;
  if (cards) {
    const inDeck = new Set(
      deck.entries
        .filter((e) => e.board === 'commander' || e.board === 'mainboard')
        .map((e) => e.name),
    );
    if (!cards.length || cards.some((name) => !inDeck.has(name)))
      throw new DomainError('invalid_input', 'O motor precisa ser de cartas do deck');
  }
  await db.update(decks).set({ arcanaEngine: cards }).where(eq(decks.id, deck.id));
  return { engine: cards };
}
