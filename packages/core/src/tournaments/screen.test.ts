import { describe, expect, it } from 'vitest';
import { screenOrder, tableWinners } from './screen';

const t = (n: number, reported: boolean, gameWins: Record<string, number> = {}, gameDraws = 0) => ({
  id: `t${n}`,
  number: n,
  entrants: ['a', 'b', 'c', 'd'],
  gameWins,
  gameDraws,
  reported,
});

describe('telão do torneio', () => {
  it('quem venceu a mesa: no pod, quem ganhou o jogo; no par, quem fez mais jogos', () => {
    expect(tableWinners(t(1, true, { c: 1 }), 'pod')).toEqual(['c']);
    expect(tableWinners(t(1, true, {}, 1), 'pod')).toEqual([]);
    expect(tableWinners(t(1, true, { a: 2, b: 1 }), 'pair')).toEqual(['a']);
    expect(tableWinners(t(1, true, { a: 1, b: 1 }, 1), 'pair')).toEqual([]);
    // Sem resultado ainda: ninguém venceu.
    expect(tableWinners(t(1, false, { a: 1 }), 'pod')).toEqual([]);
  });

  it('ordem do destaque: primeiro as mesas em jogo (por número), depois as que já terminaram', () => {
    const order = screenOrder([t(1, true), t(2, false), t(3, false), t(4, true)]);
    expect(order.map((x) => x.number)).toEqual([2, 3, 1, 4]);
  });
});
