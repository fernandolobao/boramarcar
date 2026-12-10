import { describe, expect, it } from 'vitest';
import { personalYearRecap } from './personal';
import type { RecordGame } from './records';

const TZ = 'America/Sao_Paulo';
let n = 0;
const g = (
  when: string,
  players: [string, 'win' | 'loss' | 'draw', string | null][],
  extra: Partial<RecordGame> & { groupId?: string; eventId?: string } = {},
) => ({
  gameId: `g${++n}`,
  eventId: extra.eventId ?? `e-${when.slice(0, 10)}`,
  groupId: extra.groupId ?? 'g1',
  playedAt: new Date(when),
  winningTurn: extra.winningTurn ?? null,
  durationMinutes: null,
  players: players.map(([userId, result, deckId]) => ({ userId, result, deckId })),
});

const decks = {
  omnath: { commanders: 'Omnath, Locus of Mana', colorIdentity: ['G'] },
  atraxa: { commanders: 'Atraxa, Praetors’ Voice', colorIdentity: ['W', 'U', 'B', 'G'] },
};

describe('retrospectiva de cada pessoa (17.1)', () => {
  const games = [
    g(
      '2026-03-10T23:00:00Z',
      [
        ['ana', 'win', 'omnath'],
        ['bia', 'loss', null],
        ['caio', 'loss', null],
      ],
      { winningTurn: 9 },
    ),
    g(
      '2026-03-17T23:00:00Z',
      [
        ['ana', 'win', 'omnath'],
        ['bia', 'loss', null],
      ],
      { winningTurn: 7 },
    ),
    g('2026-03-24T23:00:00Z', [
      ['ana', 'loss', 'atraxa'],
      ['bia', 'win', null],
    ]),
    g(
      '2026-11-05T23:00:00Z',
      [
        ['ana', 'win', 'omnath'],
        ['caio', 'loss', null],
      ],
      { groupId: 'g2' },
    ),
    g(
      '2026-11-06T23:00:00Z',
      [
        ['ana', 'draw', 'atraxa'],
        ['caio', 'draw', null],
      ],
      { groupId: 'g2' },
    ),
  ];
  const r = personalYearRecap(games, { userId: 'ana', year: '2026', timeZone: TZ, decks });

  it('números do ano, em todos os grupos', () => {
    expect(r).toMatchObject({ games: 5, wins: 3, draws: 1, nights: 5, groups: 2 });
    expect(r.winRate).toBeCloseTo(0.6);
  });

  it('deck mais usado, cores, rival e melhor mês', () => {
    expect(r.topDeck).toEqual({
      deckId: 'omnath',
      commanders: 'Omnath, Locus of Mana',
      games: 3,
      wins: 3,
    });
    // Verde em todas as 5; branco, azul e preto nas 2 com Atraxa.
    expect(r.colors[0]).toEqual({ color: 'G', games: 5 });
    expect(r.colors.map((c) => c.color).sort()).toEqual(['B', 'G', 'U', 'W']);
    // Bia e Caio dividiram 3 mesas cada; Bia venceu uma delas.
    expect(r.rival).toEqual({ userId: 'bia', games: 3, myWins: 2, theirWins: 1 });
    expect(r.bestMonth).toEqual({ month: '2026-03', wins: 2 });
  });

  it('sequência, vitória mais rápida e mês a mês', () => {
    expect(r.longestStreak).toBe(2);
    expect(r.fastestWin).toBe(7);
    expect(r.activity.find((m) => m.month === '2026-03')!.games).toBe(3);
    expect(r.activity.find((m) => m.month === '2026-11')!.games).toBe(2);
  });

  it('sem partidas: tudo vazio', () => {
    const empty = personalYearRecap([], { userId: 'ana', year: '2026', timeZone: TZ, decks });
    expect(empty).toMatchObject({
      games: 0,
      winRate: null,
      topDeck: null,
      rival: null,
      bestMonth: null,
      longestStreak: 0,
      fastestWin: null,
    });
    expect(empty.activity).toHaveLength(12);
  });
});
