import { describe, expect, it } from 'vitest';
import cards from './__fixtures__/cards.json';
import { parseManaCost, simulateGoldfish, type SimCardInput } from './simulate';

const real = (name: string): SimCardInput => {
  const c = cards.find((x) => x.name === name);
  if (!c) throw new Error(`Carta fora das fixtures: ${name}`);
  return c;
};
const forest = real('Forest');
const island: SimCardInput = {
  name: 'Island',
  cmc: 0,
  typeLine: 'Basic Land — Island',
  oracleText: '({T}: Add {U}.)',
  producedMana: ['U'],
};
const creature = (
  name: string,
  manaCost: string,
  power: number,
  extra: Partial<SimCardInput> = {},
) => ({
  name,
  manaCost,
  cmc: parseManaCost(manaCost).generic + parseManaCost(manaCost).pips.length,
  typeLine: 'Creature — Bear',
  oracleText: '',
  power: String(power),
  toughness: String(power),
  keywords: [],
  ...extra,
});
const filler = (name: string, manaCost: string): SimCardInput => ({
  name,
  manaCost,
  cmc: parseManaCost(manaCost).generic + parseManaCost(manaCost).pips.length,
  typeLine: 'Enchantment',
  oracleText: 'You may look at the top card of your library any time.',
});
const repeat = (card: SimCardInput, n: number) => Array.from({ length: n }, () => card);
const OPTIONS = { games: 300, seed: 7 };

describe('parseManaCost', () => {
  it('lê genérico, cores, híbridos, X e phyrexianos', () => {
    expect(parseManaCost('{2}{G}{G}')).toEqual({ generic: 2, pips: [['G'], ['G']] });
    expect(parseManaCost('{X}{R}')).toEqual({ generic: 0, pips: [['R']] });
    expect(parseManaCost('{W/U}{2/B}{G/P}')).toEqual({ generic: 0, pips: [['W', 'U'], ['B']] });
    expect(parseManaCost('{1}{U} // {3}{B}')).toEqual({ generic: 1, pips: [['U']] });
    expect(parseManaCost(null)).toEqual({ generic: 0, pips: [] });
  });
});

