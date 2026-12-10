import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, call, dbMock, sessionMock, testState } from '@/test/api';

vi.mock('@/server/session', () => sessionMock);
vi.mock('@/server/db', () => dbMock);

const daily = await import('../me/daily/route');

describe('desafio do dia (17.6)', () => {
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

  it('a pergunta vem sem a resposta certa; responder devolve o resultado e vale a primeira', async () => {
    const ana = await createTestUser(testState.db!);
    asUser(ana);
    const view = await call(daily.GET, { path: '/api/v1/me/daily?locale=en' });
    expect(view.status).toBe(200);
    expect(view.body).toMatchObject({ answer: null, streak: 0 });
    expect(JSON.stringify(view.body!.question)).not.toContain('correct');

    const first = await call(daily.POST, { method: 'POST', body: { choice: 0, locale: 'en' } });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ choice: 0 });
    const second = await call(daily.POST, { method: 'POST', body: { choice: 1, locale: 'en' } });
    expect(second.body).toMatchObject({ choice: 0, correct: first.body!.correct });

    const bad = await call(daily.POST, { method: 'POST', body: { choice: 'x' } });
    expect(bad.status).toBe(400);
  });

  it('sem login, 401', async () => {
    testState.user = null;
    const res = await call(daily.GET, {});
    expect(res.status).toBe(401);
  });
});
