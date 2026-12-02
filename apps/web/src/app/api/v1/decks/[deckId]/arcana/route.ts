import { setDeckArcanaEngine } from '@boramarcar/db';
import { z } from 'zod';
import { getArcanaView, requireArcana } from '@/server/arcana';
import { authed, parseJson } from '@/server/http';
import { isAdmin } from '@/server/admin';

/** Bracket Arcana do deck (quem pode ver o deck e tem a flag): as seis notas e o porquê. */
export const GET = authed<{ deckId: string }>(async ({ db, user, params }) => {
  await requireArcana(user);
  return {
    arcana: await getArcanaView(db, {
      deckId: params.deckId,
      viewerId: user.id,
      viewerIsAdmin: isAdmin(user.email),
    }),
  };
});

const engineSchema = z.object({
  cards: z.array(z.string().min(1).max(200)).max(20).nullable(),
});

/** O dono ajusta o motor (`null` volta ao automático). */
export const PUT = authed<{ deckId: string }>(async ({ req, db, user, params }) => {
  await requireArcana(user);
  const { cards } = await parseJson(req, engineSchema);
  return setDeckArcanaEngine(db, { deckId: params.deckId, userId: user.id, cards });
});
