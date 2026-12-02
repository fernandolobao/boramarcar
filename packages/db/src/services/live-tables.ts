import { DomainError } from '@boramarcar/core';
import { and, desc, eq, gte, inArray } from 'drizzle-orm';
import type { Database } from '../client';
import { groupMembers, liveTables, user } from '../schema';
import { requireEvent } from './events';

/** Partida parada há mais tempo que isso não aparece mais no encontro (esquecida na mesa). */
export const LIVE_TABLE_STALE_HOURS = 12;

/** O mínimo do estado da mesa que o servidor lê (o resto vai como está). */
export interface LiveTableState {
  format: string;
  players: { userId: string; name: string }[];
  [key: string]: unknown;
}

export interface LiveTableSummary {
  id: string;
  format: string;
  players: { userId: string; name: string }[];
  startedAt: Date;
  updatedAt: Date;
  /** Quem vê está na partida: pode retomá-la. */
  canResume: boolean;
}

const playerIdsOf = (state: LiveTableState) => [...new Set(state.players.map((p) => p.userId))];

/** Os jogadores precisam ser do grupo do encontro. */
async function requireGroupPlayers(db: Database, groupId: string, playerIds: string[]) {
  if (playerIds.length < 2) throw new DomainError('invalid_input', 'A mesa precisa de 2 jogadores');
  const rows = await db
    .select({ userId: groupMembers.userId })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), inArray(groupMembers.userId, playerIds)));
  if (rows.length !== playerIds.length)
    throw new DomainError('invalid_input', 'Jogador fora do grupo');
}

/** Começa uma partida no modo mesa (qualquer pessoa do grupo, num encontro não cancelado). */
export async function startLiveTable(
  db: Database,
  input: { eventId: string; userId: string; state: LiveTableState },
) {
  const { event } = await requireEvent(db, input.eventId, input.userId);
  if (event.status === 'cancelled')
    throw new DomainError('invalid_input', 'O encontro foi cancelado');
  const playerIds = playerIdsOf(input.state);
  await requireGroupPlayers(db, event.groupId, playerIds);
  const [row] = await db
    .insert(liveTables)
    .values({
      eventId: event.id,
      startedBy: input.userId,
      playerIds,
      format: input.state.format,
      state: input.state,
    })
    .returning({ id: liveTables.id });
  return { id: row!.id };
}

/** A partida, conferindo que é deste encontro e que quem pede pode vê-la (é do grupo). */
async function requireLiveTable(
  db: Database,
  input: { eventId: string; tableId: string; userId: string },
) {
  const { event, canManage } = await requireEvent(db, input.eventId, input.userId);
  const [table] = await db
    .select()
    .from(liveTables)
    .where(and(eq(liveTables.id, input.tableId), eq(liveTables.eventId, event.id)));
  if (!table) throw new DomainError('not_found', 'Partida não encontrada');
  const isPlayer = table.playerIds.includes(input.userId);
  return { event, table, isPlayer, canManage, isStarter: table.startedBy === input.userId };
}

/** Atualiza o contador (o aparelho da mesa): quem está na partida ou quem a começou. */
export async function updateLiveTable(
  db: Database,
  input: { eventId: string; tableId: string; userId: string; state: LiveTableState },
) {
  const { event, table, isPlayer, isStarter } = await requireLiveTable(db, input);
  if (!isPlayer && !isStarter)
    throw new DomainError('forbidden', 'Só quem está na partida pode atualizá-la');
  const playerIds = playerIdsOf(input.state);
  if (playerIds.join() !== table.playerIds.join())
    await requireGroupPlayers(db, event.groupId, playerIds);
  await db
    .update(liveTables)
    .set({ state: input.state, playerIds, format: input.state.format, updatedAt: new Date() })
    .where(eq(liveTables.id, table.id));
}

/** Estado para retomar a partida: só quem está nela. */
export async function getLiveTableForResume(
  db: Database,
  input: { eventId: string; tableId: string; userId: string },
) {
  const { table, isPlayer } = await requireLiveTable(db, input);
  if (!isPlayer) throw new DomainError('forbidden', 'Só quem está na partida pode retomá-la');
  return { id: table.id, state: table.state as LiveTableState };
}

/** Encerra (registrou ou descartou): quem está na partida, quem a começou ou quem organiza. */
export async function endLiveTable(
  db: Database,
  input: { eventId: string; tableId: string; userId: string },
) {
  const { table, isPlayer, isStarter, canManage } = await requireLiveTable(db, input);
  if (!isPlayer && !isStarter && !canManage)
    throw new DomainError('forbidden', 'Só quem está na partida pode encerrá-la');
  await db.delete(liveTables).where(eq(liveTables.id, table.id));
}

/** Partidas em andamento no encontro (as paradas há muito tempo ficam de fora). */
export async function listLiveTables(
  db: Database,
  input: { eventId: string; userId: string; now?: Date },
): Promise<LiveTableSummary[]> {
  const { event } = await requireEvent(db, input.eventId, input.userId);
  const since = new Date((input.now ?? new Date()).getTime() - LIVE_TABLE_STALE_HOURS * 3_600_000);
  const rows = await db
    .select({
      id: liveTables.id,
      format: liveTables.format,
      playerIds: liveTables.playerIds,
      createdAt: liveTables.createdAt,
      updatedAt: liveTables.updatedAt,
    })
    .from(liveTables)
    .where(and(eq(liveTables.eventId, event.id), gte(liveTables.updatedAt, since)))
    .orderBy(desc(liveTables.createdAt));
  const ids = [...new Set(rows.flatMap((r) => r.playerIds))];
  const names = new Map(
    ids.length
      ? (
          await db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, ids))
        ).map((u) => [u.id, u.name])
      : [],
  );
  return rows.map((r) => ({
    id: r.id,
    format: r.format,
    players: r.playerIds.map((userId) => ({ userId, name: names.get(userId) ?? '' })),
    startedAt: r.createdAt,
    updatedAt: r.updatedAt,
    canResume: r.playerIds.includes(input.userId),
  }));
}
