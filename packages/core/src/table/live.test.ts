import { describe, expect, it } from 'vitest';
import { tableLiveOf } from './live';
import { createTable } from './index';

describe('mesa ao vivo (telão do torneio)', () => {
  it('só números por inscrição: vida, veneno, maior dano de comandante, comandantes e quem saiu', () => {
    const state = createTable({
      format: 'commander',
      players: [
        { userId: 'u1', name: 'Ana', deckId: null, commanders: ['Omnath'] },
        { userId: 'u2', name: 'Bia', deckId: null },
        { userId: 'u3', name: 'Caio', deckId: null },
      ],
    });
    const p = state.players;
    const changed = {
      ...state,
      players: [
        {
          ...p[0]!,
          life: 31,
          counters: { ...p[0]!.counters, poison: 3 },
          commanderDamage: { u2: 7, u3: 12 },
        },
        { ...p[1]!, conceded: true, defeatedAt: 4 },
        { ...p[2]!, life: 0, defeatedAt: 6 },
      ],
    };
    expect(tableLiveOf(changed, { u1: 'e1', u2: 'e2', u3: 'e3' })).toEqual([
      {
        entrantId: 'e1',
        life: 31,
        poison: 3,
        commanderDamage: 12,
        commanders: ['Omnath'],
        out: null,
      },
      { entrantId: 'e2', life: 40, poison: 0, commanderDamage: 0, commanders: [], out: 'conceded' },
      { entrantId: 'e3', life: 0, poison: 0, commanderDamage: 0, commanders: [], out: 'defeated' },
    ]);
  });

  it('quem não é de nenhuma inscrição da mesa fica de fora', () => {
    const state = createTable({
      format: 'modern',
      players: [
        { userId: 'u1', name: 'Ana', deckId: null },
        { userId: 'x', name: 'Visita', deckId: null },
      ],
    });
    expect(tableLiveOf(state, { u1: 'e1' }).map((s) => s.entrantId)).toEqual(['e1']);
  });
});
