import { mapScryfallCard } from '@boramarcar/core';
import { createGroup, joinGroup, upsertCards } from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, call, dbMock, sessionMock, testState } from '@/test/api';

vi.mock('@/server/session', () => sessionMock);
vi.mock('@/server/db', () => dbMock);

const wants = await import('../me/wants/route');
const want = await import('../me/wants/[wantId]/route');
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

  it('procurar, ver, compartilhar e tirar; só a própria pessoa tira a carta dela', async () => {
    const db = testState.db!;
    await upsertCards(db, [
      mapScryfallCard({ id: 'sol', name: 'Sol Ring', cmc: 1, type_line: 'Artifact' }),
    ]);
    const ana = await createTestUser(db);
    const bia = await createTestUser(db);
    const group = await createGroup(db, { name: 'Mesa', userId: ana.id });
    await joinGroup(db, { inviteCode: group.inviteCode, userId: bia.id });

    asUser(ana);
    const added = await call(wants.POST, { method: 'POST', body: { name: 'sol ring' } });
    expect(added.status).toBe(201);
    const view = await call(wants.GET, {});
    expect(view.body).toMatchObject({ sharing: false, wants: [{ name: 'Sol Ring', haves: [] }] });

    const on = await call(sharing.PUT, { method: 'PUT', body: { enabled: true } });
    expect(on.body).toEqual({ sharing: true });

    const id = view.body!.wants[0].id as string;
    asUser(bia);
    const notMine = await call(want.DELETE, { method: 'DELETE', params: { wantId: id } });
    expect(notMine.status).toBe(404);
    asUser(ana);
    const removed = await call(want.DELETE, { method: 'DELETE', params: { wantId: id } });
    expect(removed.status).toBe(204);
  });
});
