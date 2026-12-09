import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const getSession = vi.fn();
vi.mock('./auth', () => ({ getAuth: () => ({ api: { getSession } }) }));
const { getSessionUser } = await import('./session');

afterEach(() => {
  getSession.mockReset();
  vi.restoreAllMocks();
});

describe('sessão', () => {
  it('falha passageira ao ler a sessão: tenta de novo e segue', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    getSession
      .mockRejectedValueOnce(new Error('Failed to get session'))
      .mockResolvedValueOnce({ user: { id: 'u1', name: 'Ana', email: 'a@x.test', image: null } });
    await expect(getSessionUser(new Headers())).resolves.toMatchObject({ id: 'u1' });
    expect(getSession).toHaveBeenCalledTimes(2);
  });

  it('falha de novo: o erro sobe (só uma nova tentativa)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    getSession.mockRejectedValue(new Error('Failed to get session'));
    await expect(getSessionUser(new Headers())).rejects.toThrow('Failed to get session');
    expect(getSession).toHaveBeenCalledTimes(2);
  });
});
