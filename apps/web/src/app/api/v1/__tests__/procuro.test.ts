import { mapScryfallCard } from '@boramarcar/core';
import { createGroup, joinGroup, saveImportedDeck } from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, call, dbMock, sessionMock, testState } from '@/test/api';

vi.mock('@/server/session', () => sessionMock);
vi.mock('@/server/db', () => dbMock);

const wants = await import('../me/wants/route');
const sharing = await import('../me/wants/sharing/route');

describe('procuro / tenho (17.5)', () => {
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

  it('o que falta vem dos decks; o grupo só vê de quem participa', async () => {
    const db = testState.db!;
    const sol = mapScryfallCard({ id: 'sol', name: 'Sol Ring', cmc: 1, type_line: 'Artifact' });
    const ana = await createTestUser(db);
    const bia = await createTestUser(db);
    const group = await createGroup(db, { name: 'Mesa', userId: ana.id });
    await joinGroup(db, { inviteCode: group.inviteCode, userId: bia.id });
    await saveImportedDeck(db, {
      ownerId: ana.id,
      deck: {
        name: 'Pronto',
        source: 'text',
        entries: [
          { name: 'Sol Ring', quantity: 1, board: 'mainboard', scryfallId: 'sol', isProxy: true },
        ],
      },
      cards: [sol],
    });

    asUser(ana);
    const view = await call(wants.GET, {});
    expect(view.body).toMatchObject({
      sharing: false,
      wants: [{ name: 'Sol Ring', missing: 1, decks: [{ name: 'Pronto', missing: 1 }], haves: [] }],
    });

    // Bia tem uma cópia livre, mas Ana não participa: Bia não vê a procura.
    await saveImportedDeck(db, {
      ownerId: bia.id,
      deck: {
        name: 'Da Bia',
        source: 'text',
        entries: [{ name: 'Sol Ring', quantity: 1, board: 'mainboard', scryfallId: 'sol' }],
      },
      cards: [sol],
      draft: true,
    });
    asUser(bia);
    expect((await call(wants.GET, {})).body).toMatchObject({ iHave: [] });

    asUser(ana);
    const on = await call(sharing.PUT, { method: 'PUT', body: { enabled: true } });
    expect(on.body).toEqual({ sharing: true });
    // Sem a Bia participar, Ana ainda não vê quem tem.
    expect((await call(wants.GET, {})).body).toMatchObject({ wants: [{ haves: [] }] });
  });
});
