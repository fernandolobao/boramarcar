import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { createTestDb, createTestUser } from '../testing';
import { seedGroup } from '../test/helpers';
import { createEvent, updateEvent } from './events';
import {
  endLiveTable,
  getLiveTableForResume,
  listLiveTables,
  startLiveTable,
  updateLiveTable,
} from './live-tables';

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const state = (players: { id: string; name: string }[], life = 40) => ({
  format: 'commander',
  players: players.map((p) => ({ userId: p.id, name: p.name, life })),
  startedAt: '2026-12-04T22:00:00Z',
});

describe('partidas em andamento no modo mesa', () => {
  it('várias mesas no encontro; só quem joga retoma; atualizar e encerrar', async () => {
    const { group, players, owner } = await seedGroup(db, 6);
    const [p1, p2, p3, p4, p5, p6] = players as [
      (typeof players)[0],
      (typeof players)[0],
      (typeof players)[0],
      (typeof players)[0],
      (typeof players)[0],
      (typeof players)[0],
    ];
    const event = await createEvent(db, {
      groupId: group.id,
      userId: owner.id,
      title: 'Commander',
      startsAt: new Date('2026-12-04T22:00:00Z'),
      participantIds: [],
    });
    const now = new Date();

    const a = await startLiveTable(db, {
      eventId: event.id,
      userId: p1.id,
      state: state([p1, p2, p3]),
    });
    // Mesa montada no aparelho de quem não joga (o organizador, por exemplo).
    const b = await startLiveTable(db, {
      eventId: event.id,
      userId: p6.id,
      state: state([p4, p5]),
    });

    const seenBy4 = await listLiveTables(db, { eventId: event.id, userId: p4.id, now });
    expect(seenBy4.map((t) => [t.id, t.canResume]).sort()).toEqual(
      [
        [a.id, false],
        [b.id, true],
      ].sort(),
    );
    expect(seenBy4.find((t) => t.id === a.id)!.players.map((p) => p.name)).toEqual([
      'P1',
      'P2',
      'P3',
    ]);

    // Retomar: só quem está na partida (nem quem a montou sem jogar).
    expect(
      (await getLiveTableForResume(db, { eventId: event.id, tableId: a.id, userId: p2.id })).state
        .players,
    ).toHaveLength(3);
    await expect(
      getLiveTableForResume(db, { eventId: event.id, tableId: a.id, userId: p4.id }),
    ).rejects.toMatchObject({ code: 'forbidden' });
    await expect(
      getLiveTableForResume(db, { eventId: event.id, tableId: b.id, userId: p6.id }),
    ).rejects.toMatchObject({ code: 'forbidden' });

    // Atualizar: quem joga ou quem montou; os outros não.
    await updateLiveTable(db, {
      eventId: event.id,
      tableId: b.id,
      userId: p6.id,
      state: state([p4, p5], 31),
    });
    const resumed = await getLiveTableForResume(db, {
      eventId: event.id,
      tableId: b.id,
      userId: p5.id,
    });
    expect((resumed.state.players[0] as unknown as { life: number }).life).toBe(31);
    await expect(
      updateLiveTable(db, {
        eventId: event.id,
        tableId: a.id,
        userId: p4.id,
        state: state([p1, p2]),
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });

    // Mesa de um encontro não vale com o id de outro.
    const other = await createEvent(db, {
      groupId: group.id,
      userId: owner.id,
      title: 'Outro',
      startsAt: new Date('2026-12-05T22:00:00Z'),
      participantIds: [],
    });
    await expect(
      getLiveTableForResume(db, { eventId: other.id, tableId: a.id, userId: p1.id }),
    ).rejects.toMatchObject({ code: 'not_found' });

    // Encerrar: quem não joga não encerra; quem joga, sim.
    await expect(
      endLiveTable(db, { eventId: event.id, tableId: a.id, userId: p5.id }),
    ).rejects.toMatchObject({ code: 'forbidden' });
    await endLiveTable(db, { eventId: event.id, tableId: a.id, userId: p3.id });
    expect(
      (await listLiveTables(db, { eventId: event.id, userId: p1.id, now })).map((t) => t.id),
    ).toEqual([b.id]);

    // Parada há mais de 12 horas: some da lista.
    const later = new Date(now.getTime() + 13 * 3_600_000);
    expect(await listLiveTables(db, { eventId: event.id, userId: p1.id, now: later })).toEqual([]);
  });

  it('jogador fora do grupo, quem não é do grupo e encontro cancelado', async () => {
    const { group, players, owner } = await seedGroup(db, 2);
    const outsider = await createTestUser(db, { name: 'Fora' });
    const event = await createEvent(db, {
      groupId: group.id,
      userId: owner.id,
      title: 'Commander',
      startsAt: new Date('2026-12-04T22:00:00Z'),
      participantIds: [],
    });
    await expect(
      startLiveTable(db, {
        eventId: event.id,
        userId: owner.id,
        state: state([players[0]!, outsider]),
      }),
    ).rejects.toMatchObject({ code: 'invalid_input' });
    await expect(
      startLiveTable(db, { eventId: event.id, userId: outsider.id, state: state(players) }),
    ).rejects.toMatchObject({ code: expect.stringMatching(/forbidden|not_found/) });
    await expect(
      listLiveTables(db, { eventId: event.id, userId: outsider.id }),
    ).rejects.toMatchObject({ code: expect.stringMatching(/forbidden|not_found/) });
    await updateEvent(db, { eventId: event.id, userId: owner.id, status: 'cancelled' });
    await expect(
      startLiveTable(db, { eventId: event.id, userId: owner.id, state: state(players) }),
    ).rejects.toMatchObject({ code: 'invalid_input' });
  });
});
