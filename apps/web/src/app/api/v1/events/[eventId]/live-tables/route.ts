import { listLiveTables, startLiveTable } from '@boramarcar/db';
import { authed, parseJson } from '@/server/http';
import { liveTableBodySchema } from '@/server/live-table-schema';

/** Partidas em andamento no modo mesa do encontro (quem está jogando e quem pode retomar). */
export const GET = authed<{ eventId: string }>(async ({ db, user, params }) => ({
  tables: await listLiveTables(db, { eventId: params.eventId, userId: user.id }),
}));

/** Começa uma partida no modo mesa: aparece no encontro para os outros até ser registrada. */
export const POST = authed<{ eventId: string }>(async ({ req, db, user, params }) => {
  const { state } = await parseJson(req, liveTableBodySchema);
  return {
    table: await startLiveTable(db, { eventId: params.eventId, userId: user.id, state }),
  };
});
