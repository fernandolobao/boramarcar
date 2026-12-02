/**
 * Popula um Postgres de teste com um grupo completo (membros, local, disponibilidade,
 * encontros, partidas e um deck) e gera a sessão de um usuário logado.
 * Usado pelos testes E2E autenticados (acessibilidade e fluxos).
 */
import { ACHIEVEMENT_IDS, createTable } from '@boramarcar/core';
import { createHmac } from 'node:crypto';
import { createDb, schema, syncCollectionFromDecks } from '@boramarcar/db';

export const E2E_INVITE_CODE = 'E2ETESTE';
export const E2E_SESSION_TOKEN = 'e2e-session-ana';
export const E2E_IDS = {
  group: 'e2e-group',
  upcomingEvent: 'e2e-event-upcoming',
  /** Partidas em andamento no modo mesa do encontro: a da Ana (com Bia) e a de Caio e Duda. */
  liveTableMine: 'e2e-live-ana-bia',
  liveTableOthers: 'e2e-live-caio-duda',
  pastEvent: 'e2e-event-past',
  deck: 'e2e-deck',
  /** Deck só do teste de histórico (os outros testes rodam em paralelo e mexem no e2e-deck). */
  historyDeck: 'e2e-deck-historico',
  tournament: 'e2e-tournament',
  store: 'loja-e2e',
  storeInvite: 'e2e-convite-loja',
  storeEvent: 'e2e-evento-loja',
  storeTournamentEvent: 'e2e-evento-torneio',
} as const;

const HOUR = 3600_000;
const DAY = 24 * HOUR;

/** Valor do cookie `better-auth.session_token` (token assinado com HMAC-SHA256). */
export function signedSessionCookie(token: string, secret: string) {
  const signature = createHmac('sha256', secret).update(token).digest('base64');
  return encodeURIComponent(`${token}.${signature}`);
}