describe('Bracket Arcana: simulação de partidas solo', () => {
  const bear = creature('Commander Bear', '{1}{G}', 2);

  it('comandante 2/2 e 99 florestas: motor no turno 2; sozinho, não derruba a mesa', () => {
    // Entra no 2, ataca do 3 em diante: 2 por turno. Derrubar os três oponentes pede 63 de dano de
    // comandante (21 cada): 32 ataques, além do limite de 15 turnos.
    const r = simulateGoldfish(
      { commanders: [bear], library: repeat(forest, 99), engine: ['Commander Bear'] },
      OPTIONS,
    );
    expect(r.engineTurn).toBe(2);
    expect(r.engineByTurn6).toBe(1);
    expect(r.goldTurn).toBeNull();
    expect(r.peakDamage).toBe(2);
    expect(r.winsByTurn.every((w) => w === 0)).toBe(true);
  });

  it('é determinística com a mesma semente', () => {
    const deck = {
      commanders: [bear],
      library: [...repeat(forest, 40), ...repeat(real('Grizzly Bears'), 59)],
      engine: ['Commander Bear'],
    };
    expect(simulateGoldfish(deck, OPTIONS)).toEqual(simulateGoldfish(deck, OPTIONS));
  });

  it('sem a cor: um comandante azul num deck só de florestas nunca é conjurado', () => {
    const blue = creature('Blue Commander', '{U}', 1);
    const r = simulateGoldfish(
      { commanders: [blue], library: repeat(forest, 99), engine: ['Blue Commander'] },
      OPTIONS,
    );
    expect(r.engineTurn).toBeNull();
    expect(r.goldTurn).toBeNull();
    expect(r.engineByTurn6).toBe(0);
  });

  it('terreno que gera a cor que falta tem preferência', () => {
    // Mão com florestas e ilhas: joga a ilha cedo para o comandante azul.
    const blue = creature('Blue Commander', '{U}', 1);
    const r = simulateGoldfish(
      {
        commanders: [blue],
        library: [...repeat(forest, 50), ...repeat(island, 49)],
        engine: ['Blue Commander'],
      },
      OPTIONS,
    );
    expect(r.engineTurn).toBe(1);
  });

  it('combo que vence: vence no turno em que as peças estão em jogo', () => {
    const r = simulateGoldfish(
      {
        commanders: [bear],
        library: repeat(forest, 99),
        engine: ['Commander Bear'],
        winCombo: { pieces: ['Commander Bear'] },
      },
      OPTIONS,
    );
    expect(r.goldTurn).toBe(2);
    // Precisa de mana sobrando para ativar: conjura no 2; no 3, os três terrenos ativam.
    const withMana = simulateGoldfish(
      {
        commanders: [bear],
        library: repeat(forest, 99),
        engine: ['Commander Bear'],
        winCombo: { pieces: ['Commander Bear'], mana: 3 },
      },
      OPTIONS,
    );
    expect(withMana.goldTurn).toBe(3);
  });

  it('mana extra (Sol Ring, Arcane Signet) adianta o motor', () => {
    const big = creature('Big Commander', '{5}{G}', 6);
    const base = [
      ...repeat(forest, 60),
      ...Array.from({ length: 29 }, (_, i) => filler(`Filler ${i}`, '{7}')),
    ];
    const plain = simulateGoldfish(
      {
        commanders: [big],
        library: [...base, ...Array.from({ length: 10 }, (_, i) => filler(`F2 ${i}`, '{7}'))],
        engine: ['Big Commander'],
      },
      OPTIONS,
    );
    const rocks = simulateGoldfish(
      {
        commanders: [big],
        library: [...base, ...repeat(real('Sol Ring'), 5), ...repeat(real('Arcane Signet'), 5)],
        engine: ['Big Commander'],
      },
      OPTIONS,
    );
    expect(plain.engineTurn).toBe(6);
    expect(rocks.engineTurn!).toBeLessThan(plain.engineTurn!);
  });

  it('tutores trazem a peça do motor que falta', () => {
    const tutor: SimCardInput = {
      name: 'Colorless Tutor',
      manaCost: '{2}',
      cmc: 2,
      typeLine: 'Sorcery',
      oracleText: 'Search your library for a card, put that card into your hand, then shuffle.',
      roles: ['tutor'],
    };
    const piece = filler('Engine Piece', '{2}');
    const fillers = Array.from({ length: 50 }, (_, i) => filler(`Filler ${i}`, '{9}'));
    const without = simulateGoldfish(
      {
        commanders: [bear],
        library: [
          ...repeat(forest, 38),
          piece,
          ...fillers,
          ...Array.from({ length: 10 }, (_, i) => filler(`F2 ${i}`, '{9}')),
        ],
        engine: ['Engine Piece'],
      },
      OPTIONS,
    );
    const withTutors = simulateGoldfish(
      {
        commanders: [bear],
        library: [...repeat(forest, 38), piece, ...fillers, ...repeat(tutor, 10)],
        engine: ['Engine Piece'],
      },
      OPTIONS,
    );
    expect(withTutors.engineByTurn6).toBeGreaterThan(without.engineByTurn6 + 0.2);
  });

  it('veneno: infect conta 4 vezes (30 marcadores ≈ 120 de vida)', () => {
    const infect = creature('Infect Commander', '{G}', 3, { keywords: ['Infect'] });
    const vanilla = creature('Vanilla Commander', '{G}', 3);
    const deck = (c: SimCardInput) => ({
      commanders: [c],
      library: repeat(forest, 99),
      engine: [c.name],
    });
    const poison = simulateGoldfish(deck(infect), OPTIONS);
    const plain = simulateGoldfish(deck(vanilla), OPTIONS);
    expect(poison.peakDamage).toBe(12);
    expect(plain.peakDamage).toBe(3);
    // 3 de veneno por turno a partir do 2: 30 marcadores (a mesa toda) no 10º ataque, turno 11; o
    // 3/3 comum precisaria de 63 de dano de comandante (21 ataques).
    expect(poison.goldTurn).toBe(11);
    expect(plain.goldTurn).toBeNull();
  });

  it('ímpeto ataca no turno em que entra; sem motor, o turno do motor é nulo', () => {
    const hasty = creature('Hasty Commander', '{G}', 3, { keywords: ['Haste'] });
    const r = simulateGoldfish(
      { commanders: [hasty], library: repeat(forest, 99), engine: [] },
      OPTIONS,
    );
    expect(r.engineTurn).toBeNull();
    // 3 por turno desde o turno 1: 63 de comandante (a mesa toda) só no turno 21, além do limite.
    expect(r.goldTurn).toBeNull();
    expect(r.damagePerTurn).toBe(3);
  });

  it('motor "qualquer uma": basta uma das peças em jogo', () => {
    const cheap = filler('Cheap Route', '{1}');
    const costly = filler('Costly Route', '{9}');
    const deck = (engineMode: 'all' | 'any') => ({
      commanders: [bear],
      library: [...repeat(forest, 60), ...repeat(cheap, 20), ...repeat(costly, 19)],
      engine: ['Cheap Route', 'Costly Route'],
      engineMode,
    });
    const any = simulateGoldfish(deck('any'), OPTIONS);
    const all = simulateGoldfish(deck('all'), OPTIONS);
    expect(any.engineTurn!).toBeLessThanOrEqual(3);
    expect(all.engineTurn!).toBeGreaterThanOrEqual(9);
  });

  it('marcadores +1/+1 crescem a cada turno (e dobram com quem aumenta marcadores)', () => {
    const grower = creature('Counter Commander', '{G}', 1, {
      oracleText:
        'At the beginning of your end step, put a +1/+1 counter on each creature you control.',
    });
    const plain = creature('Plain Commander', '{G}', 1);
    const scales: SimCardInput = {
      name: 'Scales',
      manaCost: '{G}',
      cmc: 1,
      typeLine: 'Enchantment',
      oracleText:
        'If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.',
    };
    const run = (c: SimCardInput, extra: SimCardInput[] = []) =>
      simulateGoldfish(
        { commanders: [c], library: [...extra, ...repeat(forest, 99 - extra.length)], engine: [] },
        OPTIONS,
      );
    expect(run(plain).peakDamage).toBe(1);
    // Cresce: o maior golpe passa de 1 e a vitória (dano de comandante) vem antes.
    expect(run(grower).peakDamage).toBeGreaterThan(5);
    expect(run(grower).goldTurn!).toBeLessThan(run(plain).goldTurn ?? 99);
    expect(run(grower, repeat(scales, 30)).goldTurn!).toBeLessThanOrEqual(run(grower).goldTurn!);
  });

  it('fichas, dreno por ganho de vida e o Anel aumentam o dano', () => {
    const plain = creature('Plain Commander', '{G}', 1);
    const run = (c: SimCardInput, extra: SimCardInput[] = []) =>
      simulateGoldfish(
        { commanders: [c], library: [...extra, ...repeat(forest, 99 - extra.length)], engine: [] },
        OPTIONS,
      );
    const base = run(plain).peakDamage;
    const tokenMaker = creature('Token Commander', '{G}', 1, {
      oracleText: 'At the beginning of your upkeep, create a 1/1 green Saproling creature token.',
    });
    expect(run(tokenMaker).peakDamage).toBeGreaterThan(base + 3);
    const warden = creature('Warden Commander', '{G}', 1, {
      oracleText: 'At the beginning of your upkeep, you gain 1 life.',
    });
    const drain: SimCardInput = {
      name: 'Drain',
      manaCost: '{G}',
      cmc: 1,
      typeLine: 'Enchantment',
      oracleText: 'Whenever you gain life, each opponent loses 1 life.',
    };
    // Sem quem drena, ganhar vida não causa dano; com, cada ganho vira 3 de perda de vida.
    expect(run(warden).peakDamage).toBe(base);
    expect(run(warden, repeat(drain, 30)).peakDamage).toBeGreaterThanOrEqual(base + 3);
    const ring = creature('Ring Commander', '{G}', 1, {
      oracleText: 'At the beginning of combat on your turn, the Ring tempts you.',
    });
    // Da 4ª tentação em diante, o ataque faz cada oponente perder 3.
    expect(run(ring).peakDamage).toBeGreaterThanOrEqual(base + 9);
  });

  it('fichas de mana, Comida, Mutagen, cópias, gatilhos de entrada e multiplicadores', () => {
    const run = (c: SimCardInput, extra: SimCardInput[] = [], lands = 99) =>
      simulateGoldfish(
        {
          commanders: [c],
          library: [...extra, ...repeat(forest, lands - extra.length)],
          engine: [c.name],
        },
        OPTIONS,
      );
    const card = (
      name: string,
      oracleText: string,
      manaCost = '{G}',
      typeLine = 'Enchantment',
    ): SimCardInput => ({
      name,
      manaCost,
      cmc: parseManaCost(manaCost).generic + parseManaCost(manaCost).pips.length,
      typeLine,
      oracleText,
    });
    // Tesouro todo turno adianta um comandante caro.
    const big = creature('Big Commander', '{6}{G}', 7);
    const fillers = Array.from({ length: 40 }, (_, i) => filler(`F ${i}`, '{9}'));
    const plain = run(big, [...fillers], 99);
    const tithe = card('Tithe', 'At the beginning of your upkeep, create a Treasure token.');
    const withTreasure = run(big, [...fillers.slice(0, 20), ...repeat(tithe, 20)], 99);
    expect(withTreasure.engineTurn!).toBeLessThan(plain.engineTurn!);
    // Comida todo turno + quem drena ao ganhar vida.
    const bear = creature('Bear Commander', '{G}', 2);
    const base = run(bear).peakDamage;
    const goose = card('Goose', 'At the beginning of your upkeep, create a Food token.');
    const bond = card('Bond', 'Whenever you gain life, each opponent loses 1 life.');
    expect(run(bear, [...repeat(goose, 15), ...repeat(bond, 15)]).peakDamage).toBeGreaterThan(
      base + 2,
    );
    // Mutagen todo turno: a criatura cresce.
    const ooze = card('Ooze', 'At the beginning of your upkeep, create a Mutagen token.');
    expect(run(bear, repeat(ooze, 30)).peakDamage).toBeGreaterThan(base + 2);
    // Cópia da maior criatura todo turno (Helm of the Host).
    const helm = card(
      'Helm',
      "At the beginning of combat on your turn, create a token that's a copy of equipped creature.",
      '{4}',
      'Artifact',
    );
    expect(run(bear, repeat(helm, 30)).peakDamage).toBeGreaterThan(base + 2);
    // Gatilho de entrada: cada criatura que entra causa 3 (1 em cada oponente).
    const maker = creature('Maker Commander', '{G}', 1, {
      oracleText:
        'At the beginning of your upkeep, create two 1/1 green Saproling creature tokens.',
    });
    const tremors = card(
      'Tremors',
      'Whenever a creature you control enters, this enchantment deals 1 damage to each opponent.',
    );
    const noTremors = run(maker).peakDamage;
    expect(run(maker, repeat(tremors, 30)).peakDamage).toBeGreaterThanOrEqual(noTremors + 6);
    // Doubling Season dobra as fichas.
    const season = card(
      'Season',
      'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.',
      '{G}',
    );
    expect(run(maker, repeat(season, 30)).peakDamage).toBeGreaterThan(noTremors + 2);
  });

  it('ataque que drena, aristocratas, mágicas, lordes, mana por criatura e terrenos que atacam', () => {
    const run = (c: SimCardInput, extra: SimCardInput[] = []) =>
      simulateGoldfish(
        {
          commanders: [c],
          library: [...extra, ...repeat(forest, 99 - extra.length)],
          engine: [c.name],
        },
        OPTIONS,
      );
    const card = (
      name: string,
      oracleText: string,
      manaCost = '{G}',
      typeLine = 'Enchantment',
      more: Partial<SimCardInput> = {},
    ): SimCardInput => ({
      name,
      manaCost,
      cmc: parseManaCost(manaCost).generic + parseManaCost(manaCost).pips.length,
      typeLine,
      oracleText,
      ...more,
    });
    const bear = creature('Bear Commander', '{G}', 2);
    const base = run(bear).peakDamage;
    // Dano a cada ataque.
    const seeker = card(
      'Seeker',
      'Whenever a creature you control attacks, each opponent loses 1 life.',
    );
    expect(run(bear, repeat(seeker, 20)).peakDamage).toBeGreaterThanOrEqual(base + 3);
    // Lorde +2/+2.
    const lord = card('Lord', 'Creatures you control get +2/+2.');
    expect(run(bear, repeat(lord, 20)).peakDamage).toBeGreaterThanOrEqual(base + 2);
    // Aristocratas: fichas sacrificadas drenam (com saída de sacrifício e quem drena).
    const maker = creature('Maker Commander', '{G}', 1, {
      oracleText:
        'At the beginning of your upkeep, create two 1/1 green Saproling creature tokens.',
    });
    const altar = card('Altar', 'Sacrifice a creature: Add {C}{C}.', '{3}', 'Artifact', {
      arcanaTags: ['sacrifice-outlet'],
    });
    const artist = card(
      'Artist',
      'Whenever a creature you control dies, each opponent loses 1 life.',
    );
    const noAristo = run(maker).peakDamage;
    expect(run(maker, [...repeat(altar, 15), ...repeat(artist, 15)]).peakDamage).toBeGreaterThan(
      noAristo,
    );
    // Dano por mágica (Guttersnipe) com feitiços na mão.
    const snipe = creature('Snipe Commander', '{G}', 1, {
      oracleText:
        'Whenever you cast an instant or sorcery spell, this creature deals 2 damage to each opponent.',
    });
    const spark = card('Spark', 'Scry 1.', '{G}', 'Sorcery');
    expect(run(snipe, repeat(spark, 40)).peakDamage).toBeGreaterThanOrEqual(6);
    // Terreno que vira criatura ataca.
    const vault = card(
      'Vault',
      '{T}: Add {C}. / {1}: This land becomes a 2/2 creature until end of turn.',
      '',
      'Land',
      { producedMana: ['C'] },
    );
    expect(run(bear, repeat(vault, 30)).peakDamage).toBeGreaterThan(base);
  });

  it('sacrifício (altar, dano, custo), voltron, landfall, terrenos a mais e motor de mágica', () => {
    const run = (c: SimCardInput, extra: SimCardInput[] = [], lands = 99) =>
      simulateGoldfish(
        {
          commanders: [c],
          library: [...extra, ...repeat(forest, lands - extra.length)],
          engine: [c.name],
        },
        OPTIONS,
      );
    const card = (
      name: string,
      oracleText: string,
      manaCost = '{G}',
      typeLine = 'Enchantment',
      more: Partial<SimCardInput> = {},
    ): SimCardInput => ({
      name,
      manaCost,
      cmc: parseManaCost(manaCost).generic + parseManaCost(manaCost).pips.length,
      typeLine,
      oracleText,
      ...more,
    });
    const maker = creature('Maker Commander', '{G}', 1, {
      oracleText:
        'At the beginning of your upkeep, create two 1/1 green Saproling creature tokens.',
    });
    // Sacrificar fichas por dano (Tymaret, de graça): compensa com fichas sem poder (0/1)…
    const tymaret = card(
      'Tymaret',
      '{1}{R}, Sacrifice another creature: This deals 2 damage to target player.',
    );
    const spawner = creature('Spawner Commander', '{G}', 1, {
      oracleText:
        'At the beginning of your upkeep, create two 0/1 colorless Eldrazi Spawn creature tokens.',
    });
    expect(run(spawner, repeat(tymaret, 20)).peakDamage).toBeGreaterThan(run(spawner).peakDamage);
    // …mas não com 1/1 que atacam todo turno (2 de dano uma vez valem menos que 1 por turno):
    // a vitória não atrasa. (O pico não serve aqui: quem vence antes tem pico menor.)
    expect(run(maker, repeat(tymaret, 20)).goldTurn!).toBeLessThanOrEqual(run(maker).goldTurn!);
    // Custo de sacrificar: sem criatura para sacrificar, Diabolic Intent não sai (o tutor não acha
    // a peça do motor).
    const piece = filler('Engine Piece', '{2}');
    const intent = card(
      'Intent',
      'As an additional cost to cast this spell, sacrifice a creature.\nSearch your library for a card, put that card into your hand, then shuffle.',
      '{1}',
      'Sorcery',
      { roles: ['tutor'] },
    );
    const lonely = creature('Lonely Commander', '{9}', 1);
    const noFodder = simulateGoldfish(
      {
        commanders: [lonely],
        library: [
          ...repeat(forest, 38),
          piece,
          ...repeat(intent, 20),
          ...Array.from({ length: 40 }, (_, i) => filler(`F ${i}`, '{9}')),
        ],
        engine: ['Engine Piece'],
      },
      OPTIONS,
    );
    const withFodder = simulateGoldfish(
      {
        commanders: [maker],
        library: [
          ...repeat(forest, 38),
          piece,
          ...repeat(intent, 20),
          ...Array.from({ length: 40 }, (_, i) => filler(`F ${i}`, '{9}')),
        ],
        engine: ['Engine Piece'],
      },
      OPTIONS,
    );
    expect(withFodder.engineByTurn6).toBeGreaterThan(noFodder.engineByTurn6);
    // Voltron: o equipamento vai para o comandante (dano de comandante mais rápido).
    const bear = creature('Bear Commander', '{G}', 2);
    const sword = card(
      'Sword',
      'Equipped creature gets +3/+3.\nEquip {2}',
      '{2}',
      'Artifact — Equipment',
    );
    // (Sozinho, o 2/2 não derruba a mesa no limite de turnos: conta como infinito.)
    expect(run(bear, repeat(sword, 20)).goldTurn!).toBeLessThan(run(bear).goldTurn ?? Infinity);
    // Landfall que causa dano a cada terreno.
    const koth = card(
      'Koth',
      'Landfall — Whenever a land you control enters, this deals 1 damage to each opponent.',
    );
    expect(run(bear, repeat(koth, 15)).peakDamage).toBeGreaterThanOrEqual(run(bear).peakDamage + 3);
    // Terrenos a mais por turno adiantam um comandante caro (mais terrenos por turno).
    const big = creature('Big Commander', '{6}{G}', 7);
    const azusa = card(
      'Azusa',
      'You may play two additional lands on each of your turns.',
      '{2}{G}',
      'Legendary Creature',
      { power: '0', toughness: '3' },
    );
    expect(run(big, repeat(azusa, 10), 99).engineTurn!).toBeLessThan(run(big).engineTurn!);
    // Motor de mágica: +1 no time a cada mágica.
    const balmor = creature('Balmor Commander', '{G}', 1, {
      oracleText:
        'Whenever you cast an instant or sorcery spell, creatures you control get +1/+0 until end of turn.',
    });
    const spark = card('Spark', 'Scry 1.', '{G}', 'Sorcery');
    expect(run(balmor, repeat(spark, 40)).peakDamage).toBeGreaterThan(run(balmor).peakDamage);
  });

  it('prowess e mágicas baratas, bônus ao atacar e golpe duplo de equipamento', () => {
    const run = (c: SimCardInput, extra: SimCardInput[] = []) =>
      simulateGoldfish(
        {
          commanders: [c],
          library: [...extra, ...repeat(forest, 99 - extra.length)],
          engine: [c.name],
        },
        OPTIONS,
      );
    const spark: SimCardInput = {
      name: 'Spark',
      manaCost: '{G}',
      cmc: 1,
      typeLine: 'Sorcery',
      oracleText: 'Scry 1.',
    };
    // Prowess: a cada mágica do turno, +1 na própria criatura.
    const monk = creature('Monk Commander', '{G}', 1, { keywords: ['Prowess'] });
    expect(run(monk, repeat(spark, 40)).peakDamage).toBeGreaterThan(run(monk).peakDamage);
    // Ao atacar, +2/+2 (Ruby).
    const ruby = creature('Ruby Commander', '{G}', 1, {
      oracleText: 'Whenever this creature attacks, it gets +2/+2 until end of turn.',
    });
    // (Um 1/1 sozinho nem vence no limite de turnos: compara o dano por turno.)
    expect(run(ruby).damagePerTurn).toBeGreaterThan(
      run(creature('Plain Commander', '{G}', 1)).damagePerTurn,
    );
    // Golpe duplo para a criatura equipada: o equipamento rende o dobro.
    const sword: SimCardInput = {
      name: 'Sword',
      manaCost: '{2}',
      cmc: 2,
      typeLine: 'Artifact — Equipment',
      oracleText: 'Equipped creature gets +3/+3.\nEquip {2}',
    };
    const halvar: SimCardInput = {
      name: 'Halvar',
      manaCost: '{2}',
      cmc: 2,
      typeLine: 'Enchantment',
      oracleText: 'Creatures you control that are enchanted or equipped have double strike.',
    };
    const bear = creature('Bear Commander', '{G}', 2);
    expect(run(bear, [...repeat(sword, 10), ...repeat(halvar, 10)]).goldTurn!).toBeLessThan(
      run(bear, [...repeat(sword, 10), ...repeat(spark, 10)]).goldTurn!,
    );
  });

  it('Kinnan dá mana a mais, mana pelo maior poder e Xenagos dobrando a maior criatura', () => {
    const big = creature('Big Commander', '{7}{G}', 8);
    const rock: SimCardInput = {
      name: 'Rock',
      manaCost: '{1}',
      cmc: 1,
      typeLine: 'Artifact',
      oracleText: '{T}: Add {C}.',
      producedMana: ['C'],
    };
    const kinnan: SimCardInput = {
      name: 'Kinnan',
      manaCost: '{G}',
      cmc: 1,
      typeLine: 'Enchantment',
      oracleText:
        'Whenever you tap a nonland permanent for mana, add one mana of any type that permanent produced.',
    };
    const filler2 = (n: number) => Array.from({ length: n }, (_, i) => filler(`F ${i}`, '{9}'));
    const run = (extra: SimCardInput[], c = big) =>
      simulateGoldfish(
        {
          commanders: [c],
          library: [...extra, ...repeat(forest, 36), ...filler2(63 - extra.length)],
          engine: [c.name],
        },
        OPTIONS,
      );
    // Pedras com Kinnan: o comandante caro sai antes.
    expect(run([...repeat(rock, 10), ...repeat(kinnan, 10)]).engineTurn!).toBeLessThan(
      run([...repeat(rock, 10), ...filler2(10)]).engineTurn!,
    );
    // Xenagos: a maior criatura bate em dobro.
    const bear = creature('Bear Commander', '{G}', 3);
    const xenagos: SimCardInput = {
      name: 'Xenagos',
      manaCost: '{G}',
      cmc: 1,
      typeLine: 'Enchantment',
      oracleText:
        "At the beginning of combat on your turn, another target creature you control gains haste and gets +X/+X until end of turn, where X is that creature's power.",
    };
    expect(run(repeat(xenagos, 20), bear).damagePerTurn).toBeGreaterThan(
      run([], bear).damagePerTurn,
    );
  });

  it('Yuriko drena o custo da carta revelada; dano de comandante pesa mais só na Força', () => {
    const yuriko = creature('Yuriko Commander', '{G}', 1, {
      typeLine: 'Legendary Creature — Human Ninja',
      oracleText:
        "Whenever a Ninja you control deals combat damage to a player, reveal the top card of your library and put that card into your hand. Each opponent loses life equal to that card's mana value.",
    });
    const plain = creature('Plain Commander', '{G}', 1);
    const big = filler('Big Spell', '{6}');
    const run = (c: SimCardInput) =>
      simulateGoldfish(
        { commanders: [c], library: [...repeat(big, 40), ...repeat(forest, 59)], engine: [c.name] },
        OPTIONS,
      );
    expect(run(yuriko).damagePerTurn).toBeGreaterThan(run(plain).damagePerTurn + 5);
    // O dano real não muda; o ponderado (comandante ≈ 1,9) é maior.
    const bear = run(creature('Bear Commander', '{G}', 3));
    expect(bear.peakWeighted).toBeGreaterThan(bear.peakDamage);
    expect(bear.peakDamage).toBe(3);
  });

  it('tomar o controle de uma criatura a cada combate soma um atacante', () => {
    const edea = creature('Edea Commander', '{G}', 1, {
      oracleText:
        'At the beginning of combat on your turn, gain control of target creature an opponent controls until end of turn. Untap that creature. It gains haste until end of turn.',
    });
    const plain = creature('Plain Commander', '{G}', 1);
    const run = (c: SimCardInput) =>
      simulateGoldfish({ commanders: [c], library: repeat(forest, 99), engine: [c.name] }, OPTIONS);
    expect(run(edea).damagePerTurn).toBeGreaterThanOrEqual(run(plain).damagePerTurn + 2);
  });

  it('poder variável: o comandante "*" cresce com os terrenos em jogo', () => {
    const lumra = creature('Lumra Commander', '{G}', 0, {
      power: '*',
      oracleText:
        "This creature's power and toughness are each equal to the number of lands you control.",
    });
    const r = simulateGoldfish(
      { commanders: [lumra], library: repeat(forest, 99), engine: [lumra.name] },
      OPTIONS,
    );
    // Antes ficava sem poder e nunca atacava; agora bate com um por terreno.
    expect(r.peakDamage).toBeGreaterThanOrEqual(10);
  });

  it('ninjutsu: a ninja entra atacando, mais barata, trocando por um atacante', () => {
    const ninja = (name: string, oracleText: string) =>
      creature(name, '{5}{G}', 5, { typeLine: 'Creature — Human Ninja', oracleText });
    const withNinjutsu = ninja(
      'Ninja',
      'Ninjutsu {G} ({G}, Return an unblocked attacker you control to hand: Put this card onto the battlefield from your hand tapped and attacking.)',
    );
    const plain = ninja('Plain Ninja', '');
    const bear = creature('Bear Commander', '{G}', 1);
    const fodder = creature('Fodder', '{G}', 1);
    const run = (c: SimCardInput) =>
      simulateGoldfish(
        {
          commanders: [bear],
          library: [...repeat(fodder, 10), ...repeat(c, 20), ...repeat(forest, 69)],
          engine: [bear.name],
        },
        OPTIONS,
      );
    // Por {G} em vez de {5}{G}, e atacando no turno em que entra: mais dano por turno.
    expect(run(withNinjutsu).damagePerTurn).toBeGreaterThan(run(plain).damagePerTurn);
  });

  it('Panharmonicon dobra os gatilhos de entrada; Cryptolith Rite vira fichas fracas em mana', () => {
    const card = (name: string, oracleText: string, typeLine = 'Enchantment'): SimCardInput => ({
      name,
      manaCost: '{G}',
      cmc: 1,
      typeLine,
      oracleText,
    });
    const maker = creature('Maker Commander', '{G}', 1, {
      oracleText:
        'At the beginning of your upkeep, create two 1/1 green Saproling creature tokens.',
    });
    const tremors = card(
      'Tremors',
      'Whenever a creature you control enters, this enchantment deals 1 damage to each opponent.',
    );
    const panharmonicon = card(
      'Panharmonicon',
      'If an artifact or creature entering the battlefield causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.',
      'Artifact',
    );
    const run = (c: SimCardInput, extra: SimCardInput[]) =>
      simulateGoldfish(
        {
          commanders: [c],
          library: [...extra, ...repeat(forest, 99 - extra.length)],
          engine: [c.name],
        },
        OPTIONS,
      );
    expect(
      run(maker, [...repeat(tremors, 10), ...repeat(panharmonicon, 10)]).peakDamage,
    ).toBeGreaterThan(run(maker, repeat(tremors, 20)).peakDamage);
    // Cryptolith Rite: as fichas 1/1 viram mana; o comandante caro sai antes.
    const big = creature('Big Commander', '{9}{G}', 10);
    const rite = card('Rite', 'Creatures you control have "{T}: Add one mana of any color."');
    const spawner = card(
      'Spawner',
      'At the beginning of your upkeep, create two 1/1 green Saproling creature tokens.',
    );
    expect(run(big, [...repeat(spawner, 10), ...repeat(rite, 10)]).engineTurn!).toBeLessThan(
      run(big, repeat(spawner, 20)).engineTurn ?? Infinity,
    );
  });

  it('moer o oponente conta como dano (0,5 por carta); Bruvac dobra', () => {
    const crab = creature('Crab Commander', '{G}', 0, {
      oracleText: 'Landfall — Whenever a land you control enters, each opponent mills three cards.',
    });
    const bruvac = creature('Bruvac', '{G}', 1, {
      oracleText:
        'If an opponent would mill one or more cards, they mill twice that many cards instead.',
    });
    const run = (extra: SimCardInput[]) =>
      simulateGoldfish(
        {
          commanders: [crab],
          library: [...extra, ...repeat(forest, 99 - extra.length)],
          engine: [crab.name],
        },
        OPTIONS,
      );
    // Um terreno por turno: 3 cartas × 3 oponentes × 0,5 = 4,5 por turno.
    const plain = run([]);
    expect(plain.peakDamage).toBeGreaterThanOrEqual(4.5);
    expect(run(repeat(bruvac, 20)).peakDamage).toBeGreaterThan(plain.peakDamage);
  });

  it('saga: cada capítulo acontece no seu turno (History of Benalia faz dois cavaleiros)', () => {
    const saga = (oracleText: string): SimCardInput => ({
      name: 'History of Benalia',
      manaCost: '{G}',
      cmc: 1,
      typeLine: 'Enchantment — Saga',
      oracleText,
    });
    const benalia = saga(
      '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI, II — Create a 2/2 white Knight creature token with vigilance.\nIII — Knights you control get +2/+1 until end of turn.',
    );
    // A mesma carta, mas sem capítulos: só uma ficha.
    const once = {
      ...benalia,
      typeLine: 'Enchantment',
      oracleText:
        'When this enchantment enters, create a 2/2 white Knight creature token with vigilance.',
    };
    const commander = creature('Plain Commander', '{G}', 1);
    const run = (card: SimCardInput) =>
      simulateGoldfish(
        {
          commanders: [commander],
          library: [...repeat(card, 30), ...repeat(forest, 69)],
          engine: [commander.name],
        },
        OPTIONS,
      );
    expect(run(benalia).damagePerTurn).toBeGreaterThan(run(once).damagePerTurn);
  });

  it('monarca dá uma compra por turno; provocar faz os oponentes se atacarem', () => {
    const card = (name: string, oracleText: string, typeLine = 'Sorcery'): SimCardInput => ({
      name,
      manaCost: '{G}',
      cmc: 1,
      typeLine,
      oracleText,
    });
    const commander = creature('Plain Commander', '{G}', 1);
    const run = (extra: SimCardInput[]) =>
      simulateGoldfish(
        {
          commanders: [commander],
          library: [...extra, ...repeat(forest, 99 - extra.length)],
          engine: [commander.name],
        },
        OPTIONS,
      );
    // Monarca: com mais compra, a peça cara do deck aparece antes (o motor fica pronto antes).
    const piece = filler('Engine Piece', '{3}');
    const engineRun = (extra: SimCardInput[]) =>
      simulateGoldfish(
        {
          commanders: [commander],
          library: [...extra, piece, ...repeat(forest, 98 - extra.length)],
          engine: ['Engine Piece'],
        },
        OPTIONS,
      );
    const crown = card('Crown', 'You become the monarch.');
    expect(engineRun(repeat(crown, 10)).engineByTurn6).toBeGreaterThan(engineRun([]).engineByTurn6);
    // Provocar todo turno: dano entre os oponentes conta.
    const goader = card(
      'Goader',
      'At the beginning of combat on your turn, goad target creature an opponent controls.',
      'Enchantment',
    );
    expect(run(repeat(goader, 10)).damagePerTurn).toBeGreaterThan(run([]).damagePerTurn + 2);
  });

  it('Annie Joins Up dobra o gatilho de ataque do comandante lendário', () => {
    const arabella = creature('Arabella Commander', '{G}', 2, {
      typeLine: 'Legendary Creature — Human',
      oracleText: 'Whenever this creature attacks, it deals 2 damage to each opponent.',
    });
    const annie: SimCardInput = {
      name: 'Annie',
      manaCost: '{G}',
      cmc: 1,
      typeLine: 'Legendary Enchantment',
      oracleText:
        'If a triggered ability of a legendary creature you control triggers, that ability triggers an additional time.',
    };
    const run = (extra: SimCardInput[]) =>
      simulateGoldfish(
        {
          commanders: [arabella],
          library: [...extra, ...repeat(forest, 99 - extra.length)],
          engine: [arabella.name],
        },
        OPTIONS,
      );
    expect(run(repeat(annie, 20)).damagePerTurn).toBeGreaterThan(run([]).damagePerTurn + 3);
  });

  it('Mana Vault dá a mana uma vez (não desvira sozinha); uma pedra comum dá todo turno', () => {
    const rock = (name: string, extra = ''): SimCardInput => ({
      name,
      manaCost: '{1}',
      cmc: 1,
      typeLine: 'Artifact',
      oracleText: `${extra}{T}: Add {C}{C}{C}.`,
      producedMana: ['C'],
    });
    const vault = rock('Vault', "This artifact doesn't untap during your untap step.\n");
    const plain = rock('Rock');
    const big = creature('Big Commander', '{11}{G}', 12);
    const run = (r: SimCardInput) =>
      simulateGoldfish(
        {
          commanders: [big],
          library: [...repeat(r, 4), ...repeat(forest, 95)],
          engine: [big.name],
        },
        OPTIONS,
      );
    // Com a pedra comum, o comandante de custo 12 sai antes.
    expect(run(plain).engineTurn!).toBeLessThan(run(vault).engineTurn ?? Infinity);
  });

  it('aventura: a mágica (Fertile Footsteps, ramp) vai primeiro e acelera o deck', () => {
    const faces = [
      {
        name: 'Beanstalk Giant',
        manaCost: '{6}{G}',
        typeLine: 'Creature — Giant',
        oracleText:
          "Beanstalk Giant's power and toughness are each equal to the number of lands you control.",
      },
      {
        name: 'Fertile Footsteps',
        manaCost: '{2}{G}',
        typeLine: 'Sorcery — Adventure',
        oracleText:
          'Search your library for a basic land card, put it onto the battlefield, then shuffle.',
      },
    ];
    const giant = (withFaces: boolean): SimCardInput => ({
      name: 'Beanstalk Giant // Fertile Footsteps',
      manaCost: '{6}{G}',
      cmc: 7,
      typeLine: 'Creature — Giant // Sorcery — Adventure',
      oracleText: `${faces[0]!.oracleText}\n//\n${faces[1]!.oracleText}`,
      power: '*',
      toughness: '*',
      faces: withFaces ? faces : null,
    });
    const big = creature('Big Commander', '{7}{G}', 8);
    const run = (card: SimCardInput) =>
      simulateGoldfish(
        {
          commanders: [big],
          library: [...repeat(card, 15), ...repeat(forest, 84)],
          engine: [big.name],
        },
        OPTIONS,
      );
    // Com as faces, a aventura de ramp sai no turno 3 e o comandante de custo 8 sai antes.
    expect(run(giant(true)).engineTurn!).toBeLessThan(run(giant(false)).engineTurn!);
  });

  it('carta que transforma vira a face de trás em jogo; MDFC (custo atrás) não', () => {
    const delver = (backCost: string | null): SimCardInput => ({
      name: 'Delver // Aberration',
      manaCost: '{G}',
      cmc: 1,
      typeLine: 'Legendary Creature — Human Wizard // Legendary Creature — Human Insect',
      oracleText: 'At the beginning of your upkeep, transform this creature.\n//\nFlying',
      power: '1',
      toughness: '1',
      keywords: [],
      faces: [
        {
          name: 'Delver',
          manaCost: '{G}',
          typeLine: 'Legendary Creature — Human Wizard',
          oracleText: 'At the beginning of your upkeep, transform this creature.',
          power: '1',
          toughness: '1',
        },
        {
          name: 'Aberration',
          manaCost: backCost,
          typeLine: 'Legendary Creature — Human Insect',
          oracleText: 'Flying',
          power: '5',
          toughness: '2',
        },
      ],
    });
    const run = (c: SimCardInput) =>
      simulateGoldfish({ commanders: [c], library: repeat(forest, 99), engine: [c.name] }, OPTIONS);
    // Transforma (face de trás sem custo): bate 5 em vez de 1.
    expect(run(delver(null)).peakDamage).toBeGreaterThan(run(delver('{3}{G}')).peakDamage);
  });

  it('Urza: artefatos que não dão mana viram fonte de {U} e o motor sai antes', () => {
    const urza = (text: string): SimCardInput =>
      creature('Urza', '{2}{U}', 1, {
        typeLine: 'Legendary Creature — Human Artificer',
        oracleText: text,
      });
    const bauble: SimCardInput = {
      name: 'Bauble',
      manaCost: '{0}',
      cmc: 0,
      typeLine: 'Artifact',
      oracleText: '',
    };
    const big = creature('Big', '{8}{U}', 9);
    const run = (u: SimCardInput) =>
      simulateGoldfish(
        {
          commanders: [u],
          library: [...repeat(bauble, 30), ...repeat(big, 10), ...repeat(island, 59)],
          engine: [big.name],
        },
        OPTIONS,
      );
    expect(run(urza('Tap an untapped artifact you control: Add {U}.')).engineTurn!).toBeLessThan(
      run(urza('')).engineTurn ?? Infinity,
    );
  });

  it('redutor de custo em jogo (criaturas custam {2} a menos) adianta o motor', () => {
    const reducer = (text: string): SimCardInput => ({
      name: 'Reducer',
      manaCost: '{1}{G}',
      cmc: 2,
      typeLine: 'Enchantment',
      oracleText: text,
    });
    const big = creature('Big', '{7}{G}', 8);
    const run = (r: SimCardInput) =>
      simulateGoldfish(
        {
          commanders: [r],
          library: [...repeat(big, 10), ...repeat(forest, 89)],
          engine: [big.name],
        },
        OPTIONS,
      );
    expect(
      run(reducer('Creature spells you cast cost {2} less to cast.')).engineTurn!,
    ).toBeLessThan(
      run(reducer('Instant and sorcery spells you cast cost {2} less to cast.')).engineTurn!,
    );
  });

  it('compra ao conjurar: o comandante que compra a cada criatura acha o motor antes; outro tipo não compra', () => {
    const whisperer = (text: string) =>
      creature('Whisperer', '{2}{G}', 2, {
        typeLine: 'Legendary Creature — Elf',
        oracleText: text,
      });
    const bear = creature('Bear', '{0}', 1);
    const engine = creature('Engine', '{2}{G}', 3);
    const run = (w: SimCardInput) =>
      simulateGoldfish(
        {
          commanders: [w],
          library: [...repeat(bear, 40), ...repeat(engine, 4), ...repeat(forest, 55)],
          engine: [engine.name],
        },
        OPTIONS,
      );
    // Fração das partidas com o motor pronto até o turno 6 (mais fina que a mediana).
    const by6 = (w: SimCardInput) => run(w).engineByTurn6;
    expect(by6(whisperer('Whenever you cast a creature spell, draw a card.'))).toBeGreaterThan(
      by6(whisperer('')) + 0.04,
    );
    // Só criaturas disparam: um motor de instantâneas, num deck sem elas, não compra.
    expect(by6(whisperer('Whenever you cast an instant spell, draw a card.'))).toBe(
      by6(whisperer('')),
    );
  });

  it('compra quando criatura entra: só as de poder suficiente disparam', () => {
    const packleader = (text: string) =>
      creature('Packleader', '{2}{G}', 2, {
        typeLine: 'Legendary Creature — Wolf',
        oracleText: text,
      });
    const bear = creature('Bear', '{0}', 3);
    const engine = creature('Engine', '{2}{G}', 3);
    const by6 = (w: SimCardInput) =>
      simulateGoldfish(
        {
          commanders: [w],
          library: [...repeat(bear, 40), ...repeat(engine, 4), ...repeat(forest, 55)],
          engine: [engine.name],
        },
        OPTIONS,
      ).engineByTurn6;
    expect(
      by6(
        packleader(
          'Whenever another creature you control with power 3 or greater enters, you may draw a card.',
        ),
      ),
    ).toBeGreaterThan(by6(packleader('')) + 0.04);
    // Poder 3 não chega a 4: não compra.
    expect(
      by6(
        packleader(
          'Whenever another creature you control with power 4 or greater enters, you may draw a card.',
        ),
      ),
    ).toBe(by6(packleader('')));
  });

  it('arrancada: rituais e Spirit Guides na mão adiantam o comandante', () => {
    const ritual: SimCardInput = {
      name: 'Dark Ritual',
      manaCost: '{B}',
      cmc: 1,
      typeLine: 'Instant',
      oracleText: 'Add {B}{B}{B}.',
    };
    const guide: SimCardInput = {
      name: 'Simian Spirit Guide',
      manaCost: '{2}{R}',
      cmc: 3,
      typeLine: 'Creature — Ape Spirit',
      oracleText: 'Exile this card from your hand: Add {R}.',
      power: '2',
      toughness: '2',
    };
    const swamp: SimCardInput = {
      ...island,
      name: 'Swamp',
      oracleText: '({T}: Add {B}.)',
      producedMana: ['B'],
    };
    const big = creature('Big Commander', '{5}{B}', 6);
    const run = (fast: SimCardInput[]) =>
      simulateGoldfish(
        {
          commanders: [big],
          library: [...fast, ...repeat(swamp, 99 - fast.length)],
          engine: [big.name],
        },
        OPTIONS,
      ).engineTurn!;
    const none = run([]);
    expect(run(repeat(ritual, 15))).toBeLessThan(none);
    expect(run(repeat(guide, 15))).toBeLessThan(none);
  });

  it('peça de combo usada no cemitério conta na mão (não precisa ser conjurada)', () => {
    const ooze = creature('Ooze', '{2}{G}', 2);
    // Caro demais para conjurar até o limite: só serve no cemitério.
    const druid = creature('Druid', '{20}{G}', 0);
    const run = (graveyardPieces: string[]) =>
      simulateGoldfish(
        {
          commanders: [],
          library: [...repeat(ooze, 12), ...repeat(druid, 12), ...repeat(forest, 75)],
          engine: [],
          engineSets: [['Ooze', 'Druid']],
          graveyardPieces,
        },
        OPTIONS,
      );
    expect(run([]).engineTurn).toBeNull();
    expect(run(['Druid']).engineTurn).not.toBeNull();
  });

  it('combate contra a mesa (opcional): bloqueadores param quem não tem evasão', () => {
    const bear = creature('Bear', '{1}{G}', 3);
    const bird = creature('Bird', '{1}{G}', 3, { keywords: ['Flying'] });
    const run = (c: SimCardInput, blockers: boolean) =>
      simulateGoldfish(
        { commanders: [], library: [...repeat(c, 30), ...repeat(forest, 69)], engine: [] },
        { ...OPTIONS, blockers },
      ).damagePerTurn;
    // Solo (o padrão): voar não muda nada.
    expect(run(bird, false)).toBe(run(bear, false));
    // Contra a mesa: os ursos são bloqueados; os pássaros passam.
    expect(run(bear, true)).toBeLessThan(run(bear, false));
    expect(run(bird, true)).toBe(run(bird, false));
  });

  it('contra a mesa, o ninja entra sem bloqueio (troca só por atacante que passou)', () => {
    const bird = creature('Bird', '{U}', 1, { keywords: ['Flying'] });
    const ninja = (text: string) =>
      creature('Ninja', '{4}{U}{U}', 6, { typeLine: 'Creature — Human Ninja', oracleText: text });
    const run = (n: SimCardInput) =>
      simulateGoldfish(
        {
          commanders: [],
          library: [...repeat(bird, 20), ...repeat(n, 20), ...repeat(island, 59)],
          engine: [],
        },
        { ...OPTIONS, blockers: true },
      ).damagePerTurn;
    // Sem a regra, o ninja trocado seria bloqueado e o ganho cairia para quase nada (~0,1).
    expect(run(ninja('Ninjutsu {U}'))).toBeGreaterThan(run(ninja('')) + 1);
  });

  it('Isshin dobra o dreno ao atacar; Kediss leva o dano do comandante aos outros oponentes', () => {
    const seeker = creature('Seeker', '{1}{G}', 1, {
      oracleText:
        'Whenever a creature you control attacks, each opponent loses 1 life and you gain 1 life.',
    });
    const isshin = (text: string) =>
      creature('Isshin', '{3}{G}', 3, {
        typeLine: 'Legendary Creature — Human Samurai',
        oracleText: text,
      });
    const dpt = (c: SimCardInput, lib: SimCardInput[]) =>
      simulateGoldfish(
        { commanders: [c], library: [...lib, ...repeat(forest, 99 - lib.length)], engine: [] },
        OPTIONS,
      ).damagePerTurn;
    const isshinText =
      'If a creature attacking causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.';
    expect(dpt(isshin(isshinText), repeat(seeker, 20))).toBeGreaterThan(
      dpt(isshin(''), repeat(seeker, 20)),
    );
    const kediss = (text: string) =>
      creature('Kediss', '{1}{G}', 3, {
        typeLine: 'Legendary Creature — Elemental Lizard',
        oracleText: text,
      });
    expect(
      dpt(
        kediss(
          'Whenever a commander you control deals combat damage to an opponent, it deals that much damage to each other opponent.',
        ),
        [],
      ),
    ).toBeGreaterThan(dpt(kediss(''), []) * 2);
  });

  it('mulligan termina mesmo sem terrenos e nada é conjurado', () => {
    const r = simulateGoldfish(
      {
        commanders: [bear],
        library: Array.from({ length: 99 }, (_, i) => filler(`F ${i}`, '{1}')),
        engine: ['Commander Bear'],
      },
      OPTIONS,
    );
    expect(r.engineTurn).toBeNull();
    expect(r.goldTurn).toBeNull();
    expect(r.peakDamage).toBe(0);
  });
});

