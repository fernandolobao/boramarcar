import { mapScryfallCard, type ImportedDeck } from '@boramarcar/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { createTestDb, createTestUser } from '../testing';
import { addCollectionCard } from './collection';
import { saveImportedDeck } from './decks';
import { collectionCandidates } from './upgrades';

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const murder = mapScryfallCard({
  id: 'murder',
  name: 'Murder',
  cmc: 3,
  mana_cost: '{1}{B}{B}',
  type_line: 'Instant',
  oracle_text: 'Destroy target creature.',
  color_identity: ['B'],
});
const cultivate = mapScryfallCard({
  id: 'cultivate',
  name: 'Cultivate',
  cmc: 3,
  type_line: 'Sorcery',
  oracle_text: 'Search your library for up to two basic land cards…',
  color_identity: ['G'],
});
const sol = mapScryfallCard({ id: 'sol', name: 'Sol Ring', cmc: 1, type_line: 'Artifact' });
const deck = (name: string, entries: ImportedDeck['entries']): ImportedDeck => ({
  name,
  source: 'text',
  entries,
});

describe('melhore com o que você já tem (17.2)', () => {
  it('cartas da coleção com as cópias livres (fora dos outros decks publicados); só o dono', async () => {
    const me = await createTestUser(db);
    // Um deck publicado já usa 1 Murder.
    await saveImportedDeck(db, {
      ownerId: me.id,
      deck: deck('Outro', [
        { name: 'Murder', quantity: 1, board: 'mainboard', scryfallId: 'murder' },
      ]),
      cards: [murder],
    });
    const target = await saveImportedDeck(db, {
      ownerId: me.id,
      deck: deck('Alvo', [
        { name: 'Sol Ring', quantity: 1, board: 'mainboard', scryfallId: 'sol' },
      ]),
      cards: [sol],
    });
    await addCollectionCard(db, { userId: me.id, card: murder, quantity: 1, foil: false });
    await addCollectionCard(db, { userId: me.id, card: cultivate, quantity: 1, foil: true });

    const list = await collectionCandidates(db, { deckId: target.id, userId: me.id });
    const by = Object.fromEntries(list.map((c) => [c.name, c]));
    expect(by.Murder).toMatchObject({ owned: 2, free: 1, colorIdentity: ['B'] });
    expect(by.Cultivate).toMatchObject({ owned: 1, free: 1 });
    expect(by['Sol Ring']).toMatchObject({ owned: 1 });

    const other = await createTestUser(db);
    await expect(
      collectionCandidates(db, { deckId: target.id, userId: other.id }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });
});