export async function seedE2E(databaseUrl: string) {
  const { db, pool } = createDb(databaseUrl, { max: 1 });
  const s = schema;
  try {
    await pool.query('truncate table "user", groups, cards restart identity cascade');

    const users = [
      { id: 'e2e-ana', name: 'Ana Teste', email: 'ana@e2e.test' },
      { id: 'e2e-bia', name: 'Bia', email: 'bia@e2e.test' },
      { id: 'e2e-caio', name: 'Caio', email: 'caio@e2e.test' },
      { id: 'e2e-duda', name: 'Duda', email: 'duda@e2e.test' },
    ];
    await db.insert(s.user).values(
      users.map((u) => ({
        ...u,
        emailVerified: true,
        timeZone: 'America/Sao_Paulo',
        // Contas "antigas": o guia do primeiro acesso não abre sozinho nos testes.
        createdAt: new Date('2026-01-01T12:00:00Z'),
      })),
    );
    await db.insert(s.session).values({
      id: 'e2e-session',
      token: E2E_SESSION_TOKEN,
      userId: 'e2e-ana',
      expiresAt: new Date(Date.now() + 7 * DAY),
    });

    await db.insert(s.groups).values({
      id: E2E_IDS.group,
      name: 'Mesa de Quinta',
      inviteCode: E2E_INVITE_CODE,
      createdBy: 'e2e-ana',
    });
    await db.insert(s.groupMembers).values(
      users.map((u, i) => ({
        groupId: E2E_IDS.group,
        userId: u.id,
        role: i === 0 ? ('owner' as const) : ('member' as const),
      })),
    );
    await db.insert(s.locations).values({
      id: 'e2e-loc',
      groupId: E2E_IDS.group,
      name: 'Casa da Ana',
      address: 'Rua das Flores, 123',
      details: 'Apto 42',
      lat: -30.0346,
      lng: -51.2177,
      hostUserId: 'e2e-ana',
      createdBy: 'e2e-ana',
    });

    // Disponibilidade na próxima semana: os 4 coincidem das 19h às 23h (UTC-3)
    const base = new Date(Date.now() + 7 * DAY);
    base.setUTCHours(22, 0, 0, 0);
    await db.insert(s.availabilitySlots).values(
      users.map((u, i) => ({
        id: `e2e-slot-${i}`,
        groupId: E2E_IDS.group,
        userId: u.id,
        startsAt: new Date(base.getTime() - i * HOUR),
        endsAt: new Date(base.getTime() + 4 * HOUR),
        note: i === 0 ? 'Levo pizza' : null,
      })),
    );
    await db
      .insert(s.availabilitySlotLocations)
      .values({ slotId: 'e2e-slot-0', locationId: 'e2e-loc' });

    // Regras semanais: Bia às quintas (19h–23h) e Ana aos sábados (14h–18h)
    await db.insert(s.availabilityRules).values([
      {
        id: 'e2e-rule-bia',
        groupId: E2E_IDS.group,
        userId: 'e2e-bia',
        weekday: 4,
        startTime: '19:00',
        endTime: '23:00',
        timeZone: 'America/Sao_Paulo',
      },
      {
        id: 'e2e-rule-ana',
        groupId: E2E_IDS.group,
        userId: 'e2e-ana',
        weekday: 6,
        startTime: '14:00',
        endTime: '18:00',
        timeZone: 'America/Sao_Paulo',
        note: 'Depois do almoço',
      },
    ]);

    await db.insert(s.events).values([
      {
        id: E2E_IDS.upcomingEvent,
        groupId: E2E_IDS.group,
        title: 'Commander de sábado',
        startsAt: base,
        endsAt: new Date(base.getTime() + 4 * HOUR),
        locationId: 'e2e-loc',
        createdBy: 'e2e-ana',
      },
      {
        id: E2E_IDS.pastEvent,
        groupId: E2E_IDS.group,
        title: 'Commander da semana passada',
        startsAt: new Date(Date.now() - 7 * DAY),
        status: 'finished',
        createdBy: 'e2e-bia',
      },
    ]);
    await db.insert(s.eventParticipants).values(
      users.flatMap((u, i) => [
        {
          eventId: E2E_IDS.upcomingEvent,
          userId: u.id,
          rsvp: i === 3 ? ('maybe' as const) : ('yes' as const),
        },
        { eventId: E2E_IDS.pastEvent, userId: u.id, rsvp: 'yes' as const },
      ]),
    );

    // Partidas em andamento no modo mesa (destaque no topo do encontro; só quem joga retoma).
    const liveState = (players: { userId: string; name: string }[]) => {
      const { undo: _undo, ...state } = createTable({
        format: 'commander',
        startingLife: 40,
        players: players.map((p) => ({ ...p, deckId: null, commanders: [] })),
      });
      return state;
    };
    await db.insert(s.liveTables).values([
      {
        id: E2E_IDS.liveTableMine,
        eventId: E2E_IDS.upcomingEvent,
        startedBy: 'e2e-ana',
        playerIds: ['e2e-ana', 'e2e-bia'],
        format: 'commander',
        state: liveState([
          { userId: 'e2e-ana', name: 'Ana Teste' },
          { userId: 'e2e-bia', name: 'Bia' },
        ]),
      },
      {
        id: E2E_IDS.liveTableOthers,
        eventId: E2E_IDS.upcomingEvent,
        startedBy: 'e2e-caio',
        playerIds: ['e2e-caio', 'e2e-duda'],
        format: 'commander',
        state: liveState([
          { userId: 'e2e-caio', name: 'Caio' },
          { userId: 'e2e-duda', name: 'Duda' },
        ]),
      },
    ]);

    // Deck com cache de cartas
    await db.insert(s.cards).values([
      {
        scryfallId: 'e2e-omnath',
        name: 'Omnath, Locus of Mana',
        manaCost: '{2}{G}',
        cmc: 3,
        typeLine: 'Legendary Creature — Elemental',
        colorIdentity: ['G'],
        colors: ['G'],
        imageUri: 'https://cards.scryfall.io/normal/front/e/2/e2e-omnath.jpg',
      },
      {
        scryfallId: 'e2e-sol',
        name: 'Sol Ring',
        manaCost: '{1}',
        cmc: 1,
        typeLine: 'Artifact',
        oracleText: '{T}: Add {C}{C}.',
      },
      {
        scryfallId: 'e2e-cultivate',
        name: 'Cultivate',
        manaCost: '{2}{G}',
        cmc: 3,
        typeLine: 'Sorcery',
        setCode: 'm21',
        setName: 'Core Set 2021',
        collectorNumber: '178',
        artist: 'Anthony Palumbo',
        releasedAt: '2020-07-03',
        rarity: 'common',
        priceUsd: '0.30',
        oracleText:
          'Search your library for up to two basic land cards, put one onto the battlefield tapped and the other into your hand.',
        colorIdentity: ['G'],
        colors: ['G'],
      },
      {
        scryfallId: 'e2e-forest',
        name: 'Forest',
        cmc: 0,
        typeLine: 'Basic Land — Forest',
        colorIdentity: ['G'],
      },
    ]);
    await db
      .insert(s.decks)
      .values({ id: E2E_IDS.deck, ownerId: 'e2e-ana', name: 'Omnath Ramp', source: 'text' });
    await db
      .insert(s.decks)
      .values({ id: E2E_IDS.historyDeck, ownerId: 'e2e-ana', name: 'Histórico', source: 'text' });
    await db.insert(s.deckCards).values([
      { deckId: E2E_IDS.historyDeck, cardName: 'Forest', scryfallId: 'e2e-forest', quantity: 20 },
      { deckId: E2E_IDS.historyDeck, cardName: 'Sol Ring', scryfallId: 'e2e-sol' },
    ]);
    await db.insert(s.deckCards).values([
      {
        deckId: E2E_IDS.deck,
        cardName: 'Omnath, Locus of Mana',
        scryfallId: 'e2e-omnath',
        board: 'commander',
      },
      { deckId: E2E_IDS.deck, cardName: 'Sol Ring', scryfallId: 'e2e-sol', isProxy: true },
      { deckId: E2E_IDS.deck, cardName: 'Cultivate', scryfallId: 'e2e-cultivate' },
      { deckId: E2E_IDS.deck, cardName: 'Forest', scryfallId: 'e2e-forest', quantity: 36 },
      { deckId: E2E_IDS.deck, cardName: 'Carta Inventada', quantity: 1, board: 'maybeboard' },
    ]);
    // Coleção da Ana a partir do deck (sem o Sol Ring, que é proxy, nem o maybeboard).
    await syncCollectionFromDecks(db, 'e2e-ana');

    // Partidas do encontro passado: uma vitória e um empate
    await db.insert(s.games).values([
      {
        id: 'e2e-game-1',
        eventId: E2E_IDS.pastEvent,
        groupId: E2E_IDS.group,
        number: 1,
        createdBy: 'e2e-bia',
      },
      {
        id: 'e2e-game-2',
        eventId: E2E_IDS.pastEvent,
        groupId: E2E_IDS.group,
        number: 2,
        createdBy: 'e2e-bia',
      },
      {
        id: 'e2e-game-3',
        eventId: E2E_IDS.pastEvent,
        groupId: E2E_IDS.group,
        number: 3,
        format: 'two_headed_giant',
        firstPlayerId: 'e2e-ana',
        winningTurn: 8,
        durationMinutes: 75,
        createdBy: 'e2e-ana',
      },
    ]);
    await db.insert(s.gamePlayers).values([
      ...users.map((u, i) => ({
        gameId: 'e2e-game-1',
        userId: u.id,
        result: i === 0 ? ('win' as const) : ('loss' as const),
        deckId: i === 0 ? E2E_IDS.deck : null,
        seat: i + 1,
      })),
      ...users.map((u) => ({ gameId: 'e2e-game-2', userId: u.id, result: 'draw' as const })),
      ...users.slice(0, 4).map((u, i) => ({
        gameId: 'e2e-game-3',
        userId: u.id,
        team: (i % 2) + 1,
        result: i % 2 === 0 ? ('win' as const) : ('loss' as const),
        deckId: i === 0 ? E2E_IDS.deck : null,
      })),
    ]);
    // Uma notificação da Bia para a Ana (partida no grupo) e uma da partida em que ela venceu.
    await db.insert(s.notifications).values([
      {
        userId: 'e2e-ana',
        groupId: E2E_IDS.group,
        kind: 'game',
        data: {
          kind: 'game',
          gameId: 'e2e-game-1',
          eventId: E2E_IDS.pastEvent,
          result: 'win',
          winnerIds: ['e2e-ana'],
        },
      },
    ]);
    // Torneio de Modern (melhor de 3) em andamento: rodada 1 com uma mesa sem resultado (Ana x Bia)
    // e outra registrada (Caio 2 x 1 Duda), para a página do torneio ter mesas, formulário e
    // classificação.
    await db.insert(s.tournaments).values({
      id: E2E_IDS.tournament,
      groupId: E2E_IDS.group,
      eventId: E2E_IDS.pastEvent,
      name: 'Copa de Modern',
      format: 'modern',
      tableKind: 'pair',
      entrantSize: 1,
      bestOf: 3,
      rounds: 3,
      countsInRanking: false,
      status: 'running',
      createdBy: 'e2e-ana',
    });
    await db.insert(s.tournamentEntrants).values(
      users.map((u, i) => ({
        id: `e2e-entrant-${i + 1}`,
        tournamentId: E2E_IDS.tournament,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
      })),
    );
    await db.insert(s.tournamentEntrantMembers).values(
      users.map((u, i) => ({
        entrantId: `e2e-entrant-${i + 1}`,
        tournamentId: E2E_IDS.tournament,
        userId: u.id,
      })),
    );
    await db
      .insert(s.tournamentRounds)
      .values({ id: 'e2e-round-1', tournamentId: E2E_IDS.tournament, number: 1 });
    await db.insert(s.tournamentTables).values([
      {
        id: 'e2e-table-1',
        roundId: 'e2e-round-1',
        tournamentId: E2E_IDS.tournament,
        number: 1,
        entrantIds: ['e2e-entrant-1', 'e2e-entrant-2'],
      },
      {
        id: 'e2e-table-2',
        roundId: 'e2e-round-1',
        tournamentId: E2E_IDS.tournament,
        number: 2,
        entrantIds: ['e2e-entrant-3', 'e2e-entrant-4'],
        gameWins: { 'e2e-entrant-3': 2, 'e2e-entrant-4': 1 },
        gameDraws: 0,
        reportedBy: 'e2e-ana',
        reportedAt: new Date(),
      },
    ]);
    await db.insert(s.tournamentEvents).values([
      { tournamentId: E2E_IDS.tournament, kind: 'started', data: { entrants: 4, rounds: 3 } },
      { tournamentId: E2E_IDS.tournament, kind: 'round_started', data: { round: 1 } },
      {
        tournamentId: E2E_IDS.tournament,
        kind: 'table_reported',
        data: { round: 1, table: 2, corrected: false },
      },
    ]);

    // Loja verificada com a Ana de dona e a Bia na equipe, endereço com mapa e um convite pendente.
    await db.insert(s.stores).values({
      id: 'e2e-store',
      slug: E2E_IDS.store,
      name: 'Loja E2E',
      city: 'Porto Alegre',
      municipalityCode: '4314902',
      offers: ['singles', 'play_space', 'tournaments'],
      contactEmail: 'contato@loja-e2e.test',
      about: 'Commander às sextas e Modern aos sábados.',
      address: 'Av. Ipiranga, 6681, Porto Alegre',
      lat: -30.0596,
      lng: -51.1734,
      hours: 'Ter a sáb, 14h às 22h',
      instagram: 'lojae2e',
      whatsapp: '5551999990000',
      website: 'https://loja-e2e.test/',
      formats: ['commander', 'modern'],
      verified: true,
      createdBy: 'e2e-ana',
    });
    await db.insert(s.storeMembers).values([
      { storeId: 'e2e-store', userId: 'e2e-ana', role: 'owner' },
      { storeId: 'e2e-store', userId: 'e2e-bia', role: 'staff' },
    ]);
    // Evento da loja na semana que vem: torneio de Commander com 8 vagas, a Bia inscrita.
    await db.insert(s.storeEvents).values({
      id: E2E_IDS.storeEvent,
      storeId: 'e2e-store',
      title: 'Commander de sexta na loja',
      startsAt: new Date(Date.now() + 7 * DAY),
      format: 'commander',
      kind: 'tournament',
      capacity: 8,
      code: 'E2ELJ7',
      prizes: '1º lugar: 3 boosters',
      rules: 'Bracket 3, proxies permitidos.',
      createdBy: 'e2e-ana',
    });
    await db
      .insert(s.storeEventEntries)
      .values({ storeEventId: E2E_IDS.storeEvent, userId: 'e2e-bia', status: 'registered' });
    // Evento de loja com torneio em andamento (Modern, melhor de 3): a Bia e um convidado na mesa 1.
    await db.insert(s.storeEvents).values({
      id: E2E_IDS.storeTournamentEvent,
      storeId: 'e2e-store',
      title: 'Copa de Modern da loja',
      startsAt: new Date(Date.now() + 2 * DAY),
      format: 'modern',
      kind: 'tournament',
      code: 'E2ETR8',
      createdBy: 'e2e-ana',
    });
    await db.insert(s.tournaments).values({
      id: 'e2e-store-tournament',
      storeEventId: E2E_IDS.storeTournamentEvent,
      name: 'Copa de Modern da loja',
      format: 'modern',
      tableKind: 'pair',
      entrantSize: 1,
      bestOf: 3,
      rounds: 3,
      countsInRanking: false,
      status: 'running',
      createdBy: 'e2e-ana',
    });
    await db.insert(s.tournamentEntrants).values([
      { id: 'e2e-store-entrant-1', tournamentId: 'e2e-store-tournament' },
      { id: 'e2e-store-entrant-2', tournamentId: 'e2e-store-tournament', guestName: 'Zé da Loja' },
    ]);
    await db.insert(s.tournamentEntrantMembers).values({
      entrantId: 'e2e-store-entrant-1',
      tournamentId: 'e2e-store-tournament',
      userId: 'e2e-bia',
    });
    await db
      .insert(s.tournamentRounds)
      .values({ id: 'e2e-store-round-1', tournamentId: 'e2e-store-tournament', number: 1 });
    await db.insert(s.tournamentTables).values({
      id: 'e2e-store-table-1',
      roundId: 'e2e-store-round-1',
      tournamentId: 'e2e-store-tournament',
      number: 1,
      entrantIds: ['e2e-store-entrant-1', 'e2e-store-entrant-2'],
    });

    await db.insert(s.storeInvites).values({
      storeId: 'e2e-store',
      email: 'nova@loja-e2e.test',
      role: 'staff',
      token: E2E_IDS.storeInvite,
      createdBy: 'e2e-ana',
      expiresAt: new Date(Date.now() + 14 * DAY),
    });

    // Todas as conquistas contam como vistas: a janela de conquistas novas não abre no meio de
    // outros testes (ela tem o próprio teste em `perfis.spec.ts`).
    await db
      .insert(s.onboardingSteps)
      .values(
        users.flatMap((u) => [
          { userId: u.id, step: 'achievements-baseline' },
          ...ACHIEVEMENT_IDS.map((id) => ({ userId: u.id, step: `achievement:${id}` })),
        ]),
      );
  } finally {
    await pool.end();
  }
}
