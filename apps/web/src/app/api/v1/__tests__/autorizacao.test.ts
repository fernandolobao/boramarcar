/**
 * Matriz de autorização (roadmap 8.1): cada rota da API com recurso de outra pessoa ou de outro
 * grupo é chamada por quem não deveria ter acesso, e a resposta precisa ser 403/404 **sem** os
 * dados do recurso no corpo. Rotas novas com ID na URL entram aqui (ver CLAUDE.md).
 */
import { mapScryfallCard, type ImportedDeck } from '@boramarcar/core';
import {
  addNotifications,
  createAnnouncement,
  listNotifications,
  addAvailability,
  addAvailabilityRule,
  addCollectionCard,
  createEvent,
  createGroup,
  createLocation,
  createSeason,
  getDeck,
  joinGroup,
  listCollection,
  recordGame,
  saveImportedDeck,
  startLiveTable,
  updateDeck,
  addEntrant,
  createTournament,
  getTournament,
  reportTable,
  startTournament,
  acceptStoreInvite,
  createStore,
  inviteStoreMember,
  createStoreEvent,
  registerForStoreEvent,
} from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, dbMock, sessionMock, testState } from '@/test/api';

vi.mock('@/server/session', () => sessionMock);
vi.mock('@/server/db', () => dbMock);

const r = {
  ruleExceptions: await import('../availability-rules/[ruleId]/exceptions/route'),
  rule: await import('../availability-rules/[ruleId]/route'),
  slot: await import('../availability/[slotId]/route'),
  collectionEntry: await import('../collection/[entryId]/route'),
  alternatives: await import('../decks/[deckId]/alternatives/route'),
  comparison: await import('../decks/[deckId]/comparison/route'),
  analysis: await import('../decks/[deckId]/analysis/route'),
  arcana: await import('../decks/[deckId]/arcana/route'),
  arcanaFeedback: await import('../decks/[deckId]/arcana/feedback/route'),
  deckVersions: await import('../decks/[deckId]/versions/route'),
  deckRestore: await import('../decks/[deckId]/versions/[versionId]/restore/route'),
  deckCard: await import('../decks/[deckId]/cards/[cardId]/route'),
  exportDeck: await import('../decks/[deckId]/export/route'),
  publishDeck: await import('../decks/[deckId]/publish/route'),
  collectionMatches: await import('../decks/[deckId]/collection-matches/route'),
  upgrades: await import('../decks/[deckId]/upgrades/route'),
  deckPerformance: await import('../decks/[deckId]/performance/route'),
  linePrint: await import('../decks/[deckId]/lines/print/route'),
  lines: await import('../decks/[deckId]/lines/route'),
  moveLine: await import('../decks/[deckId]/lines/move/route'),
  commander: await import('../decks/[deckId]/commander/route'),
  proxies: await import('../decks/[deckId]/proxies/route'),
  deck: await import('../decks/[deckId]/route'),
  sync: await import('../decks/[deckId]/sync/route'),
  eventGames: await import('../events/[eventId]/games/route'),
  ics: await import('../events/[eventId]/ics/route'),
  pairings: await import('../events/[eventId]/pairings/route'),
  event: await import('../events/[eventId]/route'),
  rsvp: await import('../events/[eventId]/rsvp/route'),
  table: await import('../events/[eventId]/table/route'),
  liveTables: await import('../events/[eventId]/live-tables/route'),
  liveTable: await import('../events/[eventId]/live-tables/[tableId]/route'),
  game: await import('../games/[gameId]/route'),
  groupRules: await import('../groups/[groupId]/availability-rules/route'),
  range: await import('../groups/[groupId]/availability/range/route'),
  availability: await import('../groups/[groupId]/availability/route'),
  windows: await import('../groups/[groupId]/availability/windows/route'),
  events: await import('../groups/[groupId]/events/route'),
  history: await import('../groups/[groupId]/events/history/route'),
  invite: await import('../groups/[groupId]/invite/route'),
  location: await import('../groups/[groupId]/locations/[locationId]/route'),
  locations: await import('../groups/[groupId]/locations/route'),
  member: await import('../groups/[groupId]/members/[userId]/route'),
  nudge: await import('../groups/[groupId]/members/[userId]/nudge/route'),
  attendance: await import('../groups/[groupId]/attendance/route'),
  members: await import('../groups/[groupId]/members/route'),
  ranking: await import('../groups/[groupId]/ranking/route'),
  elo: await import('../groups/[groupId]/elo/route'),
  seasons: await import('../groups/[groupId]/seasons/route'),
  settings: await import('../groups/[groupId]/settings/route'),
  stats: await import('../groups/[groupId]/stats/route'),
  records: await import('../groups/[groupId]/records/route'),
  monthlyLink: await import('../groups/[groupId]/monthly-link/route'),
  partners: await import('../groups/[groupId]/partners/route'),
  beta: await import('../groups/[groupId]/beta/route'),
  transfer: await import('../groups/[groupId]/transfer/route'),
  activeGroup: await import('../me/active-group/route'),
  player: await import('../players/[userId]/route'),
  season: await import('../seasons/[seasonId]/route'),
  notificationRead: await import('../me/notifications/[notificationId]/read/route'),
  announcements: await import('../admin/announcements/route'),
  announcement: await import('../admin/announcements/[announcementId]/route'),
  publish: await import('../admin/announcements/[announcementId]/publish/route'),
  announcementImages: await import('../admin/announcements/images/route'),
  groupTournaments: await import('../groups/[groupId]/tournaments/route'),
  eventTournaments: await import('../events/[eventId]/tournaments/route'),
  tournament: await import('../tournaments/[tournamentId]/route'),
  entrants: await import('../tournaments/[tournamentId]/entrants/route'),
  entrant: await import('../tournaments/[tournamentId]/entrants/[entrantId]/route'),
  start: await import('../tournaments/[tournamentId]/start/route'),
  next: await import('../tournaments/[tournamentId]/next/route'),
  tournamentTable: await import('../tournaments/[tournamentId]/tables/[tableId]/route'),
  tournamentTableLive: await import('../tournaments/[tournamentId]/tables/[tableId]/live/route'),
  adminStores: await import('../admin/stores/route'),
  costs: await import('../admin/costs/route'),
  cost: await import('../admin/costs/[entryId]/route'),
  costsCopy: await import('../admin/costs/copy/route'),
  adminStore: await import('../admin/stores/[storeId]/route'),
  store: await import('../stores/[storeId]/route'),
  storeInvites: await import('../stores/[storeId]/invites/route'),
  storeInvite: await import('../stores/[storeId]/invites/[inviteId]/route'),
  storeMember: await import('../stores/[storeId]/members/[userId]/route'),
  acceptStoreInvite: await import('../store-invites/[token]/accept/route'),
  storeEvents: await import('../stores/[storeId]/events/route'),
  storeEvent: await import('../store-events/[eventId]/route'),
  storeEventCancel: await import('../store-events/[eventId]/cancel/route'),
  storeEventGuests: await import('../store-events/[eventId]/guests/route'),
  storeEntry: await import('../store-entries/[entryId]/route'),
  storeTournament: await import('../store-events/[eventId]/tournament/route'),
  storeLogo: await import('../stores/[storeId]/logo/route'),
  storeNotices: await import('../stores/[storeId]/notices/route'),
};

