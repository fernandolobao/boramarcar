import { getGroupElo } from '@boramarcar/db';
import { authed } from '@/server/http';

/**
 * Força (ELO) de cada pessoa e de cada deck do grupo, só para análise (o ranking continua pelos
 * pontos). Todo o histórico do grupo; só contam partidas de encontros com 3+ pessoas. Deck
 * privado só aparece para o dono.
 */
export const GET = authed<{ groupId: string }>(async ({ db, user, params }) =>
  getGroupElo(db, { groupId: params.groupId, userId: user.id }),
);
