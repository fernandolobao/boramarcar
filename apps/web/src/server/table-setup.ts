import { isGameFormat, type GameFormat } from '@boramarcar/core';
import { tableModeEligible } from '@boramarcar/core/tournaments';
import {
  deckCommanderNames,
  getDeckRatings,
  getEventDetail,
  getGroupSettings,
  getStoreEventPublic,
  getTournament,
  listDecksForUsers,
  listMembers,
  type Database,
} from '@boramarcar/db';

export interface TableSetup {
  eventId: string;
  title: string;
  status: 'scheduled' | 'cancelled' | 'finished';
  defaultFormat: GameFormat;
  /** Membros do grupo (confirmados primeiro) com os decks de cada um. */
  players: {
    userId: string;
    name: string;
    confirmed: boolean;
    /**
     * `commanders`: nomes dos comandantes do deck (dois com parceiros). `bracket`: o estimado
     * (2 = 1–2, 3, 4 = 4–5), para a mesa equilibrada (17.4); `null` fora do Commander.
     */
    decks: { id: string; name: string; commanders: string[]; bracket: 2 | 3 | 4 | null }[];
    /** Decks em rascunho (só os de quem abre a mesa): entram só em partida de Draft. */
    draftDecks: { id: string; name: string; commanders: string[]; bracket: 2 | 3 | 4 | null }[];
  }[];
}

/** O que o modo mesa (5.6) precisa para montar a mesa, no site e no app. */
export async function getTableSetup(
  db: Database,
  input: { eventId: string; userId: string },
): Promise<TableSetup> {
  const event = await getEventDetail(db, input);
  const [members, settings] = await Promise.all([
    listMembers(db, event.groupId),
    getGroupSettings(db, { groupId: event.groupId, userId: input.userId }),
  ]);
  const decks = await listDecksForUsers(
    db,
    members.map((m) => m.userId),
    input.userId,
  );
  const [commanders, ratings] = await Promise.all([
    deckCommanderNames(
      db,
      decks.map((d) => d.id),
    ),
    getDeckRatings(
      db,
      decks.map((d) => d.id),
    ),
  ]);
  const bracketOf = (id: string) => ratings.get(id)?.bracket ?? null;
  const confirmed = new Set(
    event.participants.filter((p) => p.rsvp === 'yes').map((p) => p.userId),
  );
  const players = [...members]
    .sort((a, b) => Number(confirmed.has(b.userId)) - Number(confirmed.has(a.userId)))
    .map((m) => ({
      userId: m.userId,
      name: m.name,
      confirmed: confirmed.has(m.userId),
      decks: decks
        .filter((d) => d.ownerId === m.userId && !d.draft)
        .map((d) => ({
          id: d.id,
          name: d.name,
          commanders: commanders.get(d.id) ?? [],
          bracket: bracketOf(d.id),
        })),
      draftDecks: decks
        .filter((d) => d.ownerId === m.userId && d.draft)
        .map((d) => ({
          id: d.id,
          name: d.name,
          commanders: commanders.get(d.id) ?? [],
          bracket: bracketOf(d.id),
        })),
    }));
  return {
    eventId: event.id,
    title: event.title,
    status: event.status,
    defaultFormat: settings.defaultFormat,
    players,
  };
}

/**
 * Modo mesa a partir da mesa do torneio, sem encontro de grupo (torneio de loja, 9.6): qualquer
 * pessoa sentada na mesa (ou quem organiza) abre no próprio aparelho. Convidados sem conta entram
 * pelo id da inscrição. `null` quando a mesa não pode ir para o modo mesa ou a pessoa não está nela.
 */
export async function getTournamentTableSetup(
  db: Database,
  input: { tournamentId: string; tableId: string; userId: string },
) {
  const view = await getTournament(db, {
    tournamentId: input.tournamentId,
    userId: input.userId,
  }).catch(() => null);
  const table = view?.rounds.at(-1)?.tables.find((x) => x.id === input.tableId);
  if (!view || !table || !tableModeEligible(view.tournament, table)) return null;
  const seated = table.entrants.map((id) => view.entrants.find((e) => e.id === id)!);
  const atTable = seated.some((e) => e.memberIds.includes(input.userId));
  if (!view.canManage && !atTable) return null;
  // Quem joga: a conta da inscrição; convidado sem conta, a própria inscrição.
  const seatOf = (e: (typeof seated)[number]) => e.memberIds[0] ?? e.id;
  const accounts = seated.flatMap((e) => (e.memberIds[0] ? [e.memberIds[0]] : []));
  const decks = await listDecksForUsers(db, accounts, input.userId);
  const commanders = await deckCommanderNames(
    db,
    decks.map((d) => d.id),
  );
  const format = view.tournament.format;
  const storeEvent = view.tournament.storeEventId
    ? await getStoreEventPublic(db, { eventId: view.tournament.storeEventId })
    : null;
  return {
    /** Chave da partida salva no aparelho (não há encontro). */
    storageId: `torneio-${view.tournament.id}`,
    defaultFormat: (isGameFormat(format) ? format : 'other') as GameFormat,
    players: seated.map((e) => ({
      userId: seatOf(e),
      name: e.name,
      confirmed: true,
      decks: decks
        .filter((d) => d.ownerId === e.memberIds[0] && !d.draft)
        .map((d) => ({ id: d.id, name: d.name, commanders: commanders.get(d.id) ?? [] })),
      draftDecks: decks
        .filter((d) => d.ownerId === e.memberIds[0] && d.draft)
        .map((d) => ({ id: d.id, name: d.name, commanders: commanders.get(d.id) ?? [] })),
    })),
    tournament: {
      id: view.tournament.id,
      name: view.tournament.name,
      tableId: table.id,
      tableNumber: table.number,
      format: (isGameFormat(format) ? format : 'other') as GameFormat,
      seats: seated.map(seatOf),
      entrantOf: Object.fromEntries(seated.map((e) => [seatOf(e), e.id])),
      backHref: storeEvent
        ? `/lojas/${storeEvent.store.slug}/eventos/${storeEvent.id}#torneio`
        : `/torneios/${view.tournament.id}`,
    },
  };
}