type U = Awaited<ReturnType<typeof createTestUser>>;
type Handler = (req: Request, ctx: { params: Promise<never> }) => Promise<Response>;

/** Chama a rota e devolve o corpo cru (texto), para procurar vazamentos em qualquer formato. */
async function hit(
  handler: Handler,
  method: string,
  params: Record<string, string>,
  body?: unknown,
) {
  // `__query` vira a query string (ex.: rotas GET com parâmetros obrigatórios).
  const { __query: query = '', ...routeParams } = params;
  const req = new Request(`http://localhost/${query}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await handler(req, { params: Promise.resolve(routeParams as never) });
  return { status: res.status, text: await res.text() };
}

/** Nada que identifique os dados do grupo secreto pode aparecer em respostas negadas. */
const SECRET = /secret|rua escondida|ana-dona@/i;

let close: () => Promise<void>;
let ana: U, bia: U, otto: U;
const ids: Record<string, string> = {};

const cards = [
  mapScryfallCard({
    id: 'omnath',
    name: 'Omnath, Locus of Mana',
    cmc: 3,
    mana_cost: '{2}{G}',
    type_line: 'Legendary Creature — Elemental',
    color_identity: ['G'],
    set: 'tst',
    collector_number: '1',
    legalities: { commander: 'legal' },
  }),
  mapScryfallCard({
    id: 'forest',
    name: 'Forest',
    cmc: 0,
    type_line: 'Basic Land — Forest',
    color_identity: ['G'],
    set: 'tst',
    collector_number: '2',
    legalities: { commander: 'legal' },
  }),
];
const deck = (name: string): ImportedDeck => ({
  name,
  source: 'text',
  entries: [
    { name: 'Omnath, Locus of Mana', quantity: 1, board: 'commander', scryfallId: 'omnath' },
    { name: 'Forest', quantity: 30, board: 'mainboard', scryfallId: 'forest' },
  ],
});

beforeAll(async () => {
  // Bracket Arcana liberado para todos aqui: a matriz confere a autorização, não a flag.
  process.env.FLAG_ARCANA_EMAILS = '*';
  const testDb = await createTestDb();
  const db = testDb.db;
  testState.db = db;
  close = testDb.close;
  // Ana é dona do "Grupo Secreto"; Bia é membro comum; Otto não tem nada a ver com eles.
  ana = await createTestUser(db, { name: 'Ana Secreta', email: 'ana-dona@example.com' });
  bia = await createTestUser(db, { name: 'Bia' });
  otto = await createTestUser(db, { name: 'Otto' });
  const group = await createGroup(db, { name: 'Grupo Secreto', userId: ana.id });
  await joinGroup(db, { inviteCode: group.inviteCode, userId: bia.id });
  await createGroup(db, { name: 'Mesa do Otto', userId: otto.id });
  ids.group = group.id;

  const location = await createLocation(db, {
    groupId: group.id,
    userId: ana.id,
    name: 'Casa Secreta',
    address: 'Rua Escondida, 123',
  });
  ids.location = location.id;
  const event = await createEvent(db, {
    groupId: group.id,
    userId: ana.id,
    title: 'Encontro Secreto',
    startsAt: new Date(Date.now() - 2 * 864e5),
    locationId: location.id,
    participantIds: [ana.id, bia.id],
  });
  ids.event = event.id;
  const game = await recordGame(db, {
    eventId: event.id,
    userId: ana.id,
    format: 'standard',
    players: [
      { userId: ana.id, result: 'win' },
      { userId: bia.id, result: 'loss' },
    ],
  });
  ids.game = game.id;
  // Partida em andamento no modo mesa da Ana com o Caio (Bia é do grupo, mas não joga nela).
  const caio = await createTestUser(db, { name: 'Caio' });
  await joinGroup(db, { inviteCode: group.inviteCode, userId: caio.id });
  const live = await startLiveTable(db, {
    eventId: event.id,
    userId: ana.id,
    state: {
      format: 'commander',
      players: [
        { userId: ana.id, name: 'Ana Secreta' },
        { userId: caio.id, name: 'Caio' },
      ],
    },
  });
  ids.liveTable = live.id;
  const season = await createSeason(db, {
    groupId: group.id,
    userId: ana.id,
    name: 'Temporada Secreta',
    startsAt: new Date('2026-01-01'),
    endsAt: new Date('2026-12-31'),
  });
  ids.season = season.id;
  const slot = await addAvailability(db, {
    groupId: group.id,
    userId: ana.id,
    startsAt: new Date(Date.now() + 864e5),
    endsAt: new Date(Date.now() + 864e5 + 3 * 36e5),
    note: 'Nota secreta',
  });
  ids.slot = slot.id;
  const rule = await addAvailabilityRule(db, {
    groupId: group.id,
    userId: ana.id,
    weekday: 5,
    startTime: '19:00',
    endTime: '23:00',
    timeZone: 'America/Sao_Paulo',
    note: 'Regra secreta',
  });
  ids.rule = rule.id;

  const privateDeck = await saveImportedDeck(db, {
    ownerId: ana.id,
    deck: deck('Deck Secreto Privado'),
    cards,
  });
  await updateDeck(db, { deckId: privateDeck.id, userId: ana.id, visibility: 'private' });
  ids.privateDeck = privateDeck.id;
  const groupDeck = await saveImportedDeck(db, {
    ownerId: ana.id,
    deck: deck('Deck Secreto do Grupo'),
    cards,
  });
  await updateDeck(db, { deckId: groupDeck.id, userId: ana.id, visibility: 'group' });
  ids.groupDeck = groupDeck.id;

  for (const key of ['privateDeck', 'groupDeck'] as const) {
    const detail = await getDeck(db, { deckId: ids[key]!, viewerId: ana.id });
    ids[`${key}Card`] = detail.lines[0]!.ids[0]!;
  }

  await addCollectionCard(db, { userId: ana.id, card: cards[0]!, quantity: 1, foil: false });
  const collection = await listCollection(db, ana.id);
  ids.collectionEntry = collection[0]!.id;
  await addNotifications(db, [
    {
      userId: ana.id,
      groupId: null,
      data: { kind: 'podium', userIds: [ana.id] },
    },
  ]);
  ids.notification = (await listNotifications(db, { userId: ana.id }))[0]!.id;
  // Torneio da Ana (Ana e Bia inscritas), já rodando, com a mesa registrada pela Ana.
  const tournament = await createTournament(db, {
    eventId: event.id,
    userId: ana.id,
    name: 'Torneio Secreto',
    format: 'standard',
    bestOf: 1,
  });
  ids.tournament = tournament.id;
  ids.anaEntrant = (
    await addEntrant(db, { tournamentId: tournament.id, userId: ana.id, memberIds: [ana.id] })
  ).id;
  await addEntrant(db, { tournamentId: tournament.id, userId: ana.id, memberIds: [bia.id] });
  await startTournament(db, { tournamentId: tournament.id, userId: ana.id });
  const tview = await getTournament(db, { tournamentId: tournament.id, userId: ana.id });
  const ttable = tview.rounds[0]!.tables[0]!;
  ids.tournamentTable = ttable.id;
  await reportTable(db, {
    tableId: ttable.id,
    userId: ana.id,
    gameWins: { [ids.anaEntrant]: 1 },
    gameDraws: 0,
  });
  // Loja da Ana (dona), com a Bia na equipe e um convite pendente para outra pessoa.
  const shop = await createStore(db, {
    name: 'Loja Secreta',
    municipalityCode: '4314902',
    email: 'ana-dona@example.com',
    createdBy: ana.id,
  });
  ids.store = shop.store.id;
  await acceptStoreInvite(db, { token: shop.invite.token, userId: ana.id, userEmail: ana.email });
  const staff = await inviteStoreMember(db, {
    storeId: shop.store.id,
    userId: ana.id,
    email: bia.email,
  });
  await acceptStoreInvite(db, { token: staff.token, userId: bia.id, userEmail: bia.email });
  const pending = await inviteStoreMember(db, {
    storeId: shop.store.id,
    userId: ana.id,
    email: 'convidada-secret@example.com',
  });
  ids.storeInvite = pending.id;
  ids.storeInviteToken = pending.token;
  const storeEvent = await createStoreEvent(db, {
    storeId: shop.store.id,
    userId: ana.id,
    title: 'Evento Secreto',
    startsAt: new Date(Date.now() + 5 * 864e5),
    format: 'commander',
    kind: 'casual',
  });
  ids.storeEvent = storeEvent.id;
  ids.storeEntry = (await registerForStoreEvent(db, { eventId: storeEvent.id, userId: bia.id })).id;
  ids.announcement = (
    await createAnnouncement(db, {
      title: 'Aviso secret',
      body: 'Texto secret',
      groupId: null,
      createdBy: ana.id,
    })
  ).id;
});
afterAll(() => close());
afterEach(() => {
  testState.user = null;
});

type Case = [
  label: string,
  handler: Handler,
  method: string,
  params: () => Record<string, string>,
  body?: unknown,
];

const deckLine = { name: 'Forest', board: 'mainboard', quantity: 31, proxies: 0 };
const deckCases = (key: 'privateDeck' | 'groupDeck'): Case[] => [
  [`GET deck (${key})`, r.deck.GET as Handler, 'GET', () => ({ deckId: ids[key]! })],
  [
    `PATCH deck (${key})`,
    r.deck.PATCH as Handler,
    'PATCH',
    () => ({ deckId: ids[key]! }),
    { name: 'X' },
  ],
  [`DELETE deck (${key})`, r.deck.DELETE as Handler, 'DELETE', () => ({ deckId: ids[key]! })],
  [`export (${key})`, r.exportDeck.GET as Handler, 'GET', () => ({ deckId: ids[key]! })],
  [`proxies (${key})`, r.proxies.GET as Handler, 'GET', () => ({ deckId: ids[key]! })],
  [`publicar (${key})`, r.publishDeck.POST as Handler, 'POST', () => ({ deckId: ids[key]! })],
  [
    `cartas da coleção (${key})`,
    r.collectionMatches.GET as Handler,
    'GET',
    () => ({ deckId: ids[key]! }),
  ],
  [
    `desempenho do deck (${key})`,
    r.deckPerformance.GET as Handler,
    'GET',
    () => ({ deckId: ids[key]! }),
  ],
  [
    `melhore com o que você já tem (${key})`,
    r.upgrades.GET as Handler,
    'GET',
    () => ({ deckId: ids[key]! }),
  ],
  [
    `alternativas (${key})`,
    r.alternatives.GET as Handler,
    'GET',
    () => ({ deckId: ids[key]!, __query: '?role=ramp' }),
  ],
  [`comparação (${key})`, r.comparison.GET as Handler, 'GET', () => ({ deckId: ids[key]! })],
  [`análise (${key})`, r.analysis.POST as Handler, 'POST', () => ({ deckId: ids[key]! })],
  [`Bracket Arcana (${key})`, r.arcana.GET as Handler, 'GET', () => ({ deckId: ids[key]! })],
  [
    `motor do Bracket Arcana (${key})`,
    r.arcana.PUT as Handler,
    'PUT',
    () => ({ deckId: ids[key]! }),
    { cards: null },
  ],
  [
    `"discordo desta nota" do Bracket Arcana (${key})`,
    r.arcanaFeedback.POST as Handler,
    'POST',
    () => ({ deckId: ids[key]! }),
    { axis: 'speed', direction: 'higher', score: 5, engine: [] },
  ],
  [`histórico (${key})`, r.deckVersions.GET as Handler, 'GET', () => ({ deckId: ids[key]! })],
  [
    `voltar versão (${key})`,
    r.deckRestore.POST as Handler,
    'POST',
    () => ({ deckId: ids[key]!, versionId: 'qualquer' }),
  ],
  [`sync (${key})`, r.sync.POST as Handler, 'POST', () => ({ deckId: ids[key]! }), {}],
  [`linha PUT (${key})`, r.lines.PUT as Handler, 'PUT', () => ({ deckId: ids[key]! }), deckLine],
  [
    `mover carta (${key})`,
    r.moveLine.POST as Handler,
    'POST',
    () => ({ deckId: ids[key]! }),
    { name: 'Sol Ring', from: 'mainboard', to: 'maybeboard' },
  ],
  [
    `tornar comandante (${key})`,
    r.commander.POST as Handler,
    'POST',
    () => ({ deckId: ids[key]! }),
    { name: 'Sol Ring', from: 'mainboard', mode: 'replace' },
  ],
  [
    `linha POST (${key})`,
    r.lines.POST as Handler,
    'POST',
    () => ({ deckId: ids[key]! }),
    { name: 'Forest', board: 'mainboard', quantity: 1, proxies: 0 },
  ],
  [
    `edição (${key})`,
    r.linePrint.POST as Handler,
    'POST',
    () => ({ deckId: ids[key]! }),
    {
      name: 'Forest',
      board: 'mainboard',
      fromScryfallId: 'forest',
      toScryfallId: 'forest',
      quantity: 1,
    },
  ],
  [
    `proxy da carta (${key})`,
    r.deckCard.PATCH as Handler,
    'PATCH',
    () => ({ deckId: ids[key]!, cardId: ids[`${key}Card`]! }),
    { isProxy: true },
  ],
];

/** Tudo do grupo secreto e da Ana, visto por quem não é do grupo (Otto). */
const outsiderCases: Case[] = [
  ['GET grupo: membros', r.members.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  ['GET grupo: ranking', r.ranking.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  ['GET grupo: força (ELO)', r.elo.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  ['GET grupo: estatísticas', r.stats.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  ['GET grupo: com quem jogar', r.partners.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  [
    'POST chamar para o próximo',
    r.nudge.POST as Handler,
    'POST',
    () => ({ groupId: ids.group!, userId: bia.id }),
    () => ({ eventId: ids.event! }),
  ],
  ['GET presença do grupo', r.attendance.GET as Handler, 'GET', () => ({ groupId: ids.group! })],

  [
    'GET torneios do grupo',
    r.groupTournaments.GET as Handler,
    'GET',
    () => ({ groupId: ids.group! }),
  ],
  [
    'POST torneio no encontro',
    r.eventTournaments.POST as Handler,
    'POST',
    () => ({ eventId: ids.event! }),
    { name: 'Intruso', format: 'commander' },
  ],
  ['GET torneio', r.tournament.GET as Handler, 'GET', () => ({ tournamentId: ids.tournament! })],
  [
    'DELETE torneio',
    r.tournament.DELETE as Handler,
    'DELETE',
    () => ({ tournamentId: ids.tournament! }),
  ],
  [
    'POST inscrição no torneio',
    r.entrants.POST as Handler,
    'POST',
    () => ({ tournamentId: ids.tournament! }),
    () => ({ memberIds: [otto.id] }),
  ],
  [
    'DELETE inscrição no torneio',
    r.entrant.DELETE as Handler,
    'DELETE',
    () => ({ tournamentId: ids.tournament!, entrantId: ids.anaEntrant! }),
  ],
  [
    'POST começar torneio',
    r.start.POST as Handler,
    'POST',
    () => ({ tournamentId: ids.tournament! }),
  ],
  [
    'POST próxima rodada',
    r.next.POST as Handler,
    'POST',
    () => ({ tournamentId: ids.tournament! }),
  ],
  [
    'PUT resultado da mesa',
    r.tournamentTable.PUT as Handler,
    'PUT',
    () => ({ tournamentId: ids.tournament!, tableId: ids.tournamentTable! }),
    () => ({ gameWins: { [ids.anaEntrant!]: 1 }, gameDraws: 0 }),
  ],
  [
    'PUT mesa ao vivo (telão)',
    r.tournamentTableLive.PUT as Handler,
    'PUT',
    () => ({ tournamentId: ids.tournament!, tableId: ids.tournamentTable! }),
    () => ({
      seats: [
        {
          entrantId: ids.anaEntrant!,
          life: 1,
          poison: 0,
          commanderDamage: 0,
          commanders: [],
          out: null,
        },
      ],
    }),
  ],
  ['GET lojas (admin)', r.adminStores.GET as Handler, 'GET', () => ({})],
  [
    'POST loja (admin)',
    r.adminStores.POST as Handler,
    'POST',
    () => ({}),
    { name: 'Intrusa', municipalityCode: '4314902', email: 'x@x.test' },
  ],
  [
    'PATCH selo da loja (admin)',
    r.adminStore.PATCH as Handler,
    'PATCH',
    () => ({ storeId: ids.store! }),
    { verified: true },
  ],
  [
    'DELETE loja (admin)',
    r.adminStore.DELETE as Handler,
    'DELETE',
    () => ({ storeId: ids.store! }),
  ],
  [
    'PATCH perfil da loja',
    r.store.PATCH as Handler,
    'PATCH',
    () => ({ storeId: ids.store! }),
    { hours: 'x' },
  ],
  ['DELETE perfil da loja', r.store.DELETE as Handler, 'DELETE', () => ({ storeId: ids.store! })],
  ['PUT logo da loja', r.storeLogo.PUT as Handler, 'PUT', () => ({ storeId: ids.store! }), {}],
  ['GET avisos da loja', r.storeNotices.GET as Handler, 'GET', () => ({ storeId: ids.store! })],
  [
    'POST aviso para quem segue a loja',
    r.storeNotices.POST as Handler,
    'POST',
    () => ({ storeId: ids.store! }),
    { text: 'Oi' },
  ],
  ['DELETE logo da loja', r.storeLogo.DELETE as Handler, 'DELETE', () => ({ storeId: ids.store! })],
  [
    'POST convite da equipe da loja',
    r.storeInvites.POST as Handler,
    'POST',
    () => ({ storeId: ids.store! }),
    { email: 'x@x.test' },
  ],
  [
    'DELETE convite da equipe da loja',
    r.storeInvite.DELETE as Handler,
    'DELETE',
    () => ({ storeId: ids.store!, inviteId: ids.storeInvite! }),
  ],
  [
    'DELETE alguém da equipe da loja',
    r.storeMember.DELETE as Handler,
    'DELETE',
    () => ({ storeId: ids.store!, userId: bia.id }),
  ],
  [
    'POST aceitar convite de loja de outro e-mail',
    r.acceptStoreInvite.POST as Handler,
    'POST',
    () => ({ token: ids.storeInviteToken! }),
  ],
  [
    'POST evento da loja',
    r.storeEvents.POST as Handler,
    'POST',
    () => ({ storeId: ids.store! }),
    {
      title: 'Intruso',
      startsAt: new Date(Date.now() + 864e5).toISOString(),
      format: 'commander',
      kind: 'casual',
    },
  ],
  [
    'PATCH evento da loja',
    r.storeEvent.PATCH as Handler,
    'PATCH',
    () => ({ eventId: ids.storeEvent! }),
    { title: 'Intruso' },
  ],
  [
    'POST cancelar evento da loja',
    r.storeEventCancel.POST as Handler,
    'POST',
    () => ({ eventId: ids.storeEvent! }),
  ],
  [
    'POST convidado no evento da loja',
    r.storeEventGuests.POST as Handler,
    'POST',
    () => ({ eventId: ids.storeEvent! }),
    { name: 'Intruso' },
  ],
  [
    'PATCH check-in de outra pessoa',
    r.storeEntry.PATCH as Handler,
    'PATCH',
    () => ({ entryId: ids.storeEntry! }),
    { checkedIn: true },
  ],
  [
    'DELETE inscrição de outra pessoa',
    r.storeEntry.DELETE as Handler,
    'DELETE',
    () => ({ entryId: ids.storeEntry! }),
  ],
  [
    'POST começar torneio do evento da loja',
    r.storeTournament.POST as Handler,
    'POST',
    () => ({ eventId: ids.storeEvent! }),
  ],
  ['GET grupo: faixa do beta', r.beta.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  ['GET grupo: temporadas', r.seasons.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  ['GET grupo: configurações', r.settings.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  ['GET grupo: locais', r.locations.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  ['GET grupo: encontros', r.events.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  ['GET grupo: histórico', r.history.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  [
    'GET grupo: disponibilidade',
    r.availability.GET as Handler,
    'GET',
    () => ({ groupId: ids.group! }),
  ],
  ['GET grupo: janelas', r.windows.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  [
    'GET grupo: regras semanais',
    r.groupRules.GET as Handler,
    'GET',
    () => ({ groupId: ids.group! }),
  ],
  [
    'POST grupo: encontro',
    r.events.POST as Handler,
    'POST',
    () => ({ groupId: ids.group! }),
    { title: 'Intruso', startsAt: new Date(Date.now() + 864e5).toISOString() },
  ],
  [
    'POST grupo: disponibilidade',
    r.availability.POST as Handler,
    'POST',
    () => ({ groupId: ids.group! }),
    {
      startsAt: new Date(Date.now() + 864e5).toISOString(),
      endsAt: new Date(Date.now() + 2 * 864e5).toISOString(),
    },
  ],
  [
    'PUT grupo: disponibilidade por período',
    r.range.PUT as Handler,
    'PUT',
    () => ({ groupId: ids.group! }),
    { start: '2026-12-01', end: '2026-12-02', available: true },
  ],
  [
    'POST grupo: regra semanal',
    r.groupRules.POST as Handler,
    'POST',
    () => ({ groupId: ids.group! }),
    { weekdays: [1], startTime: '19:00', endTime: '22:00', timeZone: 'America/Sao_Paulo' },
  ],
  [
    'POST grupo: local',
    r.locations.POST as Handler,
    'POST',
    () => ({ groupId: ids.group! }),
    { name: 'Intruso' },
  ],
  [
    'PATCH grupo: local',
    r.location.PATCH as Handler,
    'PATCH',
    () => ({ groupId: ids.group!, locationId: ids.location! }),
    { name: 'Intruso' },
  ],
  [
    'DELETE grupo: local',
    r.location.DELETE as Handler,
    'DELETE',
    () => ({ groupId: ids.group!, locationId: ids.location! }),
  ],
  [
    'POST grupo: temporada',
    r.seasons.POST as Handler,
    'POST',
    () => ({ groupId: ids.group! }),
    { name: 'Intrusa', startsAt: '2026-01-01', endsAt: '2026-02-01' },
  ],
  [
    'PATCH grupo: configurações',
    r.settings.PATCH as Handler,
    'PATCH',
    () => ({ groupId: ids.group! }),
    { tableSize: 3 },
  ],
  ['POST grupo: trocar convite', r.invite.POST as Handler, 'POST', () => ({ groupId: ids.group! })],
  [
    'PATCH grupo: papel de membro',
    r.member.PATCH as Handler,
    'PATCH',
    () => ({ groupId: ids.group!, userId: bia.id }),
    { role: 'admin' },
  ],
  [
    'DELETE grupo: membro',
    r.member.DELETE as Handler,
    'DELETE',
    () => ({ groupId: ids.group!, userId: bia.id }),
  ],
  [
    'POST grupo: transferir posse',
    r.transfer.POST as Handler,
    'POST',
    () => ({ groupId: ids.group! }),
    () => ({ userId: otto.id }),
  ],
  [
    'PUT grupo ativo alheio',
    r.activeGroup.PUT as Handler,
    'PUT',
    () => ({}),
    () => ({ groupId: ids.group! }),
  ],
  ['GET encontro', r.event.GET as Handler, 'GET', () => ({ eventId: ids.event! })],
  [
    'PATCH encontro',
    r.event.PATCH as Handler,
    'PATCH',
    () => ({ eventId: ids.event! }),
    { title: 'Intruso' },
  ],
  ['GET encontro: .ics', r.ics.GET as Handler, 'GET', () => ({ eventId: ids.event! })],
  ['GET encontro: mesa', r.table.GET as Handler, 'GET', () => ({ eventId: ids.event! })],
  [
    'GET encontro: partidas em andamento',
    r.liveTables.GET as Handler,
    'GET',
    () => ({ eventId: ids.event! }),
  ],
  [
    'POST encontro: começar partida no modo mesa',
    r.liveTables.POST as Handler,
    'POST',
    () => ({ eventId: ids.event! }),
    () => ({
      state: {
        format: 'commander',
        players: [
          { userId: otto.id, name: 'Otto' },
          { userId: ana.id, name: 'Ana' },
        ],
      },
    }),
  ],
  ...(['GET', 'PUT', 'DELETE'] as const).map((method): Case => [
    `${method} encontro: partida em andamento`,
    r.liveTable[method] as Handler,
    method,
    () => ({ eventId: ids.event!, tableId: ids.liveTable! }),
    method === 'PUT'
      ? () => ({
          state: {
            format: 'commander',
            players: [
              { userId: otto.id, name: 'Otto' },
              { userId: ana.id, name: 'Ana' },
            ],
          },
        })
      : undefined,
  ]),
  ['GET encontro: pares', r.pairings.GET as Handler, 'GET', () => ({ eventId: ids.event! })],
  [
    'PUT encontro: presença',
    r.rsvp.PUT as Handler,
    'PUT',
    () => ({ eventId: ids.event! }),
    { rsvp: 'yes' },
  ],
  [
    'POST encontro: partida',
    r.eventGames.POST as Handler,
    'POST',
    () => ({ eventId: ids.event! }),
    () => ({
      format: 'standard',
      players: [
        { userId: otto.id, result: 'win' },
        { userId: ana.id, result: 'loss' },
      ],
    }),
  ],
  [
    'PUT partida',
    r.game.PUT as Handler,
    'PUT',
    () => ({ gameId: ids.game! }),
    () => ({
      format: 'standard',
      players: [
        { userId: ana.id, result: 'loss' },
        { userId: bia.id, result: 'win' },
      ],
    }),
  ],
  ['DELETE partida', r.game.DELETE as Handler, 'DELETE', () => ({ gameId: ids.game! })],
  ['DELETE temporada', r.season.DELETE as Handler, 'DELETE', () => ({ seasonId: ids.season! })],
  [
    'DELETE horário de outra pessoa',
    r.slot.DELETE as Handler,
    'DELETE',
    () => ({ slotId: ids.slot! }),
  ],
  [
    'DELETE regra de outra pessoa',
    r.rule.DELETE as Handler,
    'DELETE',
    () => ({ ruleId: ids.rule! }),
  ],
  [
    'PUT exceção em regra de outra pessoa',
    r.ruleExceptions.PUT as Handler,
    'PUT',
    () => ({ ruleId: ids.rule! }),
    { date: '2026-12-04', skip: true },
  ],
  [
    'PATCH coleção de outra pessoa',
    r.collectionEntry.PATCH as Handler,
    'PATCH',
    () => ({ entryId: ids.collectionEntry! }),
    { quantity: 5 },
  ],
  [
    'DELETE coleção de outra pessoa',
    r.collectionEntry.DELETE as Handler,
    'DELETE',
    () => ({ entryId: ids.collectionEntry! }),
  ],
  ['GET recordes do grupo', r.records.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  [
    'GET link da retrospectiva do grupo',
    r.monthlyLink.GET as Handler,
    'GET',
    () => ({ groupId: ids.group! }),
  ],
  [
    'GET perfil de quem não divide grupo',
    r.player.GET as Handler,
    'GET',
    () => ({ userId: ana.id }),
  ],
  ...deckCases('privateDeck'),
  ...deckCases('groupDeck'),
  [
    'POST marcar como lida a notificação de outra pessoa',
    r.notificationRead.POST as Handler,
    'POST',
    () => ({ notificationId: ids.notification! }),
  ],
  // Avisos do ArcanaKin: só admins da plataforma (ADMIN_EMAILS); para os outros, a rota não existe.
  ['GET avisos (admin)', r.announcements.GET as Handler, 'GET', () => ({})],
  ['POST imagem de aviso (admin)', r.announcementImages.POST as Handler, 'POST', () => ({}), {}],
  [
    'POST aviso (admin)',
    r.announcements.POST as Handler,
    'POST',
    () => ({}),
    { title: 'x', body: 'y', groupId: null },
  ],
  [
    'PATCH aviso (admin)',
    r.announcement.PATCH as Handler,
    'PATCH',
    () => ({ announcementId: ids.announcement! }),
    { title: 'x' },
  ],
  [
    'DELETE aviso (admin)',
    r.announcement.DELETE as Handler,
    'DELETE',
    () => ({ announcementId: ids.announcement! }),
  ],
  [
    'POST publicar aviso (admin)',
    r.publish.POST as Handler,
    'POST',
    () => ({ announcementId: ids.announcement! }),
  ], // Custos da plataforma (13.1): só admins da plataforma.
  ['GET custos (admin)', r.costs.GET as Handler, 'GET', () => ({})],
  [
    'POST custo (admin)',
    r.costs.POST as Handler,
    'POST',
    () => ({}),
    { service: 'vercel', period: 'month', month: '2026-11', currency: 'BRL', amountCents: 100 },
  ],
  ['DELETE custo (admin)', r.cost.DELETE as Handler, 'DELETE', () => ({ entryId: 'qualquer' })],
  [
    'POST copiar custos (admin)',
    r.costsCopy.POST as Handler,
    'POST',
    () => ({}),
    { month: '2026-11' },
  ],
];

/** O que só a dona (ou admin) pode fazer, visto por um membro comum do mesmo grupo (Bia). */
const memberCases: Case[] = [
  // O membro vê o deck do grupo, mas só a dona ajusta o motor do Bracket Arcana.
  [
    'motor do Bracket Arcana do deck de outra pessoa',
    r.arcana.PUT as Handler,
    'PUT',
    () => ({ deckId: ids.groupDeck! }),
    { cards: null },
  ],
  // Quem é do grupo, mas não está na partida: não retoma, não mexe no contador, não encerra.
  ...(['GET', 'PUT', 'DELETE'] as const).map((method): Case => [
    `${method} partida em andamento de outros`,
    r.liveTable[method] as Handler,
    method,
    () => ({ eventId: ids.event!, tableId: ids.liveTable! }),
    method === 'PUT'
      ? () => ({
          state: {
            format: 'commander',
            players: [
              { userId: bia.id, name: 'Bia' },
              { userId: ana.id, name: 'Ana' },
            ],
          },
        })
      : undefined,
  ]),
  // Histórico do deck: só o dono, mesmo para quem é do grupo e vê o deck.
  [
    'GET histórico do deck do grupo',
    r.deckVersions.GET as Handler,
    'GET',
    () => ({ deckId: ids.groupDeck! }),
  ],
  [
    'POST voltar versão do deck do grupo',
    r.deckRestore.POST as Handler,
    'POST',
    () => ({ deckId: ids.groupDeck!, versionId: 'qualquer' }),
  ],
  [
    'POST convite da equipe (equipe não é dona)',
    r.storeInvites.POST as Handler,
    'POST',
    () => ({ storeId: ids.store! }),
    { email: 'x@x.test' },
  ],
  [
    'DELETE convite pendente (equipe não é dona)',
    r.storeInvite.DELETE as Handler,
    'DELETE',
    () => ({ storeId: ids.store!, inviteId: ids.storeInvite! }),
  ],
  [
    'DELETE a dona da equipe (equipe não é dona)',
    r.storeMember.DELETE as Handler,
    'DELETE',
    () => ({ storeId: ids.store!, userId: ana.id }),
  ],
  [
    'DELETE perfil da loja (equipe não é dona)',
    r.store.DELETE as Handler,
    'DELETE',
    () => ({ storeId: ids.store! }),
  ],

  [
    'POST torneio no encontro (membro comum)',
    r.eventTournaments.POST as Handler,
    'POST',
    () => ({ eventId: ids.event! }),
    { name: 'Da Bia', format: 'commander' },
  ],
  [
    'DELETE torneio da Ana',
    r.tournament.DELETE as Handler,
    'DELETE',
    () => ({ tournamentId: ids.tournament! }),
  ],
  [
    'POST inscrever a Ana',
    r.entrants.POST as Handler,
    'POST',
    () => ({ tournamentId: ids.tournament! }),
    () => ({ memberIds: [ana.id] }),
  ],
  [
    'DELETE inscrição da Ana',
    r.entrant.DELETE as Handler,
    'DELETE',
    () => ({ tournamentId: ids.tournament!, entrantId: ids.anaEntrant! }),
  ],
  [
    'POST começar torneio da Ana',
    r.start.POST as Handler,
    'POST',
    () => ({ tournamentId: ids.tournament! }),
  ],
  [
    'POST próxima rodada do torneio da Ana',
    r.next.POST as Handler,
    'POST',
    () => ({ tournamentId: ids.tournament! }),
  ],
  [
    'PUT corrigir resultado já registrado',
    r.tournamentTable.PUT as Handler,
    'PUT',
    () => ({ tournamentId: ids.tournament!, tableId: ids.tournamentTable! }),
    () => ({ gameWins: {}, gameDraws: 1 }),
  ],

  [
    'POST chamar para o próximo',
    r.nudge.POST as Handler,
    'POST',
    () => ({ groupId: ids.group!, userId: bia.id }),
    () => ({ eventId: ids.event! }),
  ],
  ['GET presença do grupo', r.attendance.GET as Handler, 'GET', () => ({ groupId: ids.group! })],
  [
    'PATCH configurações',
    r.settings.PATCH as Handler,
    'PATCH',
    () => ({ groupId: ids.group! }),
    { tableSize: 3 },
  ],
  ['POST trocar convite', r.invite.POST as Handler, 'POST', () => ({ groupId: ids.group! })],
  [
    'PATCH papel da dona',
    r.member.PATCH as Handler,
    'PATCH',
    () => ({ groupId: ids.group!, userId: ana.id }),
    { role: 'member' },
  ],
  [
    'DELETE a dona',
    r.member.DELETE as Handler,
    'DELETE',
    () => ({ groupId: ids.group!, userId: ana.id }),
  ],
  [
    'POST transferir posse',
    r.transfer.POST as Handler,
    'POST',
    () => ({ groupId: ids.group! }),
    () => ({ userId: bia.id }),
  ],
  [
    'POST temporada',
    r.seasons.POST as Handler,
    'POST',
    () => ({ groupId: ids.group! }),
    { name: 'Da Bia', startsAt: '2026-01-01', endsAt: '2026-02-01' },
  ],
  ['DELETE temporada', r.season.DELETE as Handler, 'DELETE', () => ({ seasonId: ids.season! })],
  ['DELETE horário da Ana', r.slot.DELETE as Handler, 'DELETE', () => ({ slotId: ids.slot! })],
  ['DELETE regra da Ana', r.rule.DELETE as Handler, 'DELETE', () => ({ ruleId: ids.rule! })],
  [
    'PUT exceção na regra da Ana',
    r.ruleExceptions.PUT as Handler,
    'PUT',
    () => ({ ruleId: ids.rule! }),
    { date: '2026-12-04', skip: true },
  ],
  [
    'PATCH coleção da Ana',
    r.collectionEntry.PATCH as Handler,
    'PATCH',
    () => ({ entryId: ids.collectionEntry! }),
    { quantity: 5 },
  ],
  [
    'DELETE coleção da Ana',
    r.collectionEntry.DELETE as Handler,
    'DELETE',
    () => ({ entryId: ids.collectionEntry! }),
  ],
  ['GET deck privado da Ana', r.deck.GET as Handler, 'GET', () => ({ deckId: ids.privateDeck! })],
  [
    'GET export do deck privado',
    r.exportDeck.GET as Handler,
    'GET',
    () => ({ deckId: ids.privateDeck! }),
  ],
  [
    'PATCH deck do grupo',
    r.deck.PATCH as Handler,
    'PATCH',
    () => ({ deckId: ids.groupDeck! }),
    { name: 'X' },
  ],
  ['DELETE deck do grupo', r.deck.DELETE as Handler, 'DELETE', () => ({ deckId: ids.groupDeck! })],
  [
    'linha PUT no deck do grupo',
    r.lines.PUT as Handler,
    'PUT',
    () => ({ deckId: ids.groupDeck! }),
    deckLine,
  ],
  [
    'linha POST no deck do grupo',
    r.lines.POST as Handler,
    'POST',
    () => ({ deckId: ids.groupDeck! }),
    { name: 'Forest', board: 'mainboard', quantity: 1, proxies: 0 },
  ],
  [
    'edição no deck do grupo',
    r.linePrint.POST as Handler,
    'POST',
    () => ({ deckId: ids.groupDeck! }),
    {
      name: 'Forest',
      board: 'mainboard',
      fromScryfallId: 'forest',
      toScryfallId: 'forest',
      quantity: 1,
    },
  ],
  [
    'proxy no deck do grupo',
    r.deckCard.PATCH as Handler,
    'PATCH',
    () => ({ deckId: ids.groupDeck!, cardId: ids.groupDeckCard! }),
    { isProxy: true },
  ],
  ['sync do deck do grupo', r.sync.POST as Handler, 'POST', () => ({ deckId: ids.groupDeck! }), {}],
];

describe('matriz de autorização', () => {
  it.each(outsiderCases)(
    'quem não é do grupo: %s → negado, sem dados',
    async (_l, handler, method, params, body) => {
      asUser(otto);
      const res = await hit(handler, method, params(), typeof body === 'function' ? body() : body);
      expect([403, 404]).toContain(res.status);
      expect(res.text).not.toMatch(SECRET);
    },
  );

  it.each(memberCases)(
    'membro comum: %s → negado, sem dados',
    async (_l, handler, method, params, body) => {
      asUser(bia);
      const res = await hit(handler, method, params(), typeof body === 'function' ? body() : body);
      expect([403, 404]).toContain(res.status);
      expect(res.text).not.toMatch(SECRET);
    },
  );

  it('controle: a dona e o membro comum leem o que é deles', async () => {
    asUser(ana);
    expect((await hit(r.deck.GET as Handler, 'GET', { deckId: ids.privateDeck! })).status).toBe(
      200,
    );
    asUser(bia);
    expect((await hit(r.deck.GET as Handler, 'GET', { deckId: ids.groupDeck! })).status).toBe(200);
    expect((await hit(r.event.GET as Handler, 'GET', { eventId: ids.event! })).status).toBe(200);
    expect((await hit(r.members.GET as Handler, 'GET', { groupId: ids.group! })).status).toBe(200);
  });
});
