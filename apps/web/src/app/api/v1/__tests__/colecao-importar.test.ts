import { mapScryfallCard } from '@boramarcar/core';
import { listCollection, upsertCards } from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, call, dbMock, sessionMock, testState } from '@/test/api';

vi.mock('@/server/session', () => sessionMock);
vi.mock('@/server/db', () => dbMock);

const route = await import('../collection/import/route');

describe('importar lista para a coleção', () => {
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

  it('planilha: soma as cópias (foil separado) e diz o que não achou', async () => {
    const db = testState.db!;
    // Cartas já no cache local: a importação não precisa do Scryfall.
    await upsertCards(db, [
      mapScryfallCard({ id: 'sol', name: 'Sol Ring', cmc: 1, type_line: 'Artifact' }),
      mapScryfallCard({ id: 'cult', name: 'Cultivate', cmc: 3, type_line: 'Sorcery' }),
    ]);
    const ana = await createTestUser(db);
    asUser(ana);
    const fetchSpy = vi.fn(async () =>
      Response.json({ data: [], not_found: [{ name: 'Carta Inventada' }] }),
    );
    vi.stubGlobal('fetch', fetchSpy);
    const res = await call(route.POST, {
      method: 'POST',
      body: {
        text: 'Quantidade,Nome,Foil\n2,Sol Ring,\n1,Sol Ring,foil\n3,Cultivate,\n1,Carta Inventada,',
      },
    });
    vi.unstubAllGlobals();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ copies: 6, lines: 3 });
    const mine = await listCollection(db, ana.id);
    expect(mine.map((e) => [e.name, e.quantity, e.foil]).sort()).toEqual(
      [
        ['Cultivate', 3, false],
        ['Sol Ring', 1, true],
        ['Sol Ring', 2, false],
      ].sort(),
    );
  });

  it('lista sem nada reconhecível: 400', async () => {
    const ana = await createTestUser(testState.db!);
    asUser(ana);
    const res = await call(route.POST, { method: 'POST', body: { text: 'oi' } });
    expect(res.status).toBe(400);
  });
});
