import { describe, expect, it } from 'vitest';
import cards from './__fixtures__/cards.json';
import { detectEngine, scoreArcana, toTen, ARCANA_AXES } from './score';
import { cardFeatures } from './features';
import type { SimCardInput } from './simulate';

const real = (name: string): SimCardInput => {
  const c = cards.find((x) => x.name === name);
  if (!c) throw new Error(`Carta fora das fixtures: ${name}`);
  return c;
};
const forest = real('Forest');
const repeat = (card: SimCardInput, n: number) => Array.from({ length: n }, () => card);
const vanillaCommander: SimCardInput = {
  name: 'Vanilla Commander',
  manaCost: '{2}{G}',
  cmc: 3,
  typeLine: 'Legendary Creature — Bear',
  oracleText: '',
  power: '3',
  toughness: '3',
  keywords: [],
};
const analyzed = (list: SimCardInput[]) => list.map((card) => ({ card, f: cardFeatures(card) }));
const combo = (cardsInCombo: string[], produces: string[]) => ({
  id: cardsInCombo.join('+'),
  cards: cardsInCombo,
  produces,
  twoCard: cardsInCombo.length === 2,
  arguablyTwoCard: false,
});

describe('Bracket Arcana: motor do deck', () => {
  const library = [...repeat(forest, 60), real('Craterhoof Behemoth'), real('Overrun')];

  it('o do dono vale no lugar do automático', () => {
    const engine = detectEngine(
      { commanders: [vanillaCommander], library, engineOverride: ['Overrun'] },
      analyzed(library),
    );
    expect(engine).toMatchObject({ source: 'owner', cards: ['Overrun'], mode: 'all' });
  });

  it('combo decisivo primeiro (o de menos peças; no empate, o que vence explicitamente)', () => {
    const engine = detectEngine(
      {
        commanders: [vanillaCommander],
        library,
        combos: [
          combo(['A', 'B', 'C'], ['Win the game']),
          combo(['D', 'E'], ['Infinite colorless mana']),
          combo(["Thassa's Oracle", 'Demonic Consultation'], ['Win the game']),
        ],
      },
      analyzed(library),
    );
    expect(engine.source).toBe('combo');
    expect(engine.cards).toEqual(["Thassa's Oracle", 'Demonic Consultation']);
    // Mana infinita também decide (como o Spellbook descreve os combos de cEDH): vira alternativa.
    expect(engine.combos.map((c) => c.cards.length)).toEqual([2, 2, 3]);
  });

  it('comandante central (compra, ramp, tutor ou peça de combo)', () => {
    const drawCommander = { ...real('Esper Sentinel'), typeLine: 'Legendary Artifact Creature' };
    const engine = detectEngine({ commanders: [drawCommander], library }, analyzed(library));
    expect(engine).toMatchObject({ source: 'commander', cards: ['Esper Sentinel'] });
  });

  it('senão, a rota de vitória: basta uma das cartas', () => {
    const engine = detectEngine({ commanders: [vanillaCommander], library }, analyzed(library));
    expect(engine).toMatchObject({ source: 'route', mode: 'any' });
    expect(engine.cards.sort()).toEqual(['Craterhoof Behemoth', 'Overrun']);
  });

  it('sem rota: o comandante; sem nada: vazio', () => {
    expect(
      detectEngine({ commanders: [vanillaCommander], library: repeat(forest, 10) }, []).source,
    ).toBe('commander');
    expect(detectEngine({ commanders: [], library: [] }, []).source).toBe('none');
  });
});