describe('Delney na simulação', () => {
  it('dobra o dreno ao atacar das criaturas pequenas, não das grandes', () => {
    const drain = 'Whenever this creature attacks, each opponent loses 1 life.';
    const small = creature('Small', '{1}{G}', 1, { oracleText: drain });
    const big = creature('Big', '{1}{G}', 4, { oracleText: drain });
    const delney = (text: string) =>
      creature('Delney', '{1}{G}', 2, {
        typeLine: 'Legendary Creature — Human Scout',
        oracleText: text,
      });
    const text =
      'If a triggered ability of a creature you control with power 2 or less triggers, that ability triggers an additional time.';
    const dpt = (c: SimCardInput, lib: SimCardInput) =>
      simulateGoldfish(
        { commanders: [c], library: [...repeat(lib, 20), ...repeat(forest, 79)], engine: [] },
        { games: 300, seed: 7 },
      ).damagePerTurn;
    expect(dpt(delney(text), small)).toBeGreaterThan(dpt(delney(''), small));
    expect(dpt(delney(text), big)).toBeCloseTo(dpt(delney(''), big), 5);
  });
});

describe('mesa de duelo (Duel Commander, 20 de vida)', () => {
  const sim = (deck: Parameters<typeof simulateGoldfish>[0], table: 'multiplayer' | 'duel') =>
    simulateGoldfish(deck, { games: 300, seed: 7, table });
  const bears = (power: number, extra: Partial<SimCardInput> = {}) => ({
    commanders: [],
    library: [...repeat(creature('Bear', '{1}{G}', power, extra), 30), ...repeat(forest, 69)],
    engine: [],
  });

  it('dano de combate: vence muito antes (20 de vida, não 120) e o dano mostrado não é inflado', () => {
    const four = sim(bears(3), 'multiplayer');
    const duel = sim(bears(3), 'duel');
    expect(duel.goldTurn!).toBeLessThan(four.goldTurn!);
    // O duelo conta o combate três vezes por dentro (escala), mas mostra o dano real.
    expect(duel.peakDamage).toBeLessThanOrEqual(four.peakDamage);
  });

  it('dano em "cada oponente" vale três vezes o de um alvo na mesa de 4; no duelo, o mesmo', () => {
    const spell = (text: string): SimCardInput => ({
      name: text,
      manaCost: '{1}{G}',
      cmc: 2,
      typeLine: 'Sorcery',
      oracleText: text,
    });
    const deck = (s: SimCardInput) => ({
      commanders: [],
      library: [...repeat(s, 30), ...repeat(forest, 69)],
      engine: [],
    });
    const each = spell('This spell deals 3 damage to each opponent.');
    const single = spell('This spell deals 3 damage to target opponent.');
    const ratio = (table: 'multiplayer' | 'duel') =>
      sim(deck(each), table).damagePerTurn / sim(deck(single), table).damagePerTurn;
    expect(ratio('multiplayer')).toBeCloseTo(3, 1);
    expect(ratio('duel')).toBeCloseTo(1, 1);
  });

  it('veneno mata com 10 marcadores no duelo: infect vence antes do que o dano comum', () => {
    const infect = sim(bears(2, { keywords: ['Infect'], oracleText: 'Infect' }), 'duel').goldTurn!;
    const plain = sim(bears(2), 'duel').goldTurn!;
    expect(infect).toBeLessThan(plain);
  });

  it('vencer antes do motor conta o motor como pronto (só no duelo)', () => {
    const big = creature('Engine', '{9}{G}{G}', 11);
    const deck = {
      commanders: [],
      library: [big, ...repeat(creature('Bear', '{G}', 3), 40), ...repeat(forest, 58)],
      engine: [big.name],
    };
    expect(sim(deck, 'duel').engineTurn).not.toBeNull();
  });
});

