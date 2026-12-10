import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, call, dbMock, sessionMock, testState } from '@/test/api';

vi.mock('@/server/session', () => sessionMock);
vi.mock('@/server/db', () => dbMock);

const list = await import('../admin/announcements/route');
const one = await import('../admin/announcements/[announcementId]/route');
const publish = await import('../admin/announcements/[announcementId]/publish/route');
const inbox = await import('../me/notifications/route');

let close: () => Promise<void>;
beforeAll(async () => {
  const testDb = await createTestDb();
  testState.db = testDb.db;
  close = testDb.close;
});
afterAll(() => close());
afterEach(() => {
  testState.user = null;
  delete process.env.ADMIN_EMAILS;
});

// `ADMIN_EMAILS` é lido uma vez (cache do ambiente): os dois testes usam o mesmo admin.
let admin: Awaited<ReturnType<typeof createTestUser>>;

describe('avisos do ArcanaKin (API de admin)', () => {
  it('admin escreve, edita e publica; todo mundo recebe na central', async () => {
    admin = await createTestUser(testState.db!, { name: 'Admin' });
    const bia = await createTestUser(testState.db!, { name: 'Bia' });
    process.env.ADMIN_EMAILS = admin.email;
    asUser(admin);

    const empty = await call(list.POST, {
      method: 'POST',
      body: { title: '  ', body: 'x', groupId: null },
    });
    expect(empty.status).toBe(400);
    const created = await call(list.POST, {
      method: 'POST',
      body: { title: 'Novidade', body: 'Texto', groupId: null },
    });
    expect(created.status).toBe(201);
    const id = created.body!.announcement.id as string;
    await call(one.PATCH, {
      method: 'PATCH',
      params: { announcementId: id },
      body: { body: 'Texto final', format: 'text' },
    });
    const done = await call(publish.POST, { method: 'POST', params: { announcementId: id } });
    expect(done.body).toMatchObject({ published: true, recipients: 2 });
    const again = await call(publish.POST, { method: 'POST', params: { announcementId: id } });
    expect(again.status).toBe(409);
    expect((await call(list.GET)).body!.announcements[0]).toMatchObject({
      status: 'published',
      title: 'Novidade',
    });

    asUser(bia);
    expect((await call(inbox.GET)).body!.items[0]).toMatchObject({
      kind: 'announcement',
      announcement: { title: 'Novidade', body: 'Texto final' },
    });
  });

  it('texto rico: o servidor limpa o HTML; texto novo sem o formato é recusado', async () => {
    process.env.ADMIN_EMAILS = admin.email;
    asUser(admin);
    const created = await call(list.POST, {
      method: 'POST',
      body: {
        title: 'Rico',
        body: '<p style="text-align: center"><strong>Oi</strong><script>alert(1)</script></p><img src="https://evil.example/x.gif">',
        format: 'html',
        groupId: null,
      },
    });
    expect(created.status).toBe(201);
    expect(created.body!.announcement).toMatchObject({
      format: 'html',
      body: '<p style="text-align:center"><strong>Oi</strong></p>',
    });
    const id = created.body!.announcement.id as string;
    const noFormat = await call(one.PATCH, {
      method: 'PATCH',
      params: { announcementId: id },
      body: { body: '<img src=x onerror=alert(1)>' },
    });
    expect(noFormat.status).toBe(400);
    const onlyScript = await call(one.PATCH, {
      method: 'PATCH',
      params: { announcementId: id },
      body: { body: '<script>alert(1)</script>', format: 'html' },
    });
    // Depois de limpo não sobra nada para ler: recusa.
    expect(onlyScript.status).toBe(400);
  });
});
