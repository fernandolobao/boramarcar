import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { games } from '../schema';
import { createTestDb } from '../testing';
import { seedGroup } from '../test/helpers';
import { createEvent, recordGame, updateGame } from './events';

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

describe('mesa equilibrada (17.4)', () => {
  it('guarda a opinião da mesa ao registrar; editar a partida não apaga', async () => {
    const { group, players } = await seedGroup(db, 2);
    const [ana, bia] = players as [(typeof players)[0], (typeof players)[0]];
    const event = await createEvent(db, {
      groupId: group.id,
      userId: ana.id,
      title: 'Noite',
      startsAt: new Date('2026-12-10T22:00:00Z'),
    });
    const players2 = [
      { userId: ana.id, result: 'win' as const },
      { userId: bia.id, result: 'loss' as const },
    ];
    const game = await recordGame(db, {
      eventId: event.id,
      userId: ana.id,
      balance: 'dominated',
      players: players2,
    });
    const without = await recordGame(db, { eventId: event.id, userId: ana.id, players: players2 });
    const read = async (id: string) =>
      (await db.select({ balance: games.balance }).from(games).where(eq(games.id, id)))[0]!.balance;
    expect(await read(game.id)).toBe('dominated');
    expect(await read(without.id)).toBeNull();
    await updateGame(db, { gameId: game.id, userId: ana.id, players: players2, winningTurn: 7 });
    expect(await read(game.id)).toBe('dominated');
  });
});
