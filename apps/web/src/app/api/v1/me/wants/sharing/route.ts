import { setWantSharing } from '@boramarcar/db';
import { z } from 'zod';
import { authed, parseJson } from '@/server/http';

/**
 * Liga ou desliga mostrar ao grupo as cartas que a pessoa tem livres e alguém procura (17.5). Só
 * essas cartas, nunca a coleção inteira; desligado por padrão.
 */
export const PUT = authed(async ({ req, db, user }) => {
  const { enabled } = await parseJson(req, z.object({ enabled: z.boolean() }));
  return setWantSharing(db, { userId: user.id, enabled });
});
