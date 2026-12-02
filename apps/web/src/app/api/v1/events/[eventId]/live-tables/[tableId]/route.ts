import { endLiveTable, getLiveTableForResume, updateLiveTable } from '@boramarcar/db';
import { authed, parseJson } from '@/server/http';
import { liveTableBodySchema } from '@/server/live-table-schema';

type Params = { eventId: string; tableId: string };

/** Estado para retomar a partida em outro aparelho: só quem está nela. */
export const GET = authed<Params>(async ({ db, user, params }) => ({
  table: await getLiveTableForResume(db, { ...params, userId: user.id }),
}));

/** O aparelho da mesa atualiza o contador (quem joga ou quem montou a mesa). */
export const PUT = authed<Params>(async ({ req, db, user, params }) => {
  const { state } = await parseJson(req, liveTableBodySchema);
  await updateLiveTable(db, { ...params, userId: user.id, state });
  return { ok: true };
});

/** Registrou ou descartou: a partida sai do encontro. */
export const DELETE = authed<Params>(async ({ db, user, params }) => {
  await endLiveTable(db, { ...params, userId: user.id });
  return { ok: true };
});
