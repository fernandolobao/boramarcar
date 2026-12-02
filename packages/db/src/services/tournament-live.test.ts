import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { createTestDb } from '../testing';
import { seedGroup } from '../test/helpers';
import { createEvent } from './events';
import {
  addEntrant,
  createTournament,
  getTableLive,
  getTournament,
  reportTable,
  saveTableLive,
  startTournament,
} from './tournaments';

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const seat = (entrantId: string, life = 40) => ({
  entrantId,
  life,
  poison: 0,
  commanderDamage: 0,
  commanders: ['Omnath, Locus of Mana'],
  out: null,
});

describe('mesa ao vivo (telão do torneio)', () => {
  it('quem está na mesa (ou organiza) manda os números; quem não está, não; o telão lê por mesa', async () => {
    const { players, owner, group } = await seedGroup(db, 6);
    const event = await createEvent(db, {
      groupId: group.id,
      userId: owner.id,
      title: 'Noite do torneio',
      startsAt: new Date('2026-11-20T22:00:00Z'),
    });
    const tournament = await createTournament(db, {
      eventId: event.id,
      userId: owner.id,
      name: 'Copa',
      format: 'commander',
    });
    // Quatro inscrições (um pod); a quinta pessoa do grupo não joga.
    const playing = players.filter((p) => p.id !== owner.id).slice(0, 4);
    for (const p of playing)
      await addEntrant(db, { tournamentId: tournament.id, userId: owner.id, memberIds: [p.id] });
    await startTournament(db, { tournamentId: tournament.id, userId: owner.id });
    const view = await getTournament(db, { tournamentId: tournament.id, userId: owner.id });
    const table = view.rounds[0]!.tables[0]!;
    const atTable = view.entrants.find((e) => e.id === table.entrants[0])!.memberIds[0]!;
    const outsider = players.find((p) => !playing.includes(p) && p.id !== owner.id);

    const seats = table.entrants.map((e, i) => seat(e, 40 - i));
    await saveTableLive(db, {
      tournamentId: tournament.id,
      tableId: table.id,
      userId: atTable,
      seats,
    });
    let live = await getTableLive(db, tournament.id);
    expect(live.get(table.id)).toEqual(seats);

    // Quem organiza também manda (ex.: o aparelho da loja na mesa).
    await saveTableLive(db, {
      tournamentId: tournament.id,
      tableId: table.id,
      userId: owner.id,
      seats: [seat(table.entrants[0]!, 12)],
    });
    live = await getTableLive(db, tournament.id);
    expect(live.get(table.id)).toEqual([seat(table.entrants[0]!, 12)]);

    expect(outsider).toBeDefined();
    {
      await expect(
        saveTableLive(db, {
          tournamentId: tournament.id,
          tableId: table.id,
          userId: outsider!.id,
          seats,
        }),
      ).rejects.toMatchObject({ code: 'forbidden' });
    }
    // Lugar de quem não é desta mesa: recusado.
    await expect(
      saveTableLive(db, {
        tournamentId: tournament.id,
        tableId: table.id,
        userId: atTable,
        seats: [seat('outra-inscricao')],
      }),
    ).rejects.toMatchObject({ code: 'invalid_input' });
    // Mesa de outro torneio na URL: não encontrada.
    await expect(
      saveTableLive(db, { tournamentId: 'outro', tableId: table.id, userId: atTable, seats }),
    ).rejects.toMatchObject({ code: 'not_found' });

    // Com resultado registrado, números atrasados do aparelho são ignorados (sem erro).
    await reportTable(db, {
      tableId: table.id,
      userId: atTable,
      gameWins: { [table.entrants[0]!]: 1 },
      gameDraws: 0,
    });
    const after = await saveTableLive(db, {
      tournamentId: tournament.id,
      tableId: table.id,
      userId: atTable,
      seats,
    });
    expect(after).toEqual({ saved: false });
  });
});
