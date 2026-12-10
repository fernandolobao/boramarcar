import { z } from 'zod';
import { authed, parseQuery } from '@/server/http';
import { cardRules } from '@/server/card-rules';
import { rateLimit } from '@/server/limits';

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  locale: z.enum(['pt-BR', 'en']).default('pt-BR'),
});

/**
 * Regras da carta para o modo mesa (17.10): texto (em português quando houver), leitura por
 * habilidade (condição/custo → efeito), palavras-chave do glossário e decisões oficiais (em
 * inglês). `card: null` quando o nome não existe.
 */
export const GET = authed(async ({ req, db, user }) => {
  const { name, locale } = parseQuery(req, schema);
  await rateLimit(db, user.id, 'search');
  return (await cardRules(db, name, locale)) ?? { card: null };
});