describe('Bracket Arcana: notas', () => {
  it('cortes: 1 a 10, sobe com a nota contínua', () => {
    for (const axis of ARCANA_AXES) {
      expect(toTen(axis, 0)).toBe(1);
      expect(toTen(axis, 1)).toBe(10);
      expect(toTen(axis, 0.5)).toBeGreaterThanOrEqual(toTen(axis, 0.3));
    }
  });

  it('cada eixo traz os indicadores e as cartas que contaram', () => {
    const interaction = [
      'Swords to Plowshares',
      'Path to Exile',
      'Beast Within',
      'Wrath of God',
      'Cyclonic Rift',
      'Counterspell',
      "Nature's Claim",
      'Krosan Grip',
    ].map(real);
    const library = [...repeat(forest, 37), ...interaction, ...repeat(real('Grizzly Bears'), 54)];
    const result = scoreArcana(
      { commanders: [vanillaCommander], library, colorIdentity: ['G'] },
      { games: 200 },
    );
    expect(result.axes.map((a) => a.axis)).toEqual([...ARCANA_AXES]);
    const inter = result.axes.find((a) => a.axis === 'interaction')!;
    expect(inter.indicators.find((i) => i.key === 'answers.stack')!.cards).toEqual([
      'Counterspell',
    ]);
    expect(inter.indicators.find((i) => i.key === 'covered')!.value).toBeGreaterThanOrEqual(2);
    for (const a of result.axes) {
      expect(a.score).toBeGreaterThanOrEqual(1);
      expect(a.score).toBeLessThanOrEqual(10);
    }
  });

  it('mais interação, nota de Interação maior; mesma semente, mesmo resultado', () => {
    const base = [...repeat(forest, 37), ...repeat(real('Grizzly Bears'), 62)];
    const answers = [
      'Swords to Plowshares',
      'Beast Within',
      'Wrath of God',
      'Counterspell',
      "Nature's Claim",
      'Krosan Grip',
      'Anguished Unmaking',
      'Generous Gift',
    ].map(real);
    const input = (library: SimCardInput[]) => ({ commanders: [vanillaCommander], library });
    const none = scoreArcana(input(base), { games: 100 });
    const some = scoreArcana(input([...base.slice(0, 91), ...answers]), { games: 100 });
    const of = (r: typeof none) => r.axes.find((a) => a.axis === 'interaction')!.raw;
    expect(of(some)).toBeGreaterThan(of(none) + 0.3);
    expect(scoreArcana(input(base), { games: 100 })).toEqual(none);
  });

  it('mágica com terreno atrás (Fell the Profane // Fell Mire) não conta como aceleração', () => {
    const mdfc: SimCardInput = {
      name: 'Fell the Profane // Fell Mire',
      manaCost: '{2}{B}{B}',
      cmc: 4,
      typeLine: 'Instant // Land',
      oracleText:
        "Destroy target creature or planeswalker.\nAs this land enters, you may pay 3 life. If you don't, it enters tapped.\n{T}: Add {B}.",
    };
    const plain: SimCardInput = {
      ...mdfc,
      name: 'Plain Removal',
      typeLine: 'Instant',
      oracleText: 'Destroy target creature or planeswalker.',
    };
    const ramp = (card: SimCardInput) =>
      scoreArcana(
        {
          commanders: [vanillaCommander],
          library: [...repeat(forest, 40), ...repeat(card, 59)],
          colorIdentity: ['B'],
        },
        { games: 20 },
      )
        .axes.find((a) => a.axis === 'speed')!
        .indicators.find((i) => i.key === 'ramp')!.value;
    expect(ramp(mdfc)).toBe(ramp(plain));
  });
});

