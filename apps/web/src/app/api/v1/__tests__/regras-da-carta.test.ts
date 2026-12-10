import { mapScryfallCard } from '@boramarcar/core';
import { saveCardTranslations, upsertCards } from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, call, dbMock, sessionMock, testState } from '@/test/api';

vi.mock('@/server/session', () => sessionMock);
vi.mock('@/server/db', () => dbMock);

const route = await import('../cards/rules/route');

const ORACLE = '11111111-1111-4111-8111-111111111111';

describe('regras da carta (17.10)', () => {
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

  it('texto em português, condição → efeito, palavras-chave e decisões oficiais', async () => {
    const db = testState.db!;
    await upsertCards(db, [
      mapScryfallCard({
        id: 'soul',
        oracle_id: ORACLE,
        name: 'Soul Warden',
        cmc: 1,
        type_line: 'Creature — Human Cleric',
        oracle_text: 'Whenever another creature enters, you gain 1 life.',
      }),
    ]);
    await saveCardTranslations(db, [
      {
        oracleId: ORACLE,
        scryfallId: 'soul-pt',
        releasedAt: '2020-01-01',
        name: 'Guardiã de Almas',
        typeLine: 'Criatura — Clériga Humana',
        text: 'Voar\nSempre que outra criatura entrar, você ganha 1 ponto de vida.',
        faces: null,
      },
    ]);
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: [{ source: 'wotc', published_at: '2021-03-19', comment: 'Two enter, two triggers.' }],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    asUser(await createTestUser(db));
    const res = await call(route.GET, { path: '/api/v1/cards/rules?name=Soul%20Warden' });
    vi.unstubAllGlobals();
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      card: { name: 'Soul Warden', printedName: 'Guardiã de Almas', textLang: 'pt' },
      abilities: [
        { kind: 'static', effect: 'Voar' },
        {
          kind: 'triggered',
          condition: 'Sempre que outra criatura entrar',
          effect: 'você ganha 1 ponto de vida.',
        },
      ],
      keywords: [{ id: 'voar', term: 'Voar' }],
      rulings: [{ source: 'wotc', date: '2021-03-19', text: 'Two enter, two triggers.' }],
    });
  });

  it('sem login, 401', async () => {
    testState.user = null;
    const res = await call(route.GET, { path: '/api/v1/cards/rules?name=Sol%20Ring' });
    expect(res.status).toBe(401);
  });
});
