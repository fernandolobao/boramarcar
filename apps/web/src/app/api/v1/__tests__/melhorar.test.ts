import { mapScryfallCard } from '@boramarcar/core';
import { addCollectionCard, saveImportedDeck } from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, call, dbMock, sessionMock, testState } from '@/test/api';

vi.mock('@/server/session', () => sessionMock);
vi.mock('@/server/db', () => dbMock);

const route = await import('../decks/[deckId]/upgrades/route');

const card = (id: string, name: string, extra: Record<string, unknown>) =>
  mapScryfallCard({ id, name, cmc: 2, type_line: 'Instant', color_identity: [], ...extra });

describe('melhore com o que você já tem (17.2)', () => {
  let close: () => Promise<void>;
  beforeAll(async () => {
    vi.stubEnv('SKIP_ENV_VALIDATION', '1');
    const t = await createTestDb();
    testState.db = t.db;
    close = t.close;
  });
  afterAll(async () => {
    await close();
    vi.unstubAllEnvs();
  });

  it('para a função em falta, as cartas da coleção que cabem no deck', async () => {
    const db = testState.db!;
    const me = await createTestUser(db);
    const commander = card('meren', 'Meren of Clan Nel Toth', {
      type_line: 'Legendary Creature — Human Shaman',
      color_identity: ['B', 'G'],
      legalities: { commander: 'legal' },
    });
    const forest = card('forest', 'Forest', {
      type_line: 'Basic Land — Forest',
      color_identity: ['G'],
    });
    const murder = card('murder', 'Murder', {
      oracle_text: 'Destroy target creature.',
      color_identity: ['B'],
      legalities: { commander: 'legal' },
    });
    const bolt = card('bolt', 'Lightning Bolt', {
      oracle_text: 'Lightning Bolt deals 3 damage to any target.',
      color_identity: ['R'],
      legalities: { commander: 'legal' },
    });
    const deck = await saveImportedDeck(db, {
      ownerId: me.id,
      deck: {
        name: 'Meren',
        source: 'text',
        format: 'commander',
        entries: [
          { name: 'Meren of Clan Nel Toth', quantity: 1, board: 'commander', scryfallId: 'meren' },
          { name: 'Forest', quantity: 30, board: 'mainboard', scryfallId: 'forest' },
        ],
      },
      cards: [commander, forest],
    });
    await addCollectionCard(db, { userId: me.id, card: murder, quantity: 1, foil: false });
    await addCollectionCard(db, { userId: me.id, card: bolt, quantity: 1, foil: false });

    asUser(me);
    const res = await call(route.GET, { params: { deckId: deck.id } });
    expect(res.status).toBe(200);
    const removal = res.body!.roles.find((r: { role: string }) => r.role === 'removal');
    expect(removal).toMatchObject({ have: 0 });
    // Murder cabe (preto, na identidade); o raio é vermelho, fora da identidade.
    expect(removal.cards.map((c: { name: string }) => c.name)).toEqual(['Murder']);
    expect(removal.cards[0]).toMatchObject({ free: 1, owned: 1 });
  });
});
