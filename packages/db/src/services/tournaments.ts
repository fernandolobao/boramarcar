import { DomainError, type GamePlayerInput } from '@boramarcar/core';
import { formatRules, isGameFormat } from '@boramarcar/core';
import {
  eliminationStageName,
  isTopCutSize,
  knockoutRounds,
  planDoubleElimination,
  planKnockout,
  type Bracket,
  type BracketTable,
  ROUND_ROBIN_MAX,
  roundRobinSchedule,
  structureOptions,
  type TournamentStructure,
  pairRound,
  planTopCut,
  recommendedRounds,
  standings,
  tableOutcome,
  topCutStageName,
  tournamentShape,
  type PlayedRound,
  type TableResult,
} from '@boramarcar/core/tournaments';
import { and, asc, count, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { Database } from '../client';
import { isUniqueViolation } from '../db-errors';
import {
  events,
  games,
  notifications,
  tournamentEntrantMembers,
  tournamentEntrants,
  tournamentEvents,
  tournamentRounds,
  tournamentTableLive,
  tournamentTables,
  tournaments,
  user,
  storeEvents,
  storeEventEntries,
} from '../schema';
import { recordGame } from './events';
import { addNotifications } from './inbox';
import { requireMembership } from './groups';
import { displayNames } from './recap';
import { requireStoreRole } from './stores';

/**
 * Torneio suíço do grupo em qualquer formato (9.1). As regras (mesa, emparelhamento,
 * desempates) ficam em `@boramarcar/core/tournaments`; aqui ficam permissões, banco e a ligação
 * com as partidas do grupo.
 */

type TournamentRow = typeof tournaments.$inferSelect;

const view = (row: TournamentRow) => ({ ...row, table: row.tableKind as 'pod' | 'pair' });

/**
 * Carrega o torneio e quem pode organizar. Torneio do grupo: só quem é do grupo vê; organiza o
 * dono/admin ou quem criou. Torneio de loja (10.2b): qualquer pessoa acompanha (`userId` pode ser
 * `null`); organiza a equipe da loja.
 */
async function loadTournament(db: Database, tournamentId: string, userId: string | null) {
  const [row] = await db
    .select()
    .from(tournaments)
    .where(eq(tournaments.id, tournamentId))
    .limit(1);
  if (!row) throw new DomainError('not_found', 'Torneio não encontrado');
  if (row.storeEventId) {
    const [ev] = await db
      .select({ storeId: storeEvents.storeId })
      .from(storeEvents)
      .where(eq(storeEvents.id, row.storeEventId));
    const canManage = userId
      ? await requireStoreRole(db, ev!.storeId, userId, ['owner', 'staff']).then(
          () => true,
          () => false,
        )
      : false;
    return { row, canManage };
  }
  if (!userId) throw new DomainError('forbidden', 'Entre para ver este torneio');
  const membership = await requireMembership(db, row.groupId!, userId);
  const canManage = membership.role !== 'member' || row.createdBy === userId;
  return { row, canManage };
}

/** Inscrição e remoção pelo torneio valem só no do grupo (no de loja, é pelo evento). */
function groupOnly(row: TournamentRow) {
  if (!row.groupId) throw new DomainError('conflict', 'A inscrição é pelo evento da loja');
  return row.groupId;
}

async function requireOrganizer(db: Database, tournamentId: string, userId: string) {
  const loaded = await loadTournament(db, tournamentId, userId);
  if (!loaded.canManage) {
    throw new DomainError('forbidden', 'Só quem organiza o torneio pode fazer isso');
  }
  return loaded;
}

const log = (
  db: Database,
  tournamentId: string,
  kind: string,
  data: Record<string, unknown> = {},
) => db.insert(tournamentEvents).values({ tournamentId, kind, data });

/** Cria o torneio num encontro (dono ou admin do grupo). O formato decide a mesa. */
export async function createTournament(
  db: Database,
  input: {
    eventId: string;
    userId: string;
    name: string;
    format: string;
    bestOf?: 1 | 3;
    points?: { win: number; draw: number; loss: number };
    rounds?: number | null;
    countsInRanking?: boolean;
    /** Top cut depois do suíço (9.2). */
    topCut?: number | null;
    /** Estrutura (9.4); padrão: suíço. */
    structure?: string;
  },
) {
  const [event] = await db.select().from(events).where(eq(events.id, input.eventId)).limit(1);
  if (!event) throw new DomainError('not_found', 'Encontro não encontrado');
  const membership = await requireMembership(db, event.groupId, input.userId);
  if (membership.role === 'member') {
    throw new DomainError('forbidden', 'Só o dono ou um admin do grupo cria torneios');
  }
  const name = input.name.trim();
  if (!name || name.length > 120) throw new DomainError('invalid_input', 'Nome inválido');
  if (!isGameFormat(input.format)) throw new DomainError('invalid_input', 'Formato inválido');
  const shape = tournamentShape(input.format);
  const structure = checkStructure(shape.table, input.structure, input.topCut);
  const topCut = checkTopCut(shape.table, input.topCut);
  // Pods jogam uma partida por rodada; o melhor de 3 é só do um contra um.
  const bestOf = shape.table === 'pod' ? 1 : (input.bestOf ?? shape.bestOf);
  if (bestOf !== 1 && bestOf !== 3) throw new DomainError('invalid_input', 'Melhor de 1 ou de 3');
  const points = input.points ?? { win: 3, draw: 1, loss: 0 };
  if ([points.win, points.draw, points.loss].some((p) => !Number.isInteger(p) || p < 0 || p > 20)) {
    throw new DomainError('invalid_input', 'Pontuação inválida');
  }
  if (
    input.rounds != null &&
    (!Number.isInteger(input.rounds) || input.rounds < 1 || input.rounds > 15)
  ) {
    throw new DomainError('invalid_input', 'Número de rodadas inválido');
  }
  const [row] = await db
    .insert(tournaments)
    .values({
      groupId: event.groupId,
      eventId: event.id,
      name,
      format: input.format,
      tableKind: shape.table,
      entrantSize: shape.entrantSize,
      bestOf,
      pointsWin: points.win,
      pointsDraw: points.draw,
      pointsLoss: points.loss,
      // Fora do suíço, o número de rodadas vem da estrutura.
      rounds: structure === 'swiss' ? (input.rounds ?? null) : null,
      topCut,
      structure,
      countsInRanking: input.countsInRanking ?? true,
      createdBy: input.userId,
    })
    .returning();
  return view(row!);
}

/**
 * Inscreve uma pessoa (ou dupla, no 2HG). Quem organiza inscreve qualquer pessoa do grupo; quem
 * não organiza só a si mesmo (e, na dupla, a si e a parceira).
 */
export async function addEntrant(
  db: Database,
  input: { tournamentId: string; userId: string; memberIds: string[] },
) {
  const { row, canManage } = await loadTournament(db, input.tournamentId, input.userId);
  const memberIds = [...new Set(input.memberIds)];
  if (!canManage && !memberIds.includes(input.userId)) {
    throw new DomainError('forbidden', 'Você só pode inscrever a si mesmo');
  }
  if (row.status !== 'registration') throw new DomainError('conflict', 'A inscrição já fechou');
  if (memberIds.length !== row.entrantSize) {
    throw new DomainError(
      'invalid_input',
      row.entrantSize === 2 ? 'Inscreva uma dupla' : 'Inscreva uma pessoa',
    );
  }
  const groupId = groupOnly(row);
  for (const id of memberIds) await requireMembership(db, groupId, id);
  const taken = await db
    .select({ userId: tournamentEntrantMembers.userId })
    .from(tournamentEntrantMembers)
    .where(
      and(
        eq(tournamentEntrantMembers.tournamentId, row.id),
        inArray(tournamentEntrantMembers.userId, memberIds),
      ),
    );
  if (taken.length) throw new DomainError('conflict', 'Essa pessoa já está inscrita');
  return db.transaction(async (tx) => {
    const [entrant] = await tx
      .insert(tournamentEntrants)
      .values({ tournamentId: row.id })
      .returning();
    await tx.insert(tournamentEntrantMembers).values(
      memberIds.map((userId, position) => ({
        entrantId: entrant!.id,
        tournamentId: row.id,
        userId,
        position,
      })),
    );
    return entrant!;
  });
}

/** Tira uma inscrição antes de começar (quem organiza, ou quem faz parte dela). */
export async function removeEntrant(
  db: Database,
  input: { tournamentId: string; userId: string; entrantId: string },
) {
  const { row, canManage } = await loadTournament(db, input.tournamentId, input.userId);
  const members = await db
    .select({ userId: tournamentEntrantMembers.userId })
    .from(tournamentEntrantMembers)
    .where(
      and(
        eq(tournamentEntrantMembers.entrantId, input.entrantId),
        eq(tournamentEntrantMembers.tournamentId, row.id),
      ),
    );
  if (!members.length) throw new DomainError('not_found', 'Inscrição não encontrada');
  if (!canManage && !members.some((m) => m.userId === input.userId)) {
    throw new DomainError('forbidden', 'Você só pode tirar a sua inscrição');
  }
  groupOnly(row);
  if (row.status !== 'registration') throw new DomainError('conflict', 'A inscrição já fechou');
  await db.delete(tournamentEntrants).where(eq(tournamentEntrants.id, input.entrantId));
}

async function entrantIdsOf(db: Database, tournamentId: string) {
  const rows = await db
    .select({ id: tournamentEntrants.id })
    .from(tournamentEntrants)
    .where(eq(tournamentEntrants.tournamentId, tournamentId))
    .orderBy(asc(tournamentEntrants.createdAt), asc(tournamentEntrants.id));
  return rows.map((r) => r.id);
}

/** Rodadas já jogadas (só mesas com resultado), no formato do núcleo. */
async function playedRounds(db: Database, tournamentId: string): Promise<PlayedRound[]> {
  // Só o suíço: o top cut não mexe na classificação nem no emparelhamento.
  const rounds = await db
    .select()
    .from(tournamentRounds)
    .where(
      and(eq(tournamentRounds.tournamentId, tournamentId), eq(tournamentRounds.stage, 'swiss')),
    )
    .orderBy(asc(tournamentRounds.number));
  const tables = await db
    .select()
    .from(tournamentTables)
    .where(eq(tournamentTables.tournamentId, tournamentId));
  return rounds.map((r) => ({
    tables: tables
      .filter((t) => t.roundId === r.id && t.reportedAt)
      .map((t) => ({ entrants: t.entrantIds, gameWins: t.gameWins ?? {}, gameDraws: t.gameDraws })),
  }));
}

/** Cabeças de chave do top (classificação do suíço) e as rodadas do top já jogadas, em ordem. */
async function topCutState(db: Database, row: TournamentRow) {
  const seeds = standings(await entrantIdsOf(db, row.id), await playedRounds(db, row.id), {
    win: row.pointsWin,
    draw: row.pointsDraw,
    loss: row.pointsLoss,
  }).map((s) => s.entrant);
  const rounds = await db
    .select()
    .from(tournamentRounds)
    .where(and(eq(tournamentRounds.tournamentId, row.id), eq(tournamentRounds.stage, 'top')))
    .orderBy(asc(tournamentRounds.number));
  const tables = rounds.length
    ? await db
        .select()
        .from(tournamentTables)
        .where(
          inArray(
            tournamentTables.roundId,
            rounds.map((r) => r.id),
          ),
        )
        .orderBy(asc(tournamentTables.number))
    : [];
  const played: TableResult[][] = rounds.map((r) =>
    tables
      .filter((t) => t.roundId === r.id)
      .map((t) => ({ entrants: t.entrantIds, gameWins: t.gameWins ?? {}, gameDraws: t.gameDraws })),
  );
  return { seeds, played };
}

/** Rodadas da eliminação dupla, com a chave de cada mesa (para o pareamento pelo estado). */
async function bracketRounds(db: Database, tournamentId: string): Promise<BracketTable[][]> {
  const rounds = await db
    .select()
    .from(tournamentRounds)
    .where(eq(tournamentRounds.tournamentId, tournamentId))
    .orderBy(asc(tournamentRounds.number));
  const tables = await db
    .select()
    .from(tournamentTables)
    .where(eq(tournamentTables.tournamentId, tournamentId))
    .orderBy(asc(tournamentTables.number));
  return rounds.map((r) =>
    tables
      .filter((t) => t.roundId === r.id)
      .map((t) => ({
        bracket: (t.bracket ?? 'winners') as Bracket,
        entrants: t.entrantIds,
        gameWins: t.gameWins ?? {},
        gameDraws: t.gameDraws,
      })),
  );
}

/** Avisa no sino cada pessoa inscrita: a mesa dela na rodada (ou o bye), ou o encerramento. */
async function notifyEntrants(
  db: Database,
  row: TournamentRow,
  event: 'round' | 'finished',
  round: number,
  tableOf: Map<string, number | null> = new Map(),
) {
  const members = await db
    .select({
      entrantId: tournamentEntrantMembers.entrantId,
      userId: tournamentEntrantMembers.userId,
    })
    .from(tournamentEntrantMembers)
    .where(eq(tournamentEntrantMembers.tournamentId, row.id));
  await addNotifications(
    db,
    members.map((m) => ({
      userId: m.userId,
      groupId: row.groupId,
      data: {
        kind: 'tournament' as const,
        tournamentId: row.id,
        event,
        round,
        table: tableOf.get(m.entrantId) ?? null,
        name: row.name,
      },
    })),
  );
}

async function createRound(
  db: Database,
  row: TournamentRow,
  number: number,
  random?: () => number,
  /**
   * Mesas já definidas (chave do top cut ou da eliminação, rodada do todos contra todos) e a fase;
   * sem elas, sorteio do suíço.
   */
  preset?: { tables: string[][]; stage: 'swiss' | 'top'; brackets?: Bracket[] },
) {
  const tables =
    preset?.tables ??
    pairRound(await entrantIdsOf(db, row.id), await playedRounds(db, row.id), {
      table: row.tableKind as 'pod' | 'pair',
      random,
    });
  const stage = preset?.stage ?? 'swiss';
  await db.transaction(async (tx) => {
    const [round] = await tx
      .insert(tournamentRounds)
      .values({ tournamentId: row.id, number, stage })
      .returning();
    await tx.insert(tournamentTables).values(
      tables.map((entrantIds, i) => ({
        roundId: round!.id,
        tournamentId: row.id,
        number: i + 1,
        entrantIds,
        bracket: preset?.brackets?.[i] ?? null,
        // O bye já nasce registrado (vale vitória).
        ...(entrantIds.length === 1 ? { gameWins: {}, reportedAt: new Date() } : {}),
      })),
    );
  });
  await log(db, row.id, 'round_started', {
    round: number,
    tables: tables.length,
    ...(stage === 'top' ? { stage: 'top' } : {}),
  });
  const tableOf = new Map<string, number | null>();
  tables.forEach((entrantIds, i) => {
    for (const e of entrantIds) tableOf.set(e, entrantIds.length === 1 ? null : i + 1);
  });
  await notifyEntrants(db, row, 'round', number, tableOf);
}

/** Fecha a inscrição e sorteia a 1ª rodada (quem organiza; 2 inscrições ou mais). */
export async function startTournament(
  db: Database,
  input: { tournamentId: string; userId: string; random?: () => number },
) {
  const { row } = await requireOrganizer(db, input.tournamentId, input.userId);
  if (row.status !== 'registration') throw new DomainError('conflict', 'O torneio já começou');
  // Tudo ou nada: sem rodada criada, o torneio não fica "rodando" pela metade.
  await db.transaction((tx) => begin(tx, row, input.random));
}

/**
 * Fecha a inscrição: rodadas (as recomendadas, sem número definido) e a 1ª rodada sorteada. Chame
 * dentro de uma transação. A mudança de status só vale se ainda estava em inscrição: um segundo
 * pedido (clique duplo) espera o primeiro e recebe "já começou".
 */
async function begin(db: Database, row: TournamentRow, random?: () => number) {
  const entrants = await entrantIdsOf(db, row.id);
  if (entrants.length < 2) throw new DomainError('invalid_input', 'Inscreva ao menos 2');
  const structure = row.structure as TournamentStructure;
  let rounds: number;
  let preset: { tables: string[][]; stage: 'swiss' | 'top'; brackets?: Bracket[] } | undefined;
  if (structure === 'round_robin') {
    if (entrants.length > ROUND_ROBIN_MAX) {
      throw new DomainError(
        'invalid_input',
        `Todos contra todos vai até ${ROUND_ROBIN_MAX} inscrições`,
      );
    }
    const schedule = roundRobinSchedule(entrants);
    rounds = schedule.length;
    preset = { tables: schedule[0]!, stage: 'swiss' };
  } else if (structure === 'double_elimination') {
    // Quantas rodadas depende dos resultados: o número fica em aberto.
    rounds = 0;
    const plan = planDoubleElimination({ seeds: shuffled(entrants, random), played: [] });
    const next = 'next' in plan ? plan.next : [];
    preset = {
      tables: next.map((x) => x.entrants),
      stage: 'top',
      brackets: next.map((x) => x.bracket),
    };
  } else if (structure === 'single_elimination') {
    rounds = knockoutRounds(entrants.length);
    const plan = planKnockout({ seeds: shuffled(entrants, random), played: [] });
    preset = { tables: 'next' in plan ? plan.next : [], stage: 'top' };
  } else {
    rounds = row.rounds ?? recommendedRounds(entrants.length, row.tableKind as 'pod' | 'pair');
  }
  // Top cut só deixa alguém de fora com mais inscrições que o tamanho; senão, fica só o suíço.
  const topCut = row.topCut != null && entrants.length > row.topCut ? row.topCut : null;
  const [running] = await db
    .update(tournaments)
    .set({ status: 'running', rounds, topCut })
    .where(and(eq(tournaments.id, row.id), eq(tournaments.status, 'registration')))
    .returning();
  if (!running) throw new DomainError('conflict', 'O torneio já começou');
  await log(db, row.id, 'started', { entrants: entrants.length, rounds, topCut, structure });
  await createRound(db, running!, 1, random, preset);
  return running!;
}

/**
 * Torneio do evento de loja (10.2b): a equipe começa com quem fez check-in (contas e convidados).
 * Não conta em ranking de grupo nenhum. Um torneio por evento; 2HG fica para depois.
 */
export async function startStoreTournament(
  db: Database,
  input: {
    eventId: string;
    userId: string;
    topCut?: number | null;
    structure?: string;
    random?: () => number;
  },
) {
  const [event] = await db
    .select()
    .from(storeEvents)
    .where(eq(storeEvents.id, input.eventId))
    .limit(1);
  if (!event) throw new DomainError('not_found', 'Evento não encontrado');
  await requireStoreRole(db, event.storeId, input.userId, ['owner', 'staff']);
  if (event.kind !== 'tournament') {
    throw new DomainError('invalid_input', 'Este evento é uma noite livre, sem torneio');
  }
  if (event.status === 'cancelled') throw new DomainError('conflict', 'Evento cancelado');
  const shape = tournamentShape(event.format);
  if (shape.entrantSize !== 1) {
    throw new DomainError('invalid_input', 'Torneio de duplas em loja ainda não é possível');
  }
  try {
    // Tudo numa transação, com o evento travado: um segundo "Começar" espera e vê o torneio.
    return await db.transaction(async (tx) => {
      await tx
        .select({ id: storeEvents.id })
        .from(storeEvents)
        .where(eq(storeEvents.id, event.id))
        .for('update');
      return await startLocked(tx, event, input, shape);
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new DomainError('conflict', 'Este evento já tem torneio');
    throw error;
  }
}

async function startLocked(
  db: Database,
  event: typeof storeEvents.$inferSelect,
  input: { userId: string; topCut?: number | null; structure?: string; random?: () => number },
  shape: ReturnType<typeof tournamentShape>,
) {
  const [existing] = await db
    .select({ id: tournaments.id })
    .from(tournaments)
    .where(eq(tournaments.storeEventId, event.id))
    .limit(1);
  if (existing) throw new DomainError('conflict', 'Este evento já tem torneio');
  const present = await db
    .select({ userId: storeEventEntries.userId, guestName: storeEventEntries.guestName })
    .from(storeEventEntries)
    .where(
      and(
        eq(storeEventEntries.storeEventId, event.id),
        eq(storeEventEntries.status, 'registered'),
        isNotNull(storeEventEntries.checkedInAt),
      ),
    )
    .orderBy(asc(storeEventEntries.createdAt));
  if (present.length < 2) {
    throw new DomainError('invalid_input', 'Faça o check-in de ao menos 2 pessoas');
  }
  const [row] = await db
    .insert(tournaments)
    .values({
      storeEventId: event.id,
      name: event.title,
      format: event.format,
      tableKind: shape.table,
      entrantSize: 1,
      bestOf: shape.bestOf,
      topCut: checkTopCut(shape.table, input.topCut),
      structure: checkStructure(shape.table, input.structure, input.topCut),
      countsInRanking: false,
      createdBy: input.userId,
    })
    .returning();
  // Em lote (até centenas de inscritos): IDs gerados aqui para ligar cada pessoa à sua inscrição.
  const entrants = present.map((p, i) => ({
    id: randomUUID(),
    tournamentId: row!.id,
    guestName: p.userId ? null : p.guestName,
    // Ordem estável: a da chegada (para a classificação desempatar igual).
    createdAt: new Date(Date.now() + i),
    userId: p.userId,
  }));
  await db.insert(tournamentEntrants).values(entrants.map(({ userId: _, ...e }) => e));
  const members = entrants.flatMap((e) =>
    e.userId ? [{ entrantId: e.id, tournamentId: row!.id, userId: e.userId }] : [],
  );
  if (members.length) await db.insert(tournamentEntrantMembers).values(members);
  return begin(db, row!, input.random);
}

/** Torneio do evento de loja para acompanhar (qualquer pessoa); `null` se o evento não tem. */
export async function getStoreEventTournament(
  db: Database,
  input: { eventId: string; viewerId: string | null },
) {
  const [row] = await db
    .select({ id: tournaments.id })
    .from(tournaments)
    .where(eq(tournaments.storeEventId, input.eventId))
    .limit(1);
  if (!row) return null;
  return getTournament(db, { tournamentId: row.id, userId: input.viewerId });
}

/** Valida o placar da mesa: pod = um vencedor ou empate; par = até o melhor de N. */
/** Confere a estrutura para o tipo de mesa; top cut só existe no suíço. */
function checkStructure(
  table: 'pod' | 'pair',
  structure: string | undefined,
  topCut: number | null | undefined,
): TournamentStructure {
  const chosen = (structure ?? 'swiss') as TournamentStructure;
  if (!structureOptions(table).includes(chosen)) {
    throw new DomainError('invalid_input', 'Estrutura de torneio inválida para este formato');
  }
  if (chosen !== 'swiss' && topCut != null) {
    throw new DomainError('invalid_input', 'Top cut só existe no suíço');
  }
  return chosen;
}

/** Sorteio (Fisher–Yates) da chave da eliminação simples. */
function shuffled<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Confere o tamanho do top cut para o tipo de mesa (lança `invalid_input`). */
function checkTopCut(table: 'pod' | 'pair', topCut: number | null | undefined) {
  if (topCut != null && !isTopCutSize(table, topCut)) {
    throw new DomainError('invalid_input', 'Tamanho de top cut inválido para este formato');
  }
  return topCut ?? null;
}

function checkResult(
  row: TournamentRow,
  entrants: readonly string[],
  gameWins: Record<string, number>,
  gameDraws: number,
) {
  const bad = () => new DomainError('invalid_input', 'Resultado inválido para esta mesa');
  const keys = Object.keys(gameWins);
  if (keys.some((k) => !entrants.includes(k))) throw bad();
  const values = Object.values(gameWins);
  if ([...values, gameDraws].some((v) => !Number.isInteger(v) || v < 0)) throw bad();
  const total = values.reduce((s, v) => s + v, 0) + gameDraws;
  if (row.tableKind === 'pod') {
    const winners = values.filter((v) => v > 0);
    const ok =
      (winners.length === 1 && winners[0] === 1 && gameDraws === 0) ||
      (total === 1 && gameDraws === 1);
    if (!ok) throw bad();
    return;
  }
  const needed = Math.ceil(row.bestOf / 2);
  if (total < 1 || total > row.bestOf || values.some((v) => v > needed)) throw bad();
}

/** Partidas do grupo a partir do resultado da mesa (uma no pod; uma por jogo no par). */
function gamesFor(
  row: TournamentRow,
  entrants: readonly string[],
  members: Map<string, string[]>,
  gameWins: Record<string, number>,
  gameDraws: number,
): GamePlayerInput[][] {
  const teams = formatRules(row.format).structure === 'teams';
  const playersFor = (winner: string | null): GamePlayerInput[] =>
    entrants.flatMap((entrant, i) =>
      (members.get(entrant) ?? []).map((userId) => ({
        userId,
        result: winner === null ? 'draw' : entrant === winner ? 'win' : 'loss',
        team: teams ? i + 1 : null,
      })),
    );
  if (row.tableKind === 'pod') {
    const winner = entrants.find((e) => (gameWins[e] ?? 0) > 0) ?? null;
    return [playersFor(winner).map((p, i) => ({ ...p, seat: i + 1 }))];
  }
  const list: GamePlayerInput[][] = [];
  for (const entrant of entrants)
    for (let g = 0; g < (gameWins[entrant] ?? 0); g++) list.push(playersFor(entrant));
  for (let g = 0; g < gameDraws; g++) list.push(playersFor(null));
  return list;
}

/**
 * Registra o resultado da mesa: quem está nela (enquanto não tem resultado) ou quem organiza
 * (também para corrigir). Vale na hora; se o torneio conta no ranking, os jogos viram partidas do
 * grupo (refeitas numa correção).
 */
export async function reportTable(
  db: Database,
  input: {
    tableId: string;
    userId: string;
    gameWins: Record<string, number>;
    gameDraws: number;
    /** Da URL: a mesa precisa ser deste torneio. */
    tournamentId?: string;
    /** Detalhes da partida (modo mesa); valem quando a mesa vira uma partida só. */
    details?: {
      firstPlayerId?: string | null;
      winningTurn?: number | null;
      durationMinutes?: number | null;
    };
  },
) {
  const [table] = await db
    .select()
    .from(tournamentTables)
    .where(eq(tournamentTables.id, input.tableId))
    .limit(1);
  if (!table || (input.tournamentId && table.tournamentId !== input.tournamentId)) {
    throw new DomainError('not_found', 'Mesa não encontrada');
  }
  const { row, canManage } = await loadTournament(db, table.tournamentId, input.userId);
  if (table.entrantIds.length < 2)
    throw new DomainError('conflict', 'Mesa de bye não tem resultado');
  const memberRows = await db
    .select()
    .from(tournamentEntrantMembers)
    .where(inArray(tournamentEntrantMembers.entrantId, table.entrantIds))
    .orderBy(asc(tournamentEntrantMembers.position));
  const members = new Map<string, string[]>();
  for (const m of memberRows)
    members.set(m.entrantId, [...(members.get(m.entrantId) ?? []), m.userId]);
  const atTable = memberRows.some((m) => m.userId === input.userId);
  if (!canManage && (!atTable || table.reportedAt)) {
    throw new DomainError(
      'forbidden',
      table.reportedAt
        ? 'Só quem organiza corrige um resultado'
        : 'Só quem está na mesa ou organiza registra o resultado',
    );
  }
  const gameWins = Object.fromEntries(
    Object.entries(input.gameWins).filter(([, v]) => v !== 0),
  ) as Record<string, number>;
  if (row.status !== 'running') throw new DomainError('conflict', 'O torneio não está rodando');
  checkResult(row, table.entrantIds, gameWins, input.gameDraws);
  const [stage] = await db
    .select({ stage: tournamentRounds.stage })
    .from(tournamentRounds)
    .where(eq(tournamentRounds.id, table.roundId));
  if (stage?.stage === 'top') {
    // Eliminação no um contra um: alguém precisa vencer a mesa.
    const outcome = tableOutcome({
      entrants: table.entrantIds,
      gameWins,
      gameDraws: input.gameDraws,
    });
    if (row.tableKind === 'pair' && !Object.values(outcome).includes('win')) {
      throw new DomainError('invalid_input', 'No top cut, a mesa precisa de um vencedor');
    }
  } else {
    const [top] = await db
      .select({ id: tournamentRounds.id })
      .from(tournamentRounds)
      .where(and(eq(tournamentRounds.tournamentId, row.id), eq(tournamentRounds.stage, 'top')))
      .limit(1);
    if (top) throw new DomainError('conflict', 'O suíço já fechou: o top cut começou');
  }

  // Correção: as partidas antigas desta mesa saem antes das novas.
  if (table.gameIds.length) await db.delete(games).where(inArray(games.id, table.gameIds));
  const gameIds: string[] = [];
  if (row.countsInRanking && row.eventId) {
    const list = gamesFor(row, table.entrantIds, members, gameWins, input.gameDraws);
    for (const players of list) {
      const game = await recordGame(db, {
        eventId: row.eventId,
        userId: input.userId,
        format: isGameFormat(row.format) ? row.format : undefined,
        players,
        ...(list.length === 1 ? input.details : {}),
      });
      gameIds.push(game.id);
    }
  }
  await db
    .update(tournamentTables)
    .set({
      gameWins,
      gameDraws: input.gameDraws,
      gameIds,
      reportedBy: input.userId,
      reportedAt: new Date(),
    })
    .where(eq(tournamentTables.id, table.id));
  const [round] = await db
    .select({ number: tournamentRounds.number })
    .from(tournamentRounds)
    .where(eq(tournamentRounds.id, table.roundId));
  await log(db, row.id, 'table_reported', {
    round: round?.number,
    table: table.number,
    gameWins,
    gameDraws: input.gameDraws,
    corrected: Boolean(table.reportedAt),
  });
}

/** Encerra o torneio: registra os campeões e avisa quem jogou. */
async function finish(db: Database, row: TournamentRow, champions: string[], round: number) {
  await db.update(tournaments).set({ status: 'finished' }).where(eq(tournaments.id, row.id));
  await log(db, row.id, 'finished', { champions });
  await notifyEntrants(db, row, 'finished', round);
  return { finished: true as const };
}

/**
 * Próxima rodada (quem organiza), quando todas as mesas da atual têm resultado. Depois da última,
 * encerra o torneio.
 */
export async function nextRound(
  db: Database,
  input: { tournamentId: string; userId: string; random?: () => number },
) {
  const { row } = await requireOrganizer(db, input.tournamentId, input.userId);
  if (row.status !== 'running') throw new DomainError('conflict', 'O torneio não está rodando');
  const [current] = await db
    .select()
    .from(tournamentRounds)
    .where(eq(tournamentRounds.tournamentId, row.id))
    .orderBy(desc(tournamentRounds.number))
    .limit(1);
  const tables = await db
    .select({ reportedAt: tournamentTables.reportedAt })
    .from(tournamentTables)
    .where(eq(tournamentTables.roundId, current!.id));
  if (tables.some((t) => !t.reportedAt)) {
    throw new DomainError('conflict', 'Ainda há mesas sem resultado nesta rodada');
  }
  let champions: string[];
  if (row.structure === 'double_elimination') {
    const plan = planDoubleElimination({
      seeds: await entrantIdsOf(db, row.id),
      played: await bracketRounds(db, row.id),
    });
    if ('next' in plan) {
      await createRound(db, row, current!.number + 1, undefined, {
        tables: plan.next.map((x) => x.entrants),
        stage: 'top',
        brackets: plan.next.map((x) => x.bracket),
      });
      return { finished: false as const };
    }
    return finish(db, row, [plan.champion], current!.number);
  }
  if (row.structure === 'single_elimination') {
    const { played } = await topCutState(db, row);
    const plan = planKnockout({ seeds: await entrantIdsOf(db, row.id), played });
    if ('next' in plan) {
      await createRound(db, row, current!.number + 1, undefined, {
        tables: plan.next,
        stage: 'top',
      });
      return { finished: false as const };
    }
    return finish(db, row, [plan.champion], current!.number);
  }
  if (row.structure === 'round_robin' && current!.number < (row.rounds ?? 0)) {
    const schedule = roundRobinSchedule(await entrantIdsOf(db, row.id));
    await createRound(db, row, current!.number + 1, undefined, {
      tables: schedule[current!.number]!,
      stage: 'swiss',
    });
    return { finished: false as const };
  }
  const swissDone = current!.stage === 'top' || current!.number >= (row.rounds ?? 0);
  if (!swissDone) {
    await createRound(db, row, current!.number + 1, input.random);
    return { finished: false as const };
  }
  if (row.topCut) {
    const { seeds, played } = await topCutState(db, row);
    const plan = planTopCut({
      table: row.tableKind as 'pod' | 'pair',
      size: row.topCut,
      seeds,
      played,
    });
    if ('next' in plan) {
      await createRound(db, row, current!.number + 1, undefined, {
        tables: plan.next,
        stage: 'top',
      });
      return { finished: false as const };
    }
    champions = [plan.champion];
  } else {
    const table = standings(await entrantIdsOf(db, row.id), await playedRounds(db, row.id), {
      win: row.pointsWin,
      draw: row.pointsDraw,
      loss: row.pointsLoss,
    });
    champions = table.filter((s) => s.rank === 1).map((s) => s.entrant);
  }
  return finish(db, row, champions, current!.number);
}

/**
 * O que vem depois (para o botão de quem organiza), com todas as mesas da rodada atual registradas:
 * mais uma rodada (`round`, inclusive a próxima fase do top), começar o top (`topCut`) ou encerrar.
 */
function nextStepOf(
  row: TournamentRow,
  rounds: (typeof tournamentRounds.$inferSelect)[],
  tables: (typeof tournamentTables.$inferSelect)[],
): 'round' | 'topCut' | 'finish' | null {
  const current = rounds.at(-1);
  if (row.status !== 'running' || !current) return null;
  const open = tables.filter((t) => t.roundId === current.id);
  if (open.some((t) => !t.reportedAt)) return null;
  if (current.stage === 'swiss') {
    if (current.number < (row.rounds ?? 0)) return 'round';
    return row.topCut ? 'topCut' : 'finish';
  }
  // Eliminação dupla: encerra depois da grande final (rodadas só da chave dos perdedores podem
  // ter uma mesa só).
  if (row.structure === 'double_elimination') {
    return open.some((t) => t.bracket === 'final') ? 'finish' : 'round';
  }
  // No top: depois da mesa única (a final), encerra.
  return open.length === 1 ? 'finish' : 'round';
}

/** Campeão: o primeiro registrado no encerramento (com top, o vencedor da final). */
function championOf(
  row: TournamentRow,
  timeline: { kind: string; data: Record<string, unknown> }[],
): string | null {
  if (row.status !== 'finished') return null;
  const done = timeline.findLast((e) => e.kind === 'finished');
  const champions = Array.isArray(done?.data.champions) ? done.data.champions : [];
  return champions.length === 1 ? String(champions[0]) : null;
}

/** Página do torneio: inscrições, rodadas e mesas, classificação e linha do tempo. */
export async function getTournament(
  db: Database,
  input: { tournamentId: string; userId: string | null },
): Promise<TournamentView> {
  const { row, canManage } = await loadTournament(db, input.tournamentId, input.userId);
  const full = await buildView(db, row, canManage, input.userId);
  // Torneio de loja: quem não é da equipe vê como na página pública (primeiros nomes, sem IDs de
  // conta), menos a própria inscrição, que precisa do ID para registrar a mesa.
  if (row.storeEventId && !canManage) return anonymized(db, row, full, input.userId);
  return full;
}

/**
 * Tira o que identifica as pessoas: só o primeiro nome (com a inicial do sobrenome quando repete),
 * sem IDs de conta (exceto os de `keepFor`, a própria pessoa) e sem grupo, encontro ou quem criou.
 */
async function anonymized(
  db: Database,
  row: TournamentRow,
  full: TournamentView,
  keepFor: string | null,
): Promise<TournamentView> {
  const people = await db
    .select({
      userId: tournamentEntrantMembers.userId,
      name: user.name,
      entrantId: tournamentEntrantMembers.entrantId,
    })
    .from(tournamentEntrantMembers)
    .innerJoin(user, eq(user.id, tournamentEntrantMembers.userId))
    .where(eq(tournamentEntrantMembers.tournamentId, row.id))
    .orderBy(asc(tournamentEntrantMembers.position));
  const shown = displayNames(people);
  const firstOnly = (name: string) => name.trim().split(/\s+/)[0] || name;
  return {
    ...full,
    tournament: { ...full.tournament, groupId: null, eventId: null, createdBy: null },
    entrants: full.entrants.map((e) => ({
      ...e,
      memberIds: keepFor && e.memberIds.includes(keepFor) ? e.memberIds : [],
      name: e.guest
        ? firstOnly(e.name)
        : people
            .filter((p) => p.entrantId === e.id)
            .map((p) => shown.get(p.userId)!)
            .join(' & '),
    })),
  };
}

/** Monta a página do torneio (sem conferir acesso: quem chama já conferiu). */
async function buildView(
  db: Database,
  row: TournamentRow,
  canManage: boolean,
  viewerId: string | null,
) {
  const [entrantRows, memberRows, rounds, tables, timeline, [event]] = await Promise.all([
    entrantIdsOf(db, row.id),
    db
      .select({
        entrantId: tournamentEntrantMembers.entrantId,
        userId: tournamentEntrantMembers.userId,
        name: user.name,
      })
      .from(tournamentEntrantMembers)
      .innerJoin(user, eq(user.id, tournamentEntrantMembers.userId))
      .where(eq(tournamentEntrantMembers.tournamentId, row.id))
      .orderBy(asc(tournamentEntrantMembers.position)),
    db
      .select()
      .from(tournamentRounds)
      .where(eq(tournamentRounds.tournamentId, row.id))
      .orderBy(asc(tournamentRounds.number)),
    db
      .select()
      .from(tournamentTables)
      .where(eq(tournamentTables.tournamentId, row.id))
      .orderBy(asc(tournamentTables.number)),
    db
      .select({
        kind: tournamentEvents.kind,
        data: tournamentEvents.data,
        createdAt: tournamentEvents.createdAt,
      })
      .from(tournamentEvents)
      .where(eq(tournamentEvents.tournamentId, row.id))
      .orderBy(asc(tournamentEvents.createdAt)),
    row.eventId
      ? db
          .select({ title: events.title, startsAt: events.startsAt })
          .from(events)
          .where(eq(events.id, row.eventId))
      : db
          .select({ title: storeEvents.title, startsAt: storeEvents.startsAt })
          .from(storeEvents)
          .where(eq(storeEvents.id, row.storeEventId!)),
  ]);
  const guests = await db
    .select({ id: tournamentEntrants.id, guestName: tournamentEntrants.guestName })
    .from(tournamentEntrants)
    .where(
      and(eq(tournamentEntrants.tournamentId, row.id), isNotNull(tournamentEntrants.guestName)),
    );
  const guestName = new Map(guests.map((g) => [g.id, g.guestName!]));
  const entrants = entrantRows.map((id) => {
    const members = memberRows.filter((m) => m.entrantId === id);
    return {
      id,
      memberIds: members.map((m) => m.userId),
      name: guestName.get(id) ?? members.map((m) => m.name).join(' & '),
      guest: guestName.has(id),
    };
  });
  const mine = viewerId ? (entrants.find((e) => e.memberIds.includes(viewerId))?.id ?? null) : null;
  const swissRounds = rounds.filter((r) => r.stage === 'swiss');
  const played: PlayedRound[] = swissRounds.map((r) => ({
    tables: tables
      .filter((t) => t.roundId === r.id && t.reportedAt)
      .map((t) => ({ entrants: t.entrantIds, gameWins: t.gameWins ?? {}, gameDraws: t.gameDraws })),
  }));
  return {
    tournament: view(row),
    event: event ?? null,
    canManage,
    myEntrantId: mine,
    entrants,
    rounds: rounds.map((r) => ({
      id: r.id,
      number: r.number,
      /** Quando a rodada começou (relógio do telão). */
      startedAt: r.createdAt,
      stage: r.stage as 'swiss' | 'top',
      stageName:
        r.stage === 'top' && row.structure === 'single_elimination'
          ? eliminationStageName(row.rounds ?? 1, rounds.filter((x) => x.number < r.number).length)
          : r.stage === 'top' && row.topCut
            ? topCutStageName({
                table: row.tableKind as 'pod' | 'pair',
                size: row.topCut,
                index: rounds.filter((x) => x.stage === 'top' && x.number < r.number).length,
              })
            : null,
      tables: tables
        .filter((t) => t.roundId === r.id)
        .map((t) => ({
          id: t.id,
          number: t.number,
          entrants: t.entrantIds,
          gameWins: t.gameWins ?? {},
          gameDraws: t.gameDraws,
          reported: Boolean(t.reportedAt),
          bracket: t.bracket as Bracket | null,
        })),
    })),
    standings: standings(entrantRows, played, {
      win: row.pointsWin,
      draw: row.pointsDraw,
      loss: row.pointsLoss,
    }),
    timeline,
    nextStep: nextStepOf(row, rounds, tables),
    champion: championOf(row, timeline),
  };
}
export type TournamentView = Awaited<ReturnType<typeof buildView>>;

/**
 * Página pública do torneio (9.5), para quem tem o link: rodadas, mesas, classificação e linha
 * do tempo, com só o primeiro nome de cada pessoa (com a inicial do sobrenome quando repete).
 * O título e a data do encontro aparecem (subtítulo da página); nada de grupo, e-mail, foto ou ids
 * de conta. `null` antes de começar ou se não existe.
 */
export async function getPublicTournament(
  db: Database,
  tournamentId: string,
): Promise<TournamentView | null> {
  const [row] = await db
    .select()
    .from(tournaments)
    .where(eq(tournaments.id, tournamentId))
    .limit(1);
  if (!row || row.status === 'registration') return null;
  const full = await buildView(db, row, false, null);
  return anonymized(db, row, full, null);
}

/** Torneios do grupo, mais novos primeiro. */
export async function listTournaments(db: Database, input: { groupId: string; userId: string }) {
  await requireMembership(db, input.groupId, input.userId);
  const rows = await db
    .select({
      id: tournaments.id,
      name: tournaments.name,
      format: tournaments.format,
      status: tournaments.status,
      eventId: tournaments.eventId,
      createdAt: tournaments.createdAt,
    })
    .from(tournaments)
    .where(eq(tournaments.groupId, input.groupId))
    .orderBy(desc(tournaments.createdAt));
  if (!rows.length) return [];
  const counts = await db
    .select({ tournamentId: tournamentEntrants.tournamentId, n: count() })
    .from(tournamentEntrants)
    .where(
      inArray(
        tournamentEntrants.tournamentId,
        rows.map((r) => r.id),
      ),
    )
    .groupBy(tournamentEntrants.tournamentId);
  const countOf = new Map(counts.map((c) => [c.tournamentId, Number(c.n)]));
  return rows.map((r) => ({ ...r, entrants: countOf.get(r.id) ?? 0 }));
}

/** Apaga o torneio (quem organiza). As partidas já registradas continuam no grupo. */
export async function deleteTournament(
  db: Database,
  input: { tournamentId: string; userId: string },
) {
  const { row } = await requireOrganizer(db, input.tournamentId, input.userId);
  // Os avisos do torneio apontam para uma página que deixa de existir (ex.: torneio de teste).
  await db
    .delete(notifications)
    .where(
      and(
        sql`${notifications.data}->>'kind' = 'tournament'`,
        sql`${notifications.data}->>'tournamentId' = ${row.id}`,
      ),
    );
  await db.delete(tournaments).where(eq(tournaments.id, row.id));
}

/** Um lugar da mesa ao vivo (ver `LiveSeat` em `@boramarcar/core/table`). */
export type TableLiveSeat = (typeof tournamentTableLive.$inferSelect)['seats'][number];

/**
 * Mesa ao vivo (telão, 9.6): o modo mesa aberto pela mesa do torneio manda os números a cada
 * mudança. Só quem está na mesa ou organiza; só lugares de inscrições desta mesa. Depois do
 * resultado, números atrasados do aparelho são ignorados (`saved: false`).
 */
export async function saveTableLive(
  db: Database,
  input: { tournamentId: string; tableId: string; userId: string; seats: TableLiveSeat[] },
) {
  const [table] = await db
    .select()
    .from(tournamentTables)
    .where(eq(tournamentTables.id, input.tableId))
    .limit(1);
  if (!table || table.tournamentId !== input.tournamentId) {
    throw new DomainError('not_found', 'Mesa não encontrada');
  }
  const { row, canManage } = await loadTournament(db, table.tournamentId, input.userId);
  if (!canManage) {
    const [member] = await db
      .select({ userId: tournamentEntrantMembers.userId })
      .from(tournamentEntrantMembers)
      .where(
        and(
          inArray(tournamentEntrantMembers.entrantId, table.entrantIds),
          eq(tournamentEntrantMembers.userId, input.userId),
        ),
      )
      .limit(1);
    if (!member) throw new DomainError('forbidden', 'Só quem está na mesa ou organiza');
  }
  const ids = input.seats.map((s) => s.entrantId);
  if (new Set(ids).size !== ids.length || ids.some((id) => !table.entrantIds.includes(id))) {
    throw new DomainError('invalid_input', 'Lugares que não são desta mesa');
  }
  if (row.status !== 'running' || table.reportedAt) return { saved: false };
  await db
    .insert(tournamentTableLive)
    .values({
      tableId: table.id,
      tournamentId: table.tournamentId,
      seats: input.seats,
      updatedBy: input.userId,
    })
    .onConflictDoUpdate({
      target: tournamentTableLive.tableId,
      set: { seats: input.seats, updatedBy: input.userId, updatedAt: new Date() },
    });
  return { saved: true };
}

/** Últimos números de cada mesa do torneio (por id da mesa), para o telão. */
export async function getTableLive(db: Database, tournamentId: string) {
  const rows = await db
    .select({ tableId: tournamentTableLive.tableId, seats: tournamentTableLive.seats })
    .from(tournamentTableLive)
    .where(eq(tournamentTableLive.tournamentId, tournamentId));
  return new Map(rows.map((r) => [r.tableId, r.seats]));
}
