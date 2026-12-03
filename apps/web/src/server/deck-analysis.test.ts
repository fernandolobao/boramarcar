import { mapScryfallCard } from '@boramarcar/core';
import { getDeck, saveImportedDeck } from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Database } from '@boramarcar/db';
import { ensureArcanaTags, ensureCardDetails } from './deck-analysis';

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const card = (id: string, name: string) =>
  mapScryfallCard({ id, name, cmc: 1, type_line: 'Creature', color_identity: [] });

describe('Bracket Arcana: tags das cartas', () => {
  it('consulta só as cartas sem tag, guarda no cache e não consulta de novo', async () => {
    const owner = await createTestUser(db);
    const deck = await saveImportedDeck(db, {
      ownerId: owner.id,
      deck: {
        name: 'Arcana',
        source: 'text',
        entries: [
          { name: 'Serra Angel', quantity: 1, board: 'mainboard', scryfallId: 'serra' },
          { name: 'Grizzly Bears', quantity: 1, board: 'mainboard', scryfallId: 'bears' },
        ],
      },
      cards: [card('serra', 'Serra Angel'), card('bears', 'Grizzly Bears')],
    });
    const fetchMock = vi.fn(async (url: string) => {
      const q = decodeURIComponent(new URL(url).searchParams.get('q')!);
      if (q.startsWith('otag:evasion ')) return Response.json({ data: [{ name: 'Serra Angel' }] });
      return new Response('{"object":"error"}', { status: 404 });
    });
    expect(await ensureArcanaTags(db, deck.id, fetchMock)).toBe(2);
    const detail = await getDeck(db, { deckId: deck.id, viewerId: owner.id });
    const tagsOf = (name: string) => detail.entries.find((e) => e.name === name)?.card?.arcanaTags;
    expect(tagsOf('Serra Angel')).toEqual(['evasion']);
    expect(tagsOf('Grizzly Bears')).toEqual([]);
    // Já no cache: nenhuma consulta nova.
    const calls = fetchMock.mock.calls.length;
    expect(await ensureArcanaTags(db, deck.id, fetchMock)).toBe(0);
    expect(fetchMock.mock.calls.length).toBe(calls);
  });
});

describe('Bracket Arcana: dados das cartas de cache antigo', () => {
  it('relê no Scryfall só as cartas sem poder/palavras-chave, uma vez', async () => {
    const owner = await createTestUser(db);
    const old = card('old-bears', 'Grizzly Bears');
    const deck = await saveImportedDeck(db, {
      ownerId: owner.id,
      deck: {
        name: 'Cache antigo',
        source: 'text',
        entries: [
          { name: 'Grizzly Bears', quantity: 1, board: 'mainboard', scryfallId: 'old-bears' },
        ],
      },
      // Carta salva antes do Bracket Arcana: sem poder nem palavras-chave.
      cards: [{ ...old, power: null, toughness: null, keywords: null }],
    });
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: [
          {
            id: 'old-bears',
            name: 'Grizzly Bears',
            cmc: 2,
            type_line: 'Creature — Bear',
            color_identity: ['G'],
            power: '2',
            toughness: '2',
            keywords: [],
            set: 'tst',
            collector_number: '1',
            legalities: { commander: 'legal' },
            produced_mana: [],
          },
        ],
        not_found: [],
      }),
    );
    expect(await ensureCardDetails(db, deck.id, fetchMock)).toBe(1);
    const detail = await getDeck(db, { deckId: deck.id, viewerId: owner.id });
    expect(detail.entries[0]!.card).toMatchObject({ power: '2', keywords: [] });
    // Completa: nenhuma consulta nova.
    const calls = fetchMock.mock.calls.length;
    expect(await ensureCardDetails(db, deck.id, fetchMock)).toBe(0);
    expect(fetchMock.mock.calls.length).toBe(calls);
  });
});
