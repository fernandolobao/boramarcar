import { describe, expect, it } from 'vitest';
import { deckPerformance, type DeckGame } from './deck-performance';

let n = 0;
const game = (over: Partial<DeckGame>): DeckGame => ({
  gameId: `g${++n}`,
  playedAt: new Date(Date.UTC(2026, 0, n)),
  result: 'loss',
  players: 4,
  winningTurn: null,
  onThePlay: null,
  opponents: [],
  ...over,
});

describe('desempenho do deck (17.9)', () => {
  it('vitórias, empates e a chance esperada pelo tamanho das mesas', () => {
    const p = deckPerformance([
      game({ result: 'win', players: 4 }),
      game({ result: 'loss', players: 4 }),
      game({ result: 'draw', players: 2 }),
      game({ result: 'loss', players: 2 }),
    ]);
    expect(p).toMatchObject({ games: 4, wins: 1, draws: 1, winRate: 0.25 });
    expect(p.expectedWinRate).toBeCloseTo((0.25 + 0.25 + 0.5 + 0.5) / 4);
  });

  it('turno médio e mais rápido só das vitórias com turno registrado', () => {
    const p = deckPerformance([
      game({ result: 'win', winningTurn: 7 }),
      game({ result: 'win', winningTurn: 10 }),
      game({ result: 'win' }),
      game({ result: 'loss', winningTurn: 5 }),
    ]);
    expect(p.averageWinTurn).toBe(8.5);
    expect(p.fastestWin).toBe(7);
  });

  it('começando ou não (sem registro de quem começou, a partida não entra em nenhum)', () => {
    const p = deckPerformance([
      game({ result: 'win', onThePlay: true }),
      game({ result: 'loss', onThePlay: true }),
      game({ result: 'loss', onThePlay: false }),
      game({ result: 'win' }),
    ]);
    expect(p.onThePlay).toEqual({ games: 2, wins: 1, winRate: 0.5 });
    expect(p.onTheDraw).toEqual({ games: 1, wins: 0, winRate: 0 });
  });

  it('melhores e piores comandantes em relação ao esperado, com mínimo de 2 partidas', () => {
    const p = deckPerformance([
      game({ result: 'win', opponents: ['Atraxa', 'Krenko'] }),
      game({ result: 'win', opponents: ['Atraxa'] }),
      game({ result: 'loss', opponents: ['Krenko', 'Omnath'] }),
      game({ result: 'loss', opponents: ['Krenko'] }),
      game({ result: 'loss', opponents: ['Omnath'] }),
      game({ result: 'loss', opponents: ['Thrasios & Tymna'] }),
    ]);
    // Mesas de 4: esperado 25%. Atraxa 2/2 e Krenko 1/3 acima; Omnath 0/2 abaixo; Thrasios
    // (1 partida) fica de fora.
    expect(p.best.map((m) => [m.commander, m.games, m.wins])).toEqual([
      ['Atraxa', 2, 2],
      ['Krenko', 3, 1],
    ]);
    expect(p.worst.map((m) => [m.commander, m.games, m.wins])).toEqual([['Omnath', 2, 0]]);
    expect(deckPerformance([])).toMatchObject({
      games: 0,
      winRate: 0,
      averageWinTurn: null,
      best: [],
      worst: [],
    });
  });

  it('últimos resultados do mais recente ao mais antigo', () => {
    const p = deckPerformance([
      game({ result: 'loss', playedAt: new Date('2026-02-01') }),
      game({ result: 'win', playedAt: new Date('2026-03-01') }),
    ]);
    expect(p.recent).toEqual(['win', 'loss']);
  });

  it('vitórias por mulligan (0, 1, 2+), só com mulligans registrados', () => {
    const p = deckPerformance([
      game({ result: 'win', mulligans: 0 }),
      game({ result: 'loss', mulligans: 0 }),
      game({ result: 'win', mulligans: 2 }),
      game({ result: 'loss', mulligans: 3 }),
      game({ result: 'win' }),
    ]);
    expect(p.byMulligans).toEqual([
      { mulligans: 0, games: 2, wins: 1, winRate: 0.5 },
      { mulligans: 2, games: 2, wins: 1, winRate: 0.5 },
    ]);
  });
});
