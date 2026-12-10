import { answerDaily, getDailyView } from '@boramarcar/db';
import { z } from 'zod';
import { authed, parseJson } from '@/server/http';

const locale = z.enum(['pt-BR', 'en']).default('pt-BR');
const answerSchema = z.object({ choice: z.number().int().min(0).max(9), locale });

/**
 * Desafio do dia (17.6): a pergunta de hoje (no fuso da pessoa; sem as respostas certas até ela
 * responder), a resposta dela, a sequência, o histórico recente e o ranking do mês entre as
 * pessoas dos grupos dela. `?locale=en` para o texto em inglês.
 */
export const GET = authed(async ({ req, db, user }) =>
  getDailyView(db, {
    userId: user.id,
    locale: locale.parse(new URL(req.url).searchParams.get('locale') ?? undefined),
  }),
);

/** Responde o desafio de hoje (vale a primeira resposta do dia) e recebe as respostas comentadas. */
export const POST = authed(async ({ req, db, user }) => {
  const input = await parseJson(req, answerSchema);
  return answerDaily(db, { userId: user.id, ...input });
});