describe('terceira leva na simulação', () => {
  it('dano recorrente na manutenção soma a cada turno', () => {
    const vortex: SimCardInput = {
      name: 'Vortex',
      manaCost: '{1}{G}',
      cmc: 2,
      typeLine: 'Enchantment',
      oracleText:
        "At the beginning of each player's upkeep, this enchantment deals 2 damage to that player.",
    };
    const plain: SimCardInput = { ...vortex, name: 'Plain', oracleText: '' };
    const dpt = (c: SimCardInput) =>
      simulateGoldfish(
        { commanders: [], library: [...repeat(c, 10), ...repeat(forest, 89)], engine: [] },
        OPTIONS,
      ).damagePerTurn;
    expect(dpt(vortex)).toBeGreaterThan(dpt(plain));
  });

  it('Bruenor: cada equipamento ligado dá +2 de poder', () => {
    const gear: SimCardInput = {
      name: 'Gear',
      manaCost: '{1}',
      cmc: 1,
      typeLine: 'Artifact — Equipment',
      oracleText: 'Equipped creature gets +1/+0.\nEquip {1}',
    };
    const bruenor = (text: string) =>
      creature('Bruenor', '{2}{G}', 3, {
        typeLine: 'Legendary Creature — Dwarf',
        oracleText: text,
      });
    const peak = (c: SimCardInput) =>
      simulateGoldfish(
        { commanders: [c], library: [...repeat(gear, 10), ...repeat(forest, 89)], engine: [] },
        OPTIONS,
      ).peakDamage;
    expect(
      peak(bruenor('Each creature you control gets +2/+0 for each Equipment attached to it.')),
    ).toBeGreaterThan(peak(bruenor('')));
  });
});

