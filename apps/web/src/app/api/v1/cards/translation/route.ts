import { getCardTranslation } from '@boramarcar/db';
import { z } from 'zod';
import { authed, parseQuery } from '@/server/http';
import { PUBLIC_CDN_CACHE } from '@/server/limits';

const schema = z.object({
  oracleId: z.string().uuid(),
  lang: z.enum(['pt']).default('pt'),
});

/**
 * A carta impressa em português (nome, tipo e texto da impressão mais recente), para a janela da
 * carta. `translation: null` quando a carta não teve impressão no idioma. Dados públicos das
 * cartas: ficam no CDN (só o banco é consultado; nenhum serviço externo).
 */
export const GET = authed(async ({ req, db }) => {
  const { oracleId, lang } = parseQuery(req, schema);
  const translation = await getCardTranslation(db, oracleId, lang);
  return Response.json({ translation }, { headers: PUBLIC_CDN_CACHE });
});
