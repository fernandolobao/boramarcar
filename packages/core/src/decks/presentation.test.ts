import { describe, expect, it } from 'vitest';
import { cardTypeGroup, deckPrice, groupEntriesByType, sortDeckLines } from './presentation';

describe('cardTypeGroup', () => {
  it.each([
    ['Legendary Creature — Elemental', 'creature'],
    ['Artifact Creature — Golem', 'creature'],
    ['Legendary Planeswalker — Jace', 'planeswalker'],
    ['Battle — Siege', 'battle'],
    ['Instant', 'instant'],
    ['Tribal Sorcery — Elf', 'sorcery'],
    ['Artifact — Equipment', 'artifact'],
    ['Enchantment — Aura', 'enchantment'],
    ['Artifact Land', 'land'],
    ['Basic Land — Forest', 'land'],
    ['Sorcery // Land', 'sorcery'],
    ['', 'other'],
    [null, 'other'],
  ])('%s → %s', (typeLine, group) => {
    expect(cardTypeGroup(typeLine)).toBe(group);
  });
});

describe('groupEntriesByType', () => {
  it('agrupa em ordem fixa, soma quantidades e ordena por custo e nome', () => {
    const entry = (name: string, typeLine: string | null, cmc = 0, quantity = 1) => ({
      name,
      quantity,
      isProxy: false,
      card: typeLine === null ? null : { typeLine, cmc },
    });
    const groups = groupEntriesByType([
      entry('Forest', 'Basic Land — Forest', 0, 30),
      entry('Cultivate', 'Sorcery', 3),
      entry('Elvish Mystic', 'Creature — Elf', 1),
      entry('Avenger', 'Creature — Elf', 1),
      entry('Desconhecida', null),
    ]);
    expect(groups.map((g) => [g.group, g.count, g.entries.map((e) => e.name)])).toEqual([
      ['creature', 2, ['Avenger', 'Elvish Mystic']],
      ['sorcery', 1, ['Cultivate']],
      ['land', 30, ['Forest']],
      ['other', 1, ['Desconhecida']],
    ]);
  });
});

describe('deckPrice', () => {
  it('soma preços, separa proxies e conta cartas sem preço', () => {
    expect(
      deckPrice([
        { quantity: 1, isProxy: false, card: { typeLine: '', cmc: 0, priceUsd: '1.50' } },
        { quantity: 2, isProxy: true, card: { typeLine: '', cmc: 0, priceUsd: '10' } },
        { quantity: 3, isProxy: false, card: { typeLine: '', cmc: 0, priceUsd: null } },
        { quantity: 1, isProxy: false, card: null },
      ]),
    ).toEqual({ owned: 1.5, proxies: 20, total: 21.5, missing: 4 });
  });

  it('linha foil usa o preço foil (ou o comum, se não houver)', () => {
    expect(
      deckPrice([
        {
          quantity: 2,
          isProxy: false,
          isFoil: true,
          card: { typeLine: '', cmc: 0, priceUsd: '1', priceUsdFoil: '5' },
        },
        {
          quantity: 1,
          isProxy: false,
          isFoil: true,
          card: { typeLine: '', cmc: 0, priceUsd: '3', priceUsdFoil: null },
        },
        {
          quantity: 1,
          isProxy: false,
          isFoil: false,
          card: { typeLine: '', cmc: 0, priceUsd: '2', priceUsdFoil: '9' },
        },
      ]),
    ).toEqual({ owned: 15, proxies: 0, total: 15, missing: 0 });
  });
});

describe('ordem das cartas', () => {
  const line = (name: string, collectorNumber: string | null, cmc: number) => ({
    name,
    card: { collectorNumber, cmc },
  });
  const lines = [
    line('Bravo', '30', 1),
    line('Alfa', '200', 7),
    line('Charlie', '5a', 3),
    line('Delta', null, 0),
  ];
  it('número de coleção (padrão; sem número no fim), nome e valor de mana', () => {
    expect(sortDeckLines(lines, 'number').map((l) => l.name)).toEqual([
      'Charlie',
      'Bravo',
      'Alfa',
      'Delta',
    ]);
    expect(sortDeckLines(lines, 'name').map((l) => l.name)).toEqual([
      'Alfa',
      'Bravo',
      'Charlie',
      'Delta',
    ]);
    expect(sortDeckLines(lines, 'mana').map((l) => l.name)).toEqual([
      'Delta',
      'Bravo',
      'Charlie',
      'Alfa',
    ]);
  });
});
