import { restoreDeckVersion } from '@boramarcar/db';
import { runAfterResponse } from '@/server/background';
import { refreshDeckAnalysis } from '@/server/deck-analysis';
import { authed } from '@/server/http';

/** Volta o deck a uma versão do histórico (só o dono); vira uma versão nova, dá para desfazer. */
export const POST = authed<{ deckId: string; versionId: string }>(async ({ db, user, params }) => {
  const result = await restoreDeckVersion(db, {
    deckId: params.deckId,
    versionId: params.versionId,
    userId: user.id,
  });
  runAfterResponse(() => refreshDeckAnalysis(db, { deckId: params.deckId, viewerId: user.id }));
  return result;
});
