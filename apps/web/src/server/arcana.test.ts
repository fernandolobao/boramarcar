import { mapScryfallCard } from '@boramarcar/core';
import { saveImportedDeck } from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import type { Database } from '@boramarcar/db';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getArcanaView } from './arcana';

vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({
  after: () => {
    throw new Error('fora de uma requisição');
  },
}));

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const card = (id: string, name: string, type: string) =>
  mapScryfallCard({
    id,
    name,
    cmc: 2,
    type_line: type,
    color_identity: ['G'],
    set: 'tst',
    collector_number: id,
  });

describe('Bracket Arcana: Scryfall lento não trava a aba', () => {
  it('com o Scryfall sem responder, calcula com o que há dentro do orçamento de tempo', async () => {
    const owner = await createTestUser(db);
    const deck = await saveImportedDeck(db, {
      ownerId: owner.id,
      deck: {
        name: 'Lento',
        source: 'text',
        format: 'commander',
        entries: [
          { name: 'Bear Commander', quantity: 1, board: 'commander', scryfallId: 'cmd' },
          { name: 'Forest', quantity: 30, board: 'mainboard', scryfallId: 'forest' },
        ],
      },
      // Cache antigo (sem palavras-chave): pediria ao Scryfall para completar.
      cards: [
        { ...card('cmd', 'Bear Commander', 'Legendary Creature — Bear'), keywords: null },
        { ...card('forest', 'Forest', 'Basic Land — Forest'), keywords: null },
      ],
    });
    // O Scryfall nunca responde.
    const hanging = vi.fn(() => new Promise<Response>(() => {}));
    const started = Date.now();
    const view = await getArcanaView(
      db,
      { deckId: deck.id, viewerId: owner.id },
      { fetchFn: hanging, budgetMs: 100 },
    );
    expect(Date.now() - started).toBeLessThan(3000);
    expect(view.result.axes).toHaveLength(6);
    expect(hanging).toHaveBeenCalled();
  });
});
