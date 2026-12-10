import { DomainError } from '@boramarcar/core';
import { authed } from '@/server/http';
import { personalUrl } from '@/server/monthly-link';

/**
 * Endereço da retrospectiva do ano da própria pessoa (17.1), com o código de acesso. O app abre a
 * página no navegador, que não tem a sessão do app: o código deixa a página abrir.
 */
export const GET = authed(async ({ req, user }) => {
  const year = new URL(req.url).searchParams.get('year') ?? '';
  if (!/^\d{4}$/.test(year)) throw new DomainError('invalid_input', 'Ano inválido (use AAAA)');
  return { url: personalUrl(user.id, year) };
});
