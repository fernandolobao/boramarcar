import { createGroup, saveImportedDeck } from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, call, dbMock, sessionMock, testState } from '@/test/api';

vi.mock('@/server/session', () => sessionMock);
vi.mock('@/server/db', () => dbMock);

const features = await import('../me/features/route');
const arcana = await import('../decks/[deckId]/arcana/route');

let close: () => Promise<void>;
beforeAll(async () => {
  const testDb = await createTestDb();
  testState.db = testDb.db;
  close = testDb.close;
});
afterAll(() => close());
afterEach(() => {
  testState.user = null;
  vi.unstubAllEnvs();
});

describe('GET /api/v1/me/features (recursos por flag, para o app)', () => {
  it('sem login: 401', async () => {
    expect((await call(features.GET)).status).toBe(401);
  });

  it('só liga o que a flag libera para o grupo da pessoa', async () => {
    const ana = await createTestUser(testState.db!, { name: 'Ana' });
    await createGroup(testState.db!, { name: 'Mesa de Quinta', userId: ana.id });
    vi.stubEnv('FLAG_TABLE_COLORS_GROUPS', 'Mesa de Quinta');
    vi.stubEnv('FLAG_CARD_SCANNER_GROUPS', 'Outro grupo');
    asUser(ana);
    const res = await call(features.GET);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ cardScanner: false, tableColors: true, arcanaBracket: false });
  });

  it('Bracket Arcana: por e-mail (sem diferença de maiúsculas)', async () => {
    const bia = await createTestUser(testState.db!, { name: 'Bia', email: 'bia@arcana.test' });
    vi.stubEnv('FLAG_ARCANA_EMAILS', 'outra@x.test, BIA@arcana.test');
    asUser(bia);
    expect((await call(features.GET)).body).toMatchObject({ arcanaBracket: true });
    vi.stubEnv('FLAG_ARCANA_EMAILS', 'outra@x.test');
    expect((await call(features.GET)).body).toMatchObject({ arcanaBracket: false });
  });
});

describe('Bracket Arcana: a API também confere a flag', () => {
  it('sem a flag, nem a dona do deck vê as notas nem ajusta o motor (404)', async () => {
    const caio = await createTestUser(testState.db!, { name: 'Caio', email: 'caio@arcana.test' });
    const deck = await saveImportedDeck(testState.db!, {
      ownerId: caio.id,
      deck: {
        name: 'Deck do Caio',
        source: 'text',
        format: 'commander',
        entries: [{ name: 'Sol Ring', quantity: 1, board: 'mainboard' }],
      },
      cards: [],
    });
    vi.stubEnv('FLAG_ARCANA_EMAILS', 'outra@x.test');
    asUser(caio);
    const params = { deckId: deck.id };
    expect((await call(arcana.GET, { params })).status).toBe(404);
    expect(
      (await call(arcana.PUT, { method: 'PUT', params, body: { cards: ['Sol Ring'] } })).status,
    ).toBe(404);
  });
});
