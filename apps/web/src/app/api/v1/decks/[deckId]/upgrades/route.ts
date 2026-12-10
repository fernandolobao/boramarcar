import { deckUpgrades } from '@/server/deck-analysis';
import { authed } from '@/server/http';

/**
 * "Melhore com o que você já tem" (17.2): para as funções do deck abaixo da meta, as cartas da
 * coleção do dono que fazem a função e cabem no deck. Só o dono.
 */
export const GET = authed<{ deckId: string }>(async ({ db, user, params }) =>
  deckUpgrades(db, { deckId: params.deckId, userId: user.id }),
);
