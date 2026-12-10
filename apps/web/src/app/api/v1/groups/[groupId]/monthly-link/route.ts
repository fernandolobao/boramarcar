import { DomainError } from '@boramarcar/core';
import { requireMembership } from '@boramarcar/db';
import { authed } from '@/server/http';
import { monthlyUrl } from '@/server/monthly-link';

/**
 * Endereço da retrospectiva do mês (8.12) ou do ano (17.1) com o código de acesso, para quem é do grupo. O app abre
 * a página no navegador, que não tem a sessão do app: o código deixa a página abrir.
 */
export const GET = authed<{ groupId: string }>(async ({ req, db, user, params }) => {
  await requireMembership(db, params.groupId, user.id);
  const month = new URL(req.url).searchParams.get('month') ?? '';
  // Mês ("AAAA-MM") ou, na retrospectiva do ano (17.1), o ano ("AAAA").
  if (!/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(month)) {
    throw new DomainError('invalid_input', 'Período inválido (use AAAA-MM ou AAAA)');
  }
  return { url: monthlyUrl(params.groupId, month) };
});
