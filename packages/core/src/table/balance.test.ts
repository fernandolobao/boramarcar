import { describe, expect, it } from 'vitest';
import { bracketLabel, tableBalance, type SeatDeck } from './balance';

const seat = (
  userId: string,
  bracket: SeatDeck['bracket'],
  decks: SeatDeck['decks'] = [],
): SeatDeck => ({ userId, name: userId.toUpperCase(), bracket, decks });

describe('mesa equilibrada (17.4)', () => {
  it('avisa quando um deck está 2 brackets acima do mais baixo, e sugere outro deck da pessoa', () => {
    const r = tableBalance([
      seat('ana', 4, [
        { id: 'a1', name: 'Combo', bracket: 4 },
        { id: 'a2', name: 'Elfos', bracket: 3 },
        { id: 'a3', name: 'Precon', bracket: 2 },
      ]),
      seat('bia', 2),
      seat('caio', 3),
    ]);
    expect(r).toEqual({
      above: [{ userId: 'ana', name: 'ANA', bracket: 4 }],
      othersMax: 3,
      othersMin: 2,
      // O mais forte que ainda fica a menos de 2 do mais baixo.
      suggestions: [{ userId: 'ana', deckId: 'a2', deckName: 'Elfos', bracket: 3 }],
    });
  });

  it('mesa equilibrada (diferença de 1) ou sem dados suficientes: sem aviso', () => {
    expect(tableBalance([seat('ana', 3), seat('bia', 2), seat('caio', 3)])).toBeNull();
    expect(tableBalance([seat('ana', 4), seat('bia', null), seat('caio', null)])).toBeNull();
    expect(tableBalance([seat('ana', 4)])).toBeNull();
  });

  it('dois acima ao mesmo tempo; sem deck parecido, sem sugestão', () => {
    const r = tableBalance([
      seat('ana', 4, [{ id: 'a1', name: 'Combo', bracket: 4 }]),
      seat('bia', 4),
      seat('caio', 2),
    ]);
    expect(r!.above.map((a) => a.userId)).toEqual(['ana', 'bia']);
    expect(r!.othersMax).toBe(2);
    expect(r!.suggestions).toEqual([]);
  });

  it('rótulos dos brackets', () => {
    expect([bracketLabel(2), bracketLabel(3), bracketLabel(4)]).toEqual(['1–2', '3', '4–5']);
  });
});
