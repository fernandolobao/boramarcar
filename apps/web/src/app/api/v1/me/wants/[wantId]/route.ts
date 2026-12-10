import { removeWant } from '@boramarcar/db';
import { authed } from '@/server/http';

/** Tira uma carta da lista de procuradas (só a própria pessoa). */
export const DELETE = authed<{ wantId: string }>(async ({ db, user, params }) => {
  await removeWant(db, { userId: user.id, wantId: params.wantId });
});
