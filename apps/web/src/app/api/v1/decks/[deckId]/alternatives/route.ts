import { CARD_ROLES } from '@boramarcar/core';
import { z } from 'zod';
import { findAlternatives } from '@/server/deck-analysis';
import { getUsdBrlRate } from '@/server/exchange-rate';
import { authed } from '@/server/http';
import { rateLimit } from '@/server/limits';

const schema = z.object({
  role: z.enum(CARD_ROLES),
  maxCmc: z.coerce.number().int().min(0).max(16).default(3),
  /** `price`: as mais baratas primeiro, com o preço em reais (17.2). */
  sort: z.enum(['popular', 'price']).default('popular'),
});

/** Cartas alternativas para uma função do deck (4.6); com `sort=price`, as mais baratas (17.2). */
export const GET = authed<{ deckId: string }>(async ({ req, db, user, params }) => {
  const query = schema.parse(Object.fromEntries(new URL(req.url).searchParams));
  await rateLimit(db, user.id, 'search');
  const result = await findAlternatives(db, { deckId: params.deckId, viewerId: user.id, ...query });
  if (query.sort !== 'price') return result;
  // Em reais pela PTAX do dia (sem a cotação, só o dólar).
  const rate = await getUsdBrlRate({ db });
  return {
    ...result,
    cards: result.cards.map((c) => ({
      ...c,
      priceBrl: rate && c.priceUsd ? Number(c.priceUsd) * rate.rate : null,
    })),
  };
});
