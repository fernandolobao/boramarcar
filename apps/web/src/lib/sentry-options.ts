import type { ErrorEvent } from '@sentry/nextjs';

/**
 * Tira o IP do evento: o Sentry infere o IP da conexão quando o evento não diz nada, e a
 * política de privacidade promete erros sem dados de quem usa. `null` explícito impede a
 * inferência; no projeto do Sentry, "Prevent Storing of IP Addresses" garante o mesmo do lado de lá.
 */
export function withoutIp(event: ErrorEvent): ErrorEvent {
  event.user = { ...event.user, ip_address: null };
  if (event.request?.headers) {
    for (const name of Object.keys(event.request.headers)) {
      if (/^(x-forwarded-for|x-real-ip|cookie|authorization)$/i.test(name)) {
        delete event.request.headers[name];
      }
    }
  }
  return event;
}

/**
 * Erros do navegador que não são do ArcanaKin nem têm o que fazer (vistos no Sentry em 12/2026):
 * a transição de página do navegador interrompida (aba escondida, demora no DOM) — a página
 * troca normalmente — e extensões que chamam `postMessage` numa janela que já fechou.
 */
export const IGNORED_ERRORS: (string | RegExp)[] = [
  /Transition was aborted because of (invalid state|timeout)/,
  "Cannot read properties of null (reading 'postMessage')",
];

/**
 * Opções do Sentry comuns ao navegador, ao servidor e ao edge. Sem DSN, o Sentry não é ligado
 * (desenvolvimento, testes e previews sem a variável). Sem dados pessoais: nada de IP, cookies
 * ou cabeçalhos (`sendDefaultPii: false` + `withoutIp`), sem gravação de tela. Rastreamento de
 * desempenho em 10% (100% em desenvolvimento).
 */
export function sentryOptions(env: Record<string, string | undefined> = process.env) {
  const dsn = env.NEXT_PUBLIC_SENTRY_DSN;
  const environment = env.NEXT_PUBLIC_VERCEL_ENV ?? env.VERCEL_ENV ?? 'development';
  return {
    dsn,
    enabled: Boolean(dsn),
    environment,
    sendDefaultPii: false,
    tracesSampleRate: environment === 'development' ? 1 : 0.1,
    ignoreErrors: IGNORED_ERRORS,
    beforeSend: withoutIp,
  };
}
