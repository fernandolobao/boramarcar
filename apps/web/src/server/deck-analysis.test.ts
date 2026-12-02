import { mapScryfallCard } from '@boramarcar/core';
import { getDeck, saveImportedDeck } from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Database } from '@boramarcar/db';
import { ensureArcanaTags } from './deck-analysis';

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
