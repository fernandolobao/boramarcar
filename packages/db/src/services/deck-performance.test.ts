import { mapScryfallCard, type ImportedDeck } from '@boramarcar/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { createTestDb } from '../testing';
import { seedGroup } from '../test/helpers';
import { getDeckPerformance } from './deck-performance';
import { saveImportedDeck } from './decks';
import { createEvent, recordGame } from './events';

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const commanderDeck = (name: string, commander: string, id: string): ImportedDeck => ({
  name,
  source: 'text',
  entries: [{ name: commander, quantity: 1, board: 'commander', scryfallId: id }],
});
const card = (id: string, name: string) =>
  mapScryfallCard({ id, name, cmc: 4, type_line: 'Legendary Creature' });

describe('desempenho do deck (17.9)', () => {
  it('vitórias, turno, quem começou e comandantes dos oponentes; deck privado de outro fica de fora', async () => {
    const { owner: ana, players, group } = await seedGroup(db, 3);
    const [, bia, caio] = players;
    const mk = (ownerId: string, name: string, cmd: string, id: string, draft = false) =>
      saveImportedDeck(db, {
        ownerId,
        deck: commanderDeck(name, cmd, id),
        cards: [card(id, cmd)],
        draft,
      });
    const anaDeck = await mk(ana.id, 'Omnath', 'Omnath, Locus of Mana', 'omn');
    const biaDeck = await mk(bia!.id, 'Atraxa', 'Atraxa, Praetors’ Voice', 'atx');
    // Rascunho é privado (e não entra em partida de Commander): serve para o "não encontrado".
    const caioDeck = await mk(caio!.id, 'Segredo', 'Krenko, Mob Boss', 'krk', true);
    const event = await createEvent(db, {
      groupId: group.id,
      userId: ana.id,
      title: 'Noite',
      startsAt: new Date('2026-11-20T22:00:00Z'),
    });
    const play = (winner: string, turn: number, first: string, at: string, mulligans?: number) =>
      recordGame(db, {
        eventId: event.id,
        userId: ana.id,
        format: 'commander',
        firstPlayerId: first,
        winningTurn: turn,
        playedAt: new Date(at),
        players: [
          {
            userId: ana.id,
            result: winner === ana.id ? 'win' : 'loss',
            deckId: anaDeck.id,
            mulligans: mulligans ?? null,
          },
          { userId: bia!.id, result: winner === bia!.id ? 'win' : 'loss', deckId: biaDeck.id },
          { userId: caio!.id, result: winner === caio!.id ? 'win' : 'loss' },
        ],
      });
    await play(ana.id, 8, ana.id, '2026-11-20T22:30:00Z', 0);
    await play(bia!.id, 10, bia!.id, '2026-11-20T23:30:00Z', 2);
    await play(ana.id, 6, bia!.id, '2026-11-21T00:30:00Z');

    const p = await getDeckPerformance(db, { deckId: anaDeck.id, viewerId: ana.id });
    expect(p).toMatchObject({ games: 3, wins: 2, averageWinTurn: 7, fastestWin: 6 });
    expect(p.expectedWinRate).toBeCloseTo(1 / 3);
    expect(p.onThePlay).toMatchObject({ games: 1, wins: 1 });
    expect(p.onTheDraw).toMatchObject({ games: 2, wins: 1 });
    expect(p.best.map((m) => m.commander)).toEqual(['Atraxa, Praetors’ Voice']);
    expect(p.recent).toEqual(['win', 'loss', 'win']);
    // Mulligans (17.9): a terceira partida não teve registro e fica de fora.
    expect(p.byMulligans).toEqual([
      { mulligans: 0, games: 1, wins: 1, winRate: 1 },
      { mulligans: 2, games: 1, wins: 0, winRate: 0 },
    ]);
    expect(caioDeck).toBeTruthy();

    // Deck privado de outra pessoa: não encontrado.
    await expect(
      getDeckPerformance(db, { deckId: caioDeck.id, viewerId: ana.id }),
    ).rejects.toMatchObject({ code: 'not_found' });
  });
});