describe('remoção do motor (opção B)', () => {
  const big = creature('Engine', '{2}{G}', 5);
  const shield: SimCardInput = {
    name: 'Shield',
    manaCost: '{G}',
    cmc: 1,
    typeLine: 'Instant',
    oracleText: 'Target creature you control gains hexproof and indestructible until end of turn.',
  };
  const filler: SimCardInput = { ...shield, name: 'Filler', oracleText: 'Draw a card.' };
  const run = (extra: SimCardInput) =>
    simulateGoldfish(
      {
        commanders: [big],
        library: [...repeat(extra, 30), ...repeat(forest, 69)],
        engine: [big.name],
      },
      { games: 300, seed: 7, blockers: false, removal: true },
    );

  it('a mesa tenta remover o motor; a proteção na mão impede parte das remoções', () => {
    const protectedRun = run(shield);
    const bare = run(filler);
    expect(bare.removalAttempts!).toBeGreaterThan(0);
    expect(bare.removalStopped).toBe(0);
    expect(protectedRun.removalStopped!).toBeGreaterThan(0.3);
  });

  it('sem a remoção ligada, não há tentativas nem números de remoção', () => {
    const r = simulateGoldfish(
      { commanders: [big], library: repeat(forest, 99), engine: [big.name] },
      { games: 100, seed: 7 },
    );
    expect(r.removalAttempts).toBeUndefined();
  });
});