describe('Bracket Arcana no duelo', () => {
  it('o mesmo deck é mais rápido no duelo, mas a escala de turnos do duelo é mais curta', () => {
    const bear = {
      name: 'Bear',
      manaCost: '{1}{G}',
      cmc: 2,
      typeLine: 'Creature — Bear',
      oracleText: '',
      power: '3',
      toughness: '3',
      keywords: [],
    };
    const forest = {
      name: 'Forest',
      cmc: 0,
      typeLine: 'Basic Land — Forest',
      oracleText: '({T}: Add {G}.)',
      producedMana: ['G'],
    };
    const commander = { ...bear, name: 'Bear Commander', typeLine: 'Legendary Creature — Bear' };
    const input = {
      commanders: [commander],
      library: [...Array(30).fill(bear), ...Array(69).fill(forest)],
      colorIdentity: ['G'],
    };
    // Só a escala de turnos: sem bloqueio (ursos sem evasão não vencem a mesa de 4 bloqueando).
    const four = scoreArcana(input, { games: 300, blockers: false });
    const duel = scoreArcana(input, { games: 300, table: 'duel', blockers: false });
    expect(duel.simulation.goldTurn!).toBeLessThan(four.simulation.goldTurn!);
    const gold = (r: typeof four) =>
      r.axes.find((a) => a.axis === 'speed')!.indicators.find((i) => i.key === 'goldTurn')!.score;
    // Duelo: (8 − turno) / 4; mesa de 4: (12 − turno) / 9.
    expect(gold(duel)).toBeCloseTo(
      Math.max(0, Math.min(1, (8 - duel.simulation.goldTurn!) / 4)),
      2,
    );
    expect(gold(four)).toBeCloseTo(
      Math.max(0, Math.min(1, (12 - four.simulation.goldTurn!) / 9)),
      2,
    );
  });
});

describe('Resiliência e Proteção com a remoção do motor', () => {
  it('por padrão, a Resiliência mede as vitórias que resistem à remoção; sem ela, não', () => {
    const bear = {
      name: 'Bear',
      manaCost: '{1}{G}',
      cmc: 2,
      typeLine: 'Creature — Bear',
      oracleText: '',
      power: '3',
      toughness: '3',
      keywords: ['Trample'],
    };
    const forest = {
      name: 'Forest',
      cmc: 0,
      typeLine: 'Basic Land — Forest',
      oracleText: '({T}: Add {G}.)',
      producedMana: ['G'],
    };
    const input = {
      commanders: [{ ...bear, name: 'Bear Commander', typeLine: 'Legendary Creature — Bear' }],
      library: [...Array(30).fill(bear), ...Array(69).fill(forest)],
      colorIdentity: ['G'],
    };
    const keys = (r: ReturnType<typeof scoreArcana>) =>
      r.axes.find((a) => a.axis === 'resilience')!.indicators.map((i) => i.key);
    expect(keys(scoreArcana(input, { games: 200 }))).toContain('survivesRemoval');
    expect(keys(scoreArcana(input, { games: 200, removal: false }))).not.toContain(
      'survivesRemoval',
    );
  });
});
describe('Interação: contramágica vale meia resposta', () => {
  it('dez Counterspells sobem a Interação, mas não cobrem um tipo sozinhas', () => {
    const forest = {
      name: 'Island',
      cmc: 0,
      typeLine: 'Basic Land — Island',
      oracleText: '({T}: Add {U}.)',
      producedMana: ['U'],
    };
    const commander = {
      name: 'Bear',
      manaCost: '{1}{U}',
      cmc: 2,
      typeLine: 'Legendary Creature — Bear',
      oracleText: '',
      power: '2',
      toughness: '2',
      keywords: [],
    };
    const spell = (oracleText: string) => ({
      name: oracleText,
      manaCost: '{U}{U}',
      cmc: 2,
      typeLine: 'Instant',
      oracleText,
    });
    const deck = (s: ReturnType<typeof spell>) => ({
      commanders: [commander],
      library: [...Array(10).fill(s), ...Array(89).fill(forest)],
      colorIdentity: ['U'],
    });
    const inter = (r: ReturnType<typeof scoreArcana>) =>
      r.axes.find((a) => a.axis === 'interaction')!;
    const counter = scoreArcana(deck(spell('Counter target spell.')), { games: 100 });
    const plain = scoreArcana(deck(spell('Draw a card.')), { games: 100 });
    expect(inter(counter).raw).toBeGreaterThan(inter(plain).raw);
    expect(inter(counter).indicators.find((i) => i.key === 'covered')!.value).toBe(1);
  });
});
