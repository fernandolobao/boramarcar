import { listDeckVersions } from '@boramarcar/db';
import { authed } from '@/server/http';

/** Histórico do deck (só o dono): versões, o que mudou em cada uma e os números do momento. */
export const GET = authed<{ deckId: string }>(async ({ db, user, params }) => ({
  versions: await listDeckVersions(db, { deckId: params.deckId, userId: user.id }),
}));
