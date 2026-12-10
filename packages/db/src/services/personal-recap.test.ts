import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { createTestDb } from '../testing';
import { seedGroup } from '../test/helpers';
import { createDeck } from './decks';
import { createEvent, recordGame } from './events';
import { getPersonalYearRecap } from './personal-recap';

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

describe('retrospectiva de cada pessoa (17.1)', () => {
  it('o ano da pessoa em todos os grupos, só com primeiros nomes', async () => {
    const one = await seedGroup(db, 2);
    const [ana, bia] = one.players as [(typeof one.players)[0], (typeof one.players)[0]];
    const two = await seedGroup(db, 1);
    // Ana também está no segundo grupo (jogando contra a dona dele).
    const { joinGroup } = await import('./groups');
    await joinGroup(db, { inviteCode: two.group.inviteCode, userId: ana.id });

    const play = async (groupId: string, by: string, when: string, a: string, b: string) => {
      const event = await createEvent(db, {
        groupId,
        userId: by,
        title: 'Noite',
        startsAt: new Date(when),
      });
      await recordGame(db, {
        eventId: event.id,
        userId: by,
        playedAt: new Date(when),
        players: [
          { userId: a, result: 'win' },
          { userId: b, result: 'loss' },
        ],
      });
    };
    await play(one.group.id, ana.id, '2026-03-13T23:00:00Z', ana.id, bia.id);
    await play(one.group.id, ana.id, '2026-04-10T23:00:00Z', bia.id, ana.id);
    await play(one.group.id, ana.id, '2026-05-08T23:00:00Z', ana.id, bia.id);
    await play(two.group.id, two.owner.id, '2026-06-05T23:00:00Z', ana.id, two.owner.id);
    // Partida de 2025: fora do ano.
    await play(one.group.id, ana.id, '2025-12-12T23:00:00Z', ana.id, bia.id);
    await createDeck(db, { ownerId: ana.id, name: 'Novo', format: 'commander', draft: false });

    const now = new Date('2026-12-10T12:00:00Z');
    const view = await getPersonalYearRecap(db, { userId: ana.id, year: '2026', now });
    expect(view).toMatchObject({
      year: '2026',
      partial: true,
      decksBuilt: 1,
      recap: { games: 4, wins: 3, groups: 2, rival: { userId: bia.id, games: 3 } },
    });
    expect(Object.values(view!.names).every((n) => !n.includes(' '))).toBe(true);
    const json = JSON.stringify(view);
    expect(json).not.toContain('@');
    expect(json).not.toContain('Mesa de Quinta');

    expect(await getPersonalYearRecap(db, { userId: ana.id, year: '2027', now })).toBeNull();
    expect(await getPersonalYearRecap(db, { userId: ana.id, year: '26', now })).toBeNull();
    expect(await getPersonalYearRecap(db, { userId: 'nao-existe', year: '2026', now })).toBeNull();
  });
});
