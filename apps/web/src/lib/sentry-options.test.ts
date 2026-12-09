import { describe, expect, it } from 'vitest';
import type { ErrorEvent } from '@sentry/nextjs';
import { IGNORED_ERRORS, sentryOptions, withoutIp } from './sentry-options';

describe('sentryOptions', () => {
  it('sem DSN, o Sentry fica desligado', () => {
    expect(sentryOptions({}).enabled).toBe(false);
  });

  it('com DSN, liga sem dados pessoais e usa o ambiente da Vercel', () => {
    const options = sentryOptions({
      NEXT_PUBLIC_SENTRY_DSN: 'https://chave@o1.ingest.sentry.io/1',
      VERCEL_ENV: 'preview',
    });
    expect(options).toMatchObject({ enabled: true, sendDefaultPii: false, environment: 'preview' });
  });
});

describe('withoutIp', () => {
  it('impede o Sentry de guardar o IP e tira cabeçalhos pessoais', () => {
    const event = withoutIp({
      type: undefined,
      user: { id: 'u1' },
      request: { headers: { 'X-Forwarded-For': '1.2.3.4', cookie: 'a=b', 'user-agent': 'x' } },
    } as ErrorEvent);
    expect(event.user).toEqual({ id: 'u1', ip_address: null });
    expect(event.request?.headers).toEqual({ 'user-agent': 'x' });
  });

  it('rastreamento completo só em desenvolvimento', () => {
    expect(sentryOptions({}).tracesSampleRate).toBe(1);
    expect(sentryOptions({ VERCEL_ENV: 'production' }).tracesSampleRate).toBe(0.1);
  });
});

describe('erros ignorados (ruído do navegador)', () => {
  const ignored = (message: string) =>
    IGNORED_ERRORS.some((p) => (typeof p === 'string' ? message.includes(p) : p.test(message)));
  it('ignora a transição de página interrompida e o postMessage de extensão', () => {
    expect(ignored('TimeoutError: Transition was aborted because of timeout in DOM update')).toBe(
      true,
    );
    expect(
      ignored(
        'InvalidStateError: Transition was aborted because of invalid state. Document hidden',
      ),
    ).toBe(true);
    expect(ignored("TypeError: Cannot read properties of null (reading 'postMessage')")).toBe(true);
  });
  it('não esconde erros do app', () => {
    expect(ignored('Error: Failed to get session')).toBe(false);
    expect(ignored('TypeError: Cannot read properties of undefined (reading "name")')).toBe(false);
  });
});
