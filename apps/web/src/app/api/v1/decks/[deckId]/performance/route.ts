import { getDeckPerformance } from '@boramarcar/db';
import { authed } from '@/server/http';

/**
 * Desempenho do deck nas partidas (17.9): vitórias e a chance esperada pelo tamanho das mesas,
 * turno médio e mais rápido das vitórias, começando ou não e os comandantes contra quem vai melhor
 * ou pior. Só partidas dos grupos de quem pede; deck que a pessoa não pode ver dá 404.
 */
export const GET = authed<{ deckId: string }>(async ({ db, user, params }) =>
  getDeckPerformance(db, { deckId: params.deckId, viewerId: user.id }),
);
