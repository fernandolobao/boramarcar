import { createGroup, listRecentFeedback, saveImportedDeck } from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, call, dbMock, sessionMock, testState } from '@/test/api';

vi.mock('@/server/session', () => sessionMock);
vi.mock('@/server/db', () => dbMock);

const features = await import('../me/features/route');
const arcana = await import('../decks/[deckId]/arcana/route');
const arcanaFeedback = await import('../decks/[deckId]/arcana/feedback/route');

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

describe('Bracket Arcana: "discordo desta nota"', () => {
  it('quem vê o deck (e tem a flag) manda; vira feedback "arcana" com o deck, a nota e o motor', async () => {
    const dani = await createTestUser(testState.db!, { name: 'Dani', email: 'dani@arcana.test' });
    const deck = await saveImportedDeck(testState.db!, {
      ownerId: dani.id,
      deck: {
        name: 'Deck da Dani',
        source: 'text',
        format: 'commander',
        entries: [{ name: 'Sol Ring', quantity: 1, board: 'mainboard' }],
      },
      cards: [],
    });
    asUser(dani);
    const params = { deckId: deck.id };
    const body = {
      axis: 'speed',
      direction: 'higher',
      score: 4,
      engine: ['Sol Ring'],
      comment: 'Vence no turno 6.',
    };
    vi.stubEnv('FLAG_ARCANA_EMAILS', 'outra@x.test');
    expect((await call(arcanaFeedback.POST, { method: 'POST', params, body })).status).toBe(404);
    vi.stubEnv('FLAG_ARCANA_EMAILS', 'dani@arcana.test');
    const bad = await call(arcanaFeedback.POST, {
      method: 'POST',
      params,
      body: { ...body, score: 11 },
    });
    expect(bad.status).toBe(400);
    const ok = await call(arcanaFeedback.POST, { method: 'POST', params, body });
    expect(ok.status).toBe(201);
    const saved = (await listRecentFeedback(testState.db!)).find((f) => f.kind === 'arcana');
    expect(saved).toMatchObject({ page: `/decks/${deck.id}`, platform: 'web' });
    expect(saved?.message).toContain('Deck da Dani');
    expect(saved?.message).toContain('Velocidade: nota 4/10, deveria ser mais alta.');
    expect(saved?.message).toContain('Motor: Sol Ring');
    expect(saved?.message).toContain('Vence no turno 6.');
  });
});
