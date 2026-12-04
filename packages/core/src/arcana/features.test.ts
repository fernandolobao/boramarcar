import { describe, expect, it } from 'vitest';
import cards from './__fixtures__/cards.json';
import { cardFeatures, type CardFeatures } from './features';

/** Cartas reais (Scryfall, com as tags do Tagger) em `__fixtures__/cards.json`. */
const card = (name: string) => {
  const found = cards.find((c) => c.name === name || c.name.startsWith(`${name} //`));
  if (!found) throw new Error(`Carta fora das fixtures: ${name}`);
  return cardFeatures(found);
};

/** Confere só os sinais citados (o resto pode ser o que for). */
const expectSignals = (name: string, signals: Partial<Record<keyof CardFeatures, unknown>>) =>
  expect(card(name), name).toMatchObject(signals);

describe('Bracket Arcana: o que cada carta faz (classificadores)', () => {
  it('Interação: tipo de ameaça respondida, velocidade e custo', () => {
    expectSignals('Swords to Plowshares', {
      answers: ['creature'],
      instantSpeed: true,
      cheap: true,
    });
    expectSignals('Beast Within', { answers: ['creature', 'artifact', 'enchantment'] });
    expectSignals("Nature's Claim", { answers: ['artifact', 'enchantment'], instantSpeed: true });
    expectSignals('Wrath of God', { answers: ['creature', 'wide'], instantSpeed: false });
    expectSignals('Cyclonic Rift', {
      answers: ['creature', 'wide', 'artifact', 'enchantment'],
      instantSpeed: true,
    });
    expectSignals('Counterspell', { answers: ['stack'], instantSpeed: true, cheap: true });
    expectSignals('Thoughtseize', { answers: ['stack'] });
    expectSignals('Bojuka Bog', { answers: ['graveyard'] });
    expectSignals('Krosan Grip', { answers: ['artifact', 'enchantment'], instantSpeed: true });
    expectSignals('Grizzly Bears', { answers: [] });
  });

  it('Força: tipos de dano, evasão, explosão', () => {
    expectSignals('Serra Angel', { power: 4, evasive: true, damage: ['combat'] });
    expectSignals('Grizzly Bears', { power: 2, evasive: false, damage: ['combat'] });
    expectSignals('Lightning Bolt', { damage: ['direct'] });
    expectSignals('Blood Artist', { damage: ['drain'] });
    expectSignals('Zulaport Cutthroat', { damage: ['combat', 'drain'] });
    expectSignals('Sanguine Bond', { damage: ['drain'] });
    expectSignals('Blightsteel Colossus', { damage: ['combat', 'poison'], evasive: true });
    expectSignals("Thassa's Oracle", { damage: ['combat', 'altWin'] });
    expectSignals('Approach of the Second Sun', { damage: ['altWin'] });
    expectSignals('Craterhoof Behemoth', { overrun: true });
    // Dá infect ao time: rota de veneno (sem depender do lembrete entre parênteses).
    expectSignals('Triumph of the Hordes', { damage: ['poison'], overrun: true });
    expectSignals('Aggravated Assault', { extraCombat: true });
    expectSignals('Glorious Anthem', { anthem: true });
    expectSignals('Torbran, Thane of Red Fell', { amplifier: true });
    expectSignals('Fiery Emancipation', { amplifier: true });
    expectSignals("Rogue's Passage", { grantsEvasion: true });
    // Marcadores +1/+1 que crescem a cada turno (o plano dos decks de marcadores).
    expect(
      cardFeatures({
        name: 'Heroes in a Half Shell',
        cmc: 5,
        typeLine: 'Legendary Creature — Mutant Ninja Turtle',
        oracleText:
          'Whenever one or more Mutants, Ninjas, and/or Turtles you control deal combat damage to a player, put a +1/+1 counter on each of those creatures and draw a card.',
      }).counters,
    ).toBe('each');
    expect(
      cardFeatures({
        name: 'Hardened Scales',
        cmc: 1,
        typeLine: 'Enchantment',
        oracleText:
          'If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.',
      }).counterBoost,
    ).toBe(true);
    expectSignals('Grizzly Bears', { counters: null, counterBoost: false });
    // Equipamento: dá golpe duplo e atropelar à criatura equipada.
    expectSignals('Embercleave', { grantsEvasion: true, doubleStrike: true });
    // Tags que enganam: a ave do Swan Song é do oponente; Mãe das Runas só dá proteção.
    expectSignals('Swan Song', { evasive: false, grantsEvasion: false });
    expectSignals('Mother of Runes', { evasive: false, protectsEngine: true });
  });

  it('Proteção: do motor e da vida', () => {
    expectSignals('Heroic Intervention', { protectsEngine: true, instantSpeed: true });
    expectSignals('Lightning Greaves', { protectsEngine: true });
    expectSignals('Deflecting Swat', { protectsEngine: true });
    expectSignals('Fierce Guardianship', { protectsEngine: true, answers: ['stack'] });
    expectSignals('Grand Abolisher', { protectsEngine: true });
    expectSignals('Propaganda', { lifeDefense: ['pillowfort'] });
    expectSignals('Ghostly Prison', { lifeDefense: ['pillowfort'] });
    expectSignals('Fog', { lifeDefense: ['fog'] });
    expectSignals('Wall of Omens', { lifeDefense: ['blocker'] });
    expectSignals('Baneslayer Angel', { lifeDefense: ['blocker', 'lifegain'] });
    expectSignals('Soul Warden', { lifeDefense: ['lifegain'] });
    // Quem ganha vida com Espadas é o oponente.
    expectSignals('Swords to Plowshares', { lifeDefense: [] });
  });

  it('Resiliência: recursão, sacrifício e travas', () => {
    expectSignals('Eternal Witness', { recursion: true });
    expectSignals('Animate Dead', { recursion: true });
    expectSignals('Viscera Seer', { sacOutlet: true });
    expectSignals("Ashnod's Altar", { sacOutlet: true });
    for (const lock of [
      'Rule of Law',
      'Drannith Magistrate',
      'Winter Orb',
      'Static Orb',
      'Thalia, Guardian of Thraben',
      'Sphere of Resistance',
    ]) {
      expectSignals(lock, { lock: true });
    }
    // Rhystic Study taxa, mas não trava o jogo.
    expectSignals('Rhystic Study', { lock: false });
    // O lembrete do "segundo dividido" (entre parênteses) não é trava.
    expectSignals('Krosan Grip', { lock: false });
  });

  it('Consistência: tutor (não conta buscar terreno básico), compra e ramp', () => {
    for (const tutor of [
      'Demonic Tutor',
      'Vampiric Tutor',
      'Mystical Tutor',
      'Worldly Tutor',
      'Entomb',
    ]) {
      expectSignals(tutor, { tutor: true });
    }
    expectSignals('Cultivate', { tutor: false, ramp: true });
    // Fetchland busca terreno (não é tutor).
    expect(
      cardFeatures({
        name: 'Misty Rainforest',
        cmc: 0,
        typeLine: 'Land',
        oracleText:
          '{T}, Pay 1 life, Sacrifice Misty Rainforest: Search your library for a Forest or Island card, put it onto the battlefield, then shuffle.',
      }).tutor,
    ).toBe(false);
    expectSignals('Path to Exile', { tutor: false });
    expectSignals('Rhystic Study', { draw: true });
    expectSignals('Sol Ring', { ramp: true });
    expectSignals('Forest', { ramp: false, answers: [], damage: [] });
  });

  it('sem tags ainda (cache antigo): o texto e as palavras-chave bastam para o essencial', () => {
    const bare = (name: string) => {
      const c = cards.find((x) => x.name === name)!;
      return cardFeatures({ ...c, arcanaTags: null });
    };
    expect(bare('Counterspell').answers).toEqual(['stack']);
    expect(bare('Wrath of God').answers).toContain('wide');
    expect(bare('Serra Angel').evasive).toBe(true);
    expect(bare('Blood Artist').damage).toContain('drain');
    expect(bare('Propaganda').lifeDefense).toContain('pillowfort');
  });

  it('fichas, ganho de vida que drena, o Anel e mana extra (levantamento das lendárias)', () => {
    const f = (oracleText: string, extra: Partial<Parameters<typeof cardFeatures>[0]> = {}) =>
      cardFeatures({ name: 'X', cmc: 3, typeLine: 'Legendary Creature', oracleText, ...extra });
    // Fichas: a cada turno (gatilho ou {T}:) ou uma vez.
    expect(
      f(
        "Whenever you attack, for each opponent, create a 1/1 white Human creature token that's tapped and attacking that player or a planeswalker they control.",
      ).tokens,
    ).toEqual({ count: 1, power: 1, repeat: true });
    expect(
      f(
        '{T}: Create X 1/1 red Goblin creature tokens, where X is the number of Goblins you control.',
      ).tokens,
    ).toEqual({ count: 2, power: 1, repeat: true });
    expect(
      f('When this creature enters, create two 2/2 black Zombie creature tokens.').tokens,
    ).toEqual({ count: 2, power: 2, repeat: false });
    // Ganho de vida recorrente (efeito, não condição) e quem drena com ele.
    expect(f('At the beginning of your upkeep, you gain 1 life.').repeatLifegain).toBe(true);
    // Ganho por criatura que entra (Soul Warden) é gatilho de entrada: um ganho por criatura.
    const warden = f('Whenever another creature enters, you gain 1 life.');
    expect(warden.repeatLifegain).toBe(false);
    expect(warden.etb).toMatchObject({ lifegain: true });
    expect(f('At the beginning of combat on your turn, create a Food token.').repeatLifegain).toBe(
      true,
    );
    const bond = f('Whenever you gain life, target opponent loses that much life.');
    expect(bond).toMatchObject({ repeatLifegain: false, lifegainDrain: 2 });
    expect(f('Whenever you gain life, each opponent loses 1 life.').lifegainDrain).toBe(3);
    // O Anel (O Senhor dos Anéis): também saca (compra).
    expect(f('Whenever this creature attacks, the Ring tempts you.')).toMatchObject({
      ringTempts: true,
      draw: true,
    });
    // Tesouro e redução de custo contam como ramp.
    expect(
      f('Whenever this creature deals combat damage to a player, create a Treasure token.').ramp,
    ).toBe(true);
    expect(f('Creature spells you cast cost {1} less to cast.').ramp).toBe(true);
    expect(f('Vigilance').ramp).toBe(false);
  });

  it('todo tipo de ficha, cópias, multiplicadores e gatilhos de entrada (texto real)', () => {
    const f = (oracleText: string) =>
      cardFeatures({ name: 'X', cmc: 3, typeLine: 'Creature', oracleText });
    const art = (t: string) => f(t).artifactTokens;
    // Mutagen: um +1/+1; Comida ou Tesouro: vale o Tesouro (mana).
    expect(art('When Michelangelo enters, create a Mutagen token.')).toMatchObject({
      grow: 1,
      repeat: false,
    });
    expect(
      art(
        'Landfall — Whenever a land you control enters, create a Food token or a Treasure token.',
      ),
    ).toMatchObject({ mana: 1, food: 0, repeat: true });
    // Gatilho na frase anterior (Smothering Tithe) também repete.
    expect(
      art(
        "Whenever an opponent draws a card, that player may pay {2}. If the player doesn't, you create a Treasure token.",
      ),
    ).toMatchObject({ mana: 1, repeat: true });
    expect(
      art(
        'Whenever you attack, create a tapped Planet land token named New Planet with "{T}: Add one mana of any color."',
      ),
    ).toMatchObject({ source: 1, repeat: true });
    expect(
      art('When this creature enters, it deals 1 damage to each opponent. Create a Blood token.'),
    ).toMatchObject({ draw: 1 });
    expect(art('Whenever you cast your second spell each turn, investigate.')).toMatchObject({
      draw: 1,
      repeat: true,
    });
    expect(art('When this creature enters, incubate 3.')).toMatchObject({ incubator: 3 });
    expect(art('Create an Incubator token with three +1/+1 counters on it.')).toMatchObject({
      incubator: 3,
    });
    expect(art('Create two Treasure tokens.')).toMatchObject({ mana: 2 });
    // Multiplicadores.
    expect(
      f(
        'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.',
      ).tokenDoubler,
    ).toEqual({ double: true, plus: null });
    expect(
      f(
        'If one or more tokens would be created under your control, those tokens plus an additional Food token are created instead.',
      ).tokenDoubler,
    ).toEqual({ double: false, plus: 'food' });
    // Cópias (repete por etapa ou {T}:) e gatilhos de entrada.
    expect(
      f(
        "At the beginning of combat on your turn, create a token that's a copy of equipped creature, except the token isn't legendary.",
      ).copies,
    ).toEqual({ repeat: true });
    expect(
      f('Whenever a creature you control enters, this enchantment deals 1 damage to each opponent.')
        .etb,
    ).toMatchObject({ damageEach: 3 });
    expect(
      f(
        "Whenever another creature you control enters, this creature deals damage equal to that creature's power to any target.",
      ).etb,
    ).toMatchObject({ powerDamage: true });
    expect(
      f('Whenever a creature you control enters, put a +1/+1 counter on each creature you control.')
        .etb,
    ).toMatchObject({ countersEach: true });
  });

  it('ataque, morte, mágicas, lordes, terrenos incomuns, cemitério e cartas preparadas', () => {
    const f = (oracleText: string, extra: Partial<Parameters<typeof cardFeatures>[0]> = {}) =>
      cardFeatures({ name: 'X', cmc: 3, typeLine: 'Creature', oracleText, ...extra });
    // Dano a cada ataque: por atacante (gatilho por criatura) ou uma vez.
    expect(
      f('Whenever a Vampire you control attacks, each opponent loses 1 life and you gain 1 life.')
        .attackDrain,
    ).toEqual({ amount: 3, perAttacker: true });
    expect(
      f(
        "Whenever a creature you control attacks, Hellrider deals 1 damage to the player or planeswalker it's attacking.",
      ).attackDrain,
    ).toEqual({ amount: 1, perAttacker: true });
    expect(
      f(
        'Whenever Arabella attacks, it deals X damage to each opponent and you gain X life, where X is the number of creatures you control with power 2 or less.',
      ).attackDrain,
    ).toEqual({ amount: 6, perAttacker: false });
    // Aristocratas e dano por mágica.
    expect(
      f(
        'Whenever this creature or another creature you control dies, each opponent loses 1 life and you gain 1 life.',
      ).deathDrain,
    ).toBe(3);
    expect(
      f(
        'Whenever this creature or another creature dies, target player loses 1 life and you gain 1 life.',
      ).deathDrain,
    ).toBe(1);
    expect(
      f(
        'Whenever you cast an instant or sorcery spell, this creature deals 2 damage to each opponent.',
      ).spellDrain,
    ).toBe(6);
    // Lordes (com e sem "you control") e anthem com o tamanho.
    expect(f('Other Elf creatures you control get +1/+1.').anthemSize).toBe(1);
    expect(f('Other Goblin creatures get +1/+1 and have mountainwalk.')).toMatchObject({
      anthem: true,
      anthemSize: 1,
    });
    expect(f('Vigilance / Other creatures you control get +2/+2.').anthemSize).toBe(2);
    expect(f('{2}{R}: Creatures you control get +1/+0 until end of turn.').anthemSize).toBe(0);
    // Terrenos incomuns, raros e lendários.
    const land = (oracleText: string, producedMana: string[] = []) =>
      f(oracleText, { typeLine: 'Land', producedMana });
    expect(land('{T}: Add {G} for each creature you control.').dynamicMana).toBe('creatures');
    expect(land('{2}, {T}: Add {B} for each Swamp you control.').dynamicMana).toBe('lands');
    expect(
      land(
        '{T}: Add {C}. / {1}: This land becomes a 2/2 creature with all creature types until end of turn.',
      ).manland,
    ).toBe(2);
    expect(land('{T}: Add {U} or {R}.', ['U', 'R']).fixer).toBe(true);
    expect(land("{T}: Add one mana of any color in your commander's color identity.").fixer).toBe(
      true,
    );
    expect(land('Each land is a Swamp in addition to its other land types.').fixer).toBe(true);
    expect(
      land(
        '{T}, Pay 1 life, Sacrifice this land: Search your library for a Forest or Island card, put it onto the battlefield, then shuffle.',
      ).fixer,
    ).toBe(true);
    expect(land('({T}: Add {G}.)', ['G']).fixer).toBe(false);
    // Cemitério: palavra-chave ou jogar/conjurar do cemitério.
    expect(
      f('Draw two cards, then discard two cards.', { keywords: ['Flashback'], typeLine: 'Sorcery' })
        .recursion,
    ).toBe(true);
    expect(
      f(
        'During each of your turns, you may play a land and cast a permanent spell of each permanent type from your graveyard.',
      ).recursion,
    ).toBe(true);
    // Compra por exílio (impulso) num gatilho de ataque.
    expect(
      f(
        'Whenever Dragonhawk attacks, exile the top X cards of your library. You may play those cards until your next end step.',
      ).draw,
    ).toBe(true);
    // Compra a cada dano de combate a jogador.
    expect(
      f('Whenever a creature you control deals combat damage to a player, draw a card.').draw,
    ).toBe(true);
    // Cartas preparadas (criatura // feitiço): o feitiço conta (tutor, ramp, recursão).
    const prepared = (spell: string) =>
      f(
        `This creature enters prepared. (While it's prepared, you may cast a copy of its spell.)\n//\n${spell}`,
        {
          typeLine: 'Creature — Vampire Warlock // Sorcery',
        },
      );
    expect(
      prepared(
        'Search your library for a card, put that card into your hand, then shuffle. You lose 2 life.',
      ).tutor,
    ).toBe(true);
    expect(
      prepared(
        'Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.',
      ).ramp,
    ).toBe(true);
    expect(
      prepared(
        'Put target creature card from a graveyard onto the battlefield under your control. You lose life equal to its mana value.',
      ).recursion,
    ).toBe(true);
  });

  it('sacrifício como custo e como valor, voltron, landfall e motores de mágica (texto real)', () => {
    const f = (
      oracleText: string,
      typeLine = 'Creature',
      extra: Partial<Parameters<typeof cardFeatures>[0]> = {},
    ) => cardFeatures({ name: 'X', cmc: 2, typeLine, oracleText, ...extra });
    // Custo adicional de sacrificar e ritual.
    expect(
      f(
        'As an additional cost to cast this spell, sacrifice a creature. / Add {B}{B}{B}{B}.'.replace(
          ' / ',
          '\n',
        ),
        'Instant',
      ),
    ).toMatchObject({ sacCost: 'creature', ritualMana: 4 });
    expect(
      f(
        'As an additional cost to cast this spell, sacrifice a creature.\nSearch your library for a card, put that card into your hand, then shuffle.',
        'Instant',
      ),
    ).toMatchObject({ sacCost: 'creature', tutor: true });
    expect(
      f(
        'As an additional cost to cast this spell, sacrifice a land.\nSearch your library for a land card, put that card onto the battlefield, then shuffle.',
        'Instant',
      ).sacCost,
    ).toBe('land');
    expect(f('Add {B}{B}{B}.', 'Instant').ritualMana).toBe(3);
    // Altares: mana por sacrifício ({T} = uma vez por turno; sem {T} = de graça).
    expect(f('{T}: Add {C}.\n{T}, Sacrifice a creature: Add {B}{B}.', 'Land').sacValue).toEqual({
      mana: 2,
      draw: false,
      damage: 0,
      free: false,
    });
    expect(f('Sacrifice a creature: Add {C}{C}.', 'Artifact').sacValue).toEqual({
      mana: 2,
      draw: false,
      damage: 0,
      free: true,
    });
    expect(
      f('Sacrifice a creature: Add one mana of any color.', 'Artifact').sacValue,
    ).toMatchObject({ mana: 1, free: true });
    // Sacrificar: compra, dano, dreno (na segunda frase), dano igual ao valor do artefato.
    expect(f('{T}, Sacrifice another black creature: Draw a card.')).toMatchObject({
      draw: true,
      sacValue: { draw: true },
    });
    expect(
      f(
        '{1}{R}, Sacrifice another creature: This creature deals 2 damage to target player or planeswalker.',
      ).sacValue,
    ).toMatchObject({ damage: 2, free: true });
    expect(
      f(
        '{1}{B}, Sacrifice another creature: Scry 1. Each opponent loses 1 life and you gain 1 life.',
      ).sacValue,
    ).toMatchObject({ damage: 3 });
    expect(
      f(
        "{3}{R}, Sacrifice an artifact: This creature deals damage equal to the sacrificed artifact's mana value to any target.",
      ).sacValue,
    ).toMatchObject({ damage: 2 });
    // Saída de sacrifício sem valor próprio (Viscera Seer): só habilita os aristocratas.
    expect(f('Sacrifice a creature: Scry 1.')).toMatchObject({ sacOutlet: true, sacValue: null });
    // Landfall e terrenos a mais.
    expect(
      f(
        'Landfall — Whenever a land you control enters, this creature deals 1 damage to each opponent.',
      ).landfall,
    ).toMatchObject({ damageEach: 3 });
    expect(
      f('Landfall — Whenever a land you control enters, put a +1/+1 counter on target creature.')
        .landfall,
    ).toMatchObject({ grow: 1 });
    expect(
      f(
        'You may play an additional land on each of your turns.\nLandfall — Whenever a land you control enters, you may draw a card.',
      ),
    ).toMatchObject({ extraLands: 1, draw: true, landfall: { draw: true } });
    expect(f('You may play two additional lands on each of your turns.').extraLands).toBe(2);
    // Motores de mágica.
    expect(
      f(
        'Whenever you cast an instant or sorcery spell, creatures you control get +1/+0 and gain trample until end of turn.',
      ).spellPump,
    ).toBe(1);
    expect(
      f(
        'Whenever you cast an instant or sorcery spell, you may tap three untapped creatures you control. If you do, copy that spell.',
      ).spellCopy,
    ).toBe(true);
    // Voltron: equipamento e aura dão poder à criatura.
    expect(
      f(
        'Equipped creature gets +1/+1 and has double strike and trample.\nEquip {5}',
        'Artifact — Equipment',
      ).attachBonus,
    ).toBe(1);
    expect(
      f('Enchant creature\nEnchanted creature gets +3/+3 and has trample.', 'Enchantment — Aura')
        .attachBonus,
    ).toBe(3);
  });

  it('bônus por mágica e ao atacar, golpe duplo de equipamento, Sram e recursão (texto real)', () => {
    const f = (oracleText: string, extra: Partial<Parameters<typeof cardFeatures>[0]> = {}) =>
      cardFeatures({ name: 'X', cmc: 3, typeLine: 'Legendary Creature', oracleText, ...extra });
    // Prowess (palavra-chave) e "~ gets +N" por mágica; "+X/+0" vale uns 2.
    expect(f('Prowess', { keywords: ['Prowess'] }).spellPumpSelf).toBe(1);
    expect(
      f(
        'Magecraft — Whenever you cast or copy an instant or sorcery spell, Veyran gets +1/+1 until end of turn.',
      ).spellPumpSelf,
    ).toBe(1);
    expect(
      f(
        'Whenever you cast a noncreature spell, Shantotto gets +X/+0 until end of turn, where X is the amount of mana spent to cast that spell.',
      ).spellPumpSelf,
    ).toBe(2);
    // Alvo qualquer não é a própria criatura (Livaan).
    expect(
      f(
        "Whenever you cast a noncreature spell, target creature gets +X/+0 until end of turn, where X is that spell's mana value.",
      ).spellPumpSelf,
    ).toBe(0);
    // "Outras criaturas têm prowess" é bônus no time (Bria).
    expect(f('Prowess\nOther creatures you control have prowess.').spellPump).toBe(1);
    // Ao atacar, a própria criatura cresce (Ruby).
    expect(
      f(
        'Whenever Ruby attacks while you control a creature with power 4 or greater, Ruby gets +2/+2 until end of turn.',
      ).attackPump,
    ).toBe(2);
    // Golpe duplo para a criatura equipada ou encantada (Halvar, Reyav).
    expect(
      f('Creatures you control that are enchanted or equipped have double strike.')
        .equippedDoubleStrike,
    ).toBe(true);
    expect(
      f(
        "Whenever a creature you control that's enchanted or equipped attacks, that creature gains double strike until end of turn.",
      ).equippedDoubleStrike,
    ).toBe(true);
    // Compra ao conjurar Aura/Equipamento (Sram); voltar quando morre (Athreos, Meren).
    expect(f('Whenever you cast an Aura, Equipment, or Vehicle spell, draw a card.').draw).toBe(
      true,
    );
    expect(
      f(
        'Whenever another creature you own dies, return it to your hand unless target opponent pays 3 life.',
      ).recursion,
    ).toBe(true);
    expect(
      f(
        "At the beginning of your end step, choose target creature card in your graveyard. If that card's mana value is less than or equal to the number of experience counters you have, return it to the battlefield.",
      ).recursion,
    ).toBe(true);
  });

  it('mecânicas de coleção, habilidades ativadas e desencadeadas (texto real)', () => {
    const f = (oracleText: string, extra: Partial<Parameters<typeof cardFeatures>[0]> = {}) =>
      cardFeatures({ name: 'X', cmc: 3, typeLine: 'Legendary Creature', oracleText, ...extra });
    // Amass: um Exército que cresce a cada gatilho (Saruman).
    expect(
      f("Whenever you cast a noncreature spell, amass Orcs X, where X is that spell's mana value.")
        .tokens,
    ).toEqual({ count: 1, power: 2, repeat: true });
    // Connive, explore, discover, cascade e seek contam como compra.
    for (const k of ['Connive', 'Explore', 'Discover', 'Cascade', 'Seek'])
      expect(f('', { keywords: [k] }).draw, k).toBe(true);
    // Melee: +1 ao atacar.
    expect(f('Melee', { keywords: ['Melee'] }).attackPump).toBe(1);
    // Habilidade de virar que compra (Loran) e constellation que compra.
    expect(f('{T}: You and target opponent each draw a card.').draw).toBe(true);
    expect(f('Constellation — Whenever an enchantment you control enters, draw a card.').draw).toBe(
      true,
    );
    // Mana igual ao maior poder (Selvala, Marwyn) e Kinnan.
    expect(
      f(
        '{G}, {T}: Add X mana in any combination of colors, where X is the greatest power among creatures you control.',
      ).dynamicMana,
    ).toBe('power');
    expect(f("{T}: Add an amount of {G} equal to Marwyn's power.").dynamicMana).toBe('power');
    expect(
      f(
        'Whenever you tap a nonland permanent for mana, add one mana of any type that permanent produced.',
      ).manaBoost,
    ).toBe(true);
    // Xenagos: +X/+X igual ao poder, a cada combate.
    expect(
      f(
        "At the beginning of combat on your turn, another target creature you control gains haste and gets +X/+X until end of turn, where X is that creature's power.",
      ).combatDouble,
    ).toBe(true);
  });

  it('Yuriko, marcadores no próprio nome (Baylen) e bônus de equipamento por quantidade', () => {
    const f = (name: string, oracleText: string, typeLine = 'Legendary Creature') =>
      cardFeatures({ name, cmc: 3, typeLine, oracleText });
    expect(
      f(
        "Yuriko, the Tiger's Shadow",
        "Whenever a Ninja you control deals combat damage to a player, reveal the top card of your library and put that card into your hand. Each opponent loses life equal to that card's mana value.",
      ).revealDrain,
    ).toBe('ninja');
    expect(
      f(
        'Baylen, the Haymaker',
        'Tap four untapped tokens you control: Put three +1/+1 counters on Baylen. It gains trample until end of turn.',
      ).counters,
    ).toBe('one');
    const gear = (oracleText: string) => f('Gear', oracleText, 'Artifact — Equipment');
    expect(
      gear('Equipped creature gets +1/+1 for each land you control.\nEquip {7}').attachBonus,
    ).toBe(5);
    expect(
      gear('Equipped creature gets +1/+1 for each color among permanents you control.').attachBonus,
    ).toBe(3);
    expect(
      gear(
        "Equipped creature has base power and toughness 7/7 and can't be blocked by creatures with power 2 or less.",
      ).attachBonus,
    ).toBe(4);
    expect(gear('Equipped creature has double strike.\nEquip {2}').equippedDoubleStrike).toBe(true);
  });

  it('virar e desvirar permanentes, atordoar e tomar o controle para atacar (texto real)', () => {
    const f = (oracleText: string, typeLine = 'Legendary Creature') =>
      cardFeatures({ name: 'X', cmc: 3, typeLine, oracleText });
    // Virar os bloqueadores abre caminho (Sleep, Donatello).
    expect(
      f(
        "Tap all creatures target player controls. Those creatures don't untap during that player's next untap step.",
        'Sorcery',
      ).tapsBlockers,
    ).toBe(true);
    expect(
      f(
        'When Donatello enters, tap up to three target creatures your opponents control. Put a stun counter on each of them.',
      ).tapsBlockers,
    ).toBe(true);
    expect(
      f('Whenever this creature attacks, tap target creature defending player controls.')
        .tapsBlockers,
    ).toBe(false);
    // Atordoar por muito tempo conta como resposta; virar por um turno, não.
    expect(
      f(
        "When Spider-Woman enters, tap target creature an opponent controls. That creature can't become untapped for as long as you control Spider-Woman.",
      ).answers,
    ).toContain('creature');
    expect(
      f(
        "When T'Pol enters, tap target creature an opponent controls and put two stun counters on it.",
      ).answers,
    ).toContain('creature');
    expect(
      f('Whenever this creature attacks, tap target creature defending player controls.').answers,
    ).not.toContain('creature');
    // Desvirar terrenos ou permanentes é mana a mais.
    expect(
      f('{T}: Untap all Forests and all green creatures. Activate only once each turn.').ramp,
    ).toBe(true);
    expect(f('{T}: Untap another target permanent.').ramp).toBe(true);
    expect(
      f("Untap all permanents you control during each other player's untap step.", 'Creature').ramp,
    ).toBe(true);
    // Edea: a cada combate, uma criatura do oponente ataca do nosso lado.
    expect(
      f(
        'At the beginning of combat on your turn, gain control of target creature an opponent controls until end of turn. Untap that creature. It gains haste until end of turn.',
      ).stealAttacker,
    ).toBe(true);
  });

  it('poder variável, gatilhos de morte em dobro e vínculo dado ao time (texto real)', () => {
    const f = (name: string, oracleText: string) =>
      cardFeatures({
        name,
        cmc: 3,
        typeLine: 'Legendary Creature',
        oracleText,
        power: '*',
        toughness: '4',
      });
    expect(
      f('Adeline', "Adeline's power is equal to the number of creatures you control.").dynamicPower,
    ).toEqual({ count: 'creature', per: 1, plus: 0 });
    expect(
      f('Lumra', "Lumra's power and toughness are each equal to the number of lands you control.")
        .dynamicPower,
    ).toEqual({ count: 'land', per: 1, plus: 0 });
    expect(
      f('Krang', 'Krang gets +1/+0 for each other artifact you control.').dynamicPower,
    ).toEqual({ count: 'artifact', per: 1, plus: 0 });
    expect(
      f('Elf Lord', 'This creature gets +1/+1 for each other Elves you control.').dynamicPower
        ?.count,
    ).toBe('elf');
    expect(
      f(
        'Karn',
        "Karn's power and toughness are each equal to the greatest mana value among artifacts you control.",
      ).dynamicPower,
    ).toEqual({ count: null, per: 0, plus: 3 });
    // Equipamento fica com attachBonus.
    expect(
      cardFeatures({
        name: 'B',
        cmc: 3,
        typeLine: 'Artifact — Equipment',
        oracleText: 'Equipped creature gets +1/+1 for each land you control.',
      }).dynamicPower,
    ).toBeNull();
    expect(
      f(
        'Teysa',
        'If a creature dying causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.\nCreature tokens you control have vigilance and lifelink.',
      ),
    ).toMatchObject({ deathDouble: true, repeatLifegain: true });
  });

  it('cavar o topo, conjurar de graça e tomar o controle de vez (texto real)', () => {
    const f = (oracleText: string, typeLine = 'Legendary Creature') =>
      cardFeatures({ name: 'X', cmc: 3, typeLine, oracleText });
    expect(
      f(
        'When Astor enters, look at the top seven cards of your library. You may reveal an Equipment or Vehicle card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.',
      ).draw,
    ).toBe(true);
    expect(
      f(
        'Once during each of your turns, you may cast an instant or sorcery spell from your hand without paying its mana cost.',
      ).ramp,
    ).toBe(true);
    expect(f('{U}{U}, {T}: Gain control of target legendary permanent.').answers).toContain(
      'creature',
    );
    expect(f('{3}{U}: Gain control of target artifact.').answers).toContain('artifact');
    // Até o fim do turno é ataque emprestado, não resposta.
    expect(
      f(
        'When this enters, gain control of target creature until end of turn. Untap it. It gains haste until end of turn.',
      ).answers,
    ).not.toContain('creature');
  });

  it('além das lendárias: encantamentos, artefatos e planeswalkers (texto real, sem tags)', () => {
    const f = (oracleText: string, typeLine: string) =>
      cardFeatures({ name: 'X', cmc: 3, typeLine, oracleText });
    // Motores de compra.
    expect(
      f(
        'Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.',
        'Enchantment',
      ).draw,
    ).toBe(true);
    expect(
      f('At the beginning of your upkeep, you draw a card and lose 1 life.', 'Enchantment').draw,
    ).toBe(true);
    expect(
      f(
        'Equipped creature gets +1/-1.\nWhenever equipped creature dies, draw two cards.\nEquip {1}',
        'Artifact — Equipment',
      ).draw,
    ).toBe(true);
    // Remoção sem "destruir".
    expect(
      f(
        'Whenever a creature you control dies, each other player sacrifices a creature of their choice.',
        'Enchantment',
      ).answers,
    ).toContain('creature');
    expect(
      f(
        'When this enchantment enters, for each opponent, exile up to one target nonland permanent that player controls until this enchantment leaves the battlefield.',
        'Enchantment',
      ).answers,
    ).toContain('creature');
    expect(
      f(
        'Enchant creature, land, or planeswalker\nEnchanted permanent is a colorless land with "{T}: Add {C}" and loses all other card types and abilities.',
        'Enchantment — Aura',
      ).answers,
    ).toContain('creature');
    expect(f('Lightning Bolt deals 3 damage to any target.', 'Instant').answers).toContain(
      'creature',
    );
    // Omniscience e Animate Dead.
    expect(
      f('You may cast spells from your hand without paying their mana costs.', 'Enchantment').ramp,
    ).toBe(true);
    expect(
      f(
        'Enchant creature card in a graveyard\nReturn enchanted creature card to the battlefield under your control and attach this Aura to it.',
        'Enchantment — Aura',
      ).recursion,
    ).toBe(true);
    // Planeswalker: "+N:" e "0:" repetem todo turno (como {T}); "−N:" vale uma vez.
    expect(
      f(
        '+1: Create three 1/1 white Soldier creature tokens.\n−3: Destroy all creatures with power 4 or greater.',
        'Legendary Planeswalker — Elspeth',
      ).tokens,
    ).toEqual({ count: 3, power: 1, repeat: true });
    expect(
      f(
        '0: Draw three cards, then put two cards from your hand on top of your library in any order.',
        'Legendary Planeswalker — Jace',
      ).draw,
    ).toBe(true);
    expect(
      f('−3: Create three 1/1 white Soldier creature tokens.', 'Legendary Planeswalker — X').tokens
        ?.repeat,
    ).toBe(false);
  });

  it('respostas pelo texto, sem tags: alvo certo, "permanente", sobrecarga e falsos positivos', () => {
    const f = (oracleText: string, typeLine = 'Instant', keywords: string[] = []) =>
      cardFeatures({ name: 'X', cmc: 3, typeLine, oracleText, keywords }).answers;
    // "Target permanent" vale para criatura, artefato e encantamento.
    expect(
      f('Destroy target permanent. Its controller creates a 3/3 green Beast creature token.'),
    ).toEqual(expect.arrayContaining(['creature', 'artifact', 'enchantment']));
    expect(
      f(
        'The owner of target permanent shuffles it into their library, then reveals the top card of their library.',
      ),
    ).toContain('creature');
    expect(
      f("Return target nonland permanent you don't control to its owner's hand.", 'Instant', [
        'Overload',
      ]),
    ).toEqual(expect.arrayContaining(['creature', 'wide']));
    // Varrer: sobrecarga e -X/-X para todas.
    expect(f("Destroy target artifact you don't control.", 'Sorcery', ['Overload'])).toEqual(
      expect.arrayContaining(['artifact', 'wide']),
    );
    expect(
      f(
        'As an additional cost to cast this spell, pay X life.\nAll creatures get -X/-X until end of turn.',
        'Sorcery',
      ),
    ).toContain('wide');
    // Falsos positivos de antes: devolver carta do cemitério, "each creature" em pillowfort,
    // descarte como custo.
    expect(
      f(
        'When this creature enters, you may return target card from your graveyard to your hand.',
        'Creature',
      ),
    ).toEqual([]);
    expect(
      f(
        "Creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you.",
        'Enchantment',
      ),
    ).toEqual([]);
    expect(
      f('As an additional cost to cast this spell, discard a card.\nDraw two cards.', 'Sorcery'),
    ).toEqual([]);
    // Descarte do oponente conta.
    expect(
      f(
        'Target opponent reveals their hand. You choose a nonland card from it. That player discards that card.',
        'Sorcery',
      ),
    ).toContain('stack');
    // Compra de uma vez, recursão e ramp por tipo de terreno.
    expect(
      cardFeatures({
        name: 'B',
        cmc: 1,
        typeLine: 'Instant',
        oracleText:
          'Draw three cards, then put two cards from your hand on top of your library in any order.',
      }).draw,
    ).toBe(true);
    expect(
      cardFeatures({
        name: 'S',
        cmc: 6,
        typeLine: 'Creature',
        oracleText:
          'Whenever this creature enters or attacks, you may return target permanent card with mana value 3 or less from your graveyard to the battlefield.',
      }).recursion,
    ).toBe(true);
    expect(
      cardFeatures({
        name: 'F',
        cmc: 2,
        typeLine: 'Sorcery',
        oracleText:
          'Search your library for a basic Forest card, put it onto the battlefield tapped, then shuffle.',
      }).ramp,
    ).toBe(true);
  });

  it('proteção, recursão, dano e saída de sacrifício pelo texto (concordância, 2ª rodada)', () => {
    const f = (oracleText: string, typeLine = 'Instant', keywords: string[] = []) =>
      cardFeatures({ name: 'X', cmc: 2, typeLine, oracleText, keywords });
    // Proteção: Greaves, piscar, sair de fase, voltar quando morre, umbra, redirecionar.
    expect(
      f('Equipped creature has haste and shroud.\nEquip {0}', 'Artifact — Equipment')
        .protectsEngine,
    ).toBe(true);
    expect(
      f(
        "Exile target creature you control, then return it to the battlefield under its owner's control.",
      ).protectsEngine,
    ).toBe(true);
    expect(f('Target creature you control phases out.').protectsEngine).toBe(true);
    expect(
      f(
        'Until end of turn, target creature gains "When this creature dies, return it to the battlefield tapped under its owner\'s control."',
      ).protectsEngine,
    ).toBe(true);
    expect(
      f('Enchant creature\nEnchanted creature gets +2/+0 and has trample.', 'Enchantment — Aura', [
        'Umbra armor',
      ]).protectsEngine,
    ).toBe(true);
    expect(
      f(
        '{2}, {T}: Change the target of target spell or ability to this creature.',
        'Artifact Creature',
      ).protectsEngine,
    ).toBe(true);
    // Recursão: conjurar do cemitério dado, topo do grimório, grimório e/ou cemitério.
    expect(f('Each nonland card in your graveyard has escape.', 'Enchantment').recursion).toBe(
      true,
    );
    expect(
      f(
        'When this creature enters, target instant or sorcery card in your graveyard gains flashback until end of turn.',
        'Creature',
      ).recursion,
    ).toBe(true);
    expect(
      f('{2}, {T}: Put target artifact card from your graveyard on top of your library.', 'Land')
        .recursion,
    ).toBe(true);
    expect(
      f(
        'Search your library and/or graveyard for a creature card with mana value X or less and put it onto the battlefield.',
        'Sorcery',
      ).recursion,
    ).toBe(true);
    // Dano direto: "dano igual ao poder a qualquer alvo".
    expect(
      f(
        "As an additional cost to cast this spell, sacrifice a creature.\nFling deals damage equal to the sacrificed creature's power to any target.",
      ).damage,
    ).toContain('direct');
    // Saída: quantidade e plural ("sacrifique duas outras criaturas").
    expect(
      f(
        '{T}, Sacrifice two other creatures: Any number of target players each lose 2 life and sacrifice a creature.',
        'Creature',
      ).sacOutlet,
    ).toBe(true);
  });

  it('ramp e evasão pelo texto (concordância, 3ª rodada)', () => {
    const f = (oracleText: string, typeLine = 'Sorcery') =>
      cardFeatures({ name: 'X', cmc: 2, typeLine, oracleText });
    expect(f('You may play an additional land this turn.\nDraw a card.').ramp).toBe(true);
    expect(
      f('Whenever an Island is tapped for mana, its controller adds an additional {U}.', 'Instant')
        .ramp,
    ).toBe(true);
    expect(
      f('You may put a land card from your hand onto the battlefield.', 'Enchantment').ramp,
    ).toBe(true);
    expect(f('Return all land cards from your graveyard to the battlefield tapped.').ramp).toBe(
      true,
    );
    expect(
      f(
        '{T}: Add an amount of {G} equal to the greatest power among creatures you control.',
        'Creature',
      ).ramp,
    ).toBe(true);
    // Fichas voadoras e "não podem bloquear criaturas com…".
    expect(
      f(
        'At the beginning of your upkeep, you lose 1 life and create a 1/1 black Faerie Rogue creature token with flying.',
        'Enchantment',
      ).grantsEvasion,
    ).toBe(true);
    expect(
      f(
        "Creatures your opponents control can't block creatures with power equal to or less than this creature's power.",
        'Creature',
      ).tapsBlockers,
    ).toBe(true);
  });

  it('compra e tutor pelo texto (concordância, 4ª rodada)', () => {
    const f = (oracleText: string, typeLine = 'Sorcery') =>
      cardFeatures({ name: 'X', cmc: 2, typeLine, oracleText });
    // Compra.
    expect(f('Target player draws two cards and loses 2 life.').draw).toBe(true);
    expect(f('Each player discards their hand, then draws seven cards.').draw).toBe(true);
    expect(f('Draw cards equal to the greatest power among creatures you control.').draw).toBe(
      true,
    );
    expect(
      f(
        'Reveal the top five cards of your library. An opponent separates those cards into two piles. Put one pile into your hand and the other into your graveyard.',
        'Instant',
      ).draw,
    ).toBe(true);
    expect(
      f('You may play lands and cast spells from the top of your library.', 'Legendary Enchantment')
        .draw,
    ).toBe(true);
    // Não é compra: o oponente compra; busca de terreno básico para a mão.
    expect(f('Target opponent draws a card.').draw).toBe(false);
    expect(
      f(
        'Search your library for up to two basic land cards, reveal them, put one onto the battlefield tapped and the other into your hand, then shuffle.',
      ).draw,
    ).toBe(false);
    // Tutor: quantidades, terreno específico e cemitério; terreno básico não.
    expect(
      f('Search your library for up to four cards with different names and reveal them.', 'Instant')
        .tutor,
    ).toBe(true);
    expect(
      f(
        '{2}, {T}, Sacrifice this artifact: Search your library for a land card, reveal it, put it into your hand, then shuffle.',
        'Artifact',
      ).tutor,
    ).toBe(true);
    expect(
      f(
        'Search your library for up to three creature cards and put them into your graveyard. Then shuffle.',
        'Instant',
      ).tutor,
    ).toBe(true);
    expect(
      f(
        'Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.',
      ).tutor,
    ).toBe(false);
  });

  it('varrer o campo e ódio ao cemitério pelo texto (concordância, 5ª rodada)', () => {
    const f = (oracleText: string, typeLine = 'Sorcery', keywords: string[] = []) =>
      cardFeatures({ name: 'X', cmc: 4, typeLine, oracleText, keywords }).answers;
    expect(f("Return all attacking creatures to their owner's hand.", 'Instant')).toContain('wide');
    expect(
      f(
        'When this creature enters, creatures your opponents control get -2/-2 until end of turn.',
        'Creature',
      ),
    ).toContain('wide');
    expect(f('Each player sacrifices all colored permanents they control.')).toContain('wide');
    expect(
      f('This spell deals 2 damage to each opponent and each creature they control.', 'Instant'),
    ).toContain('wide');
    // Não varre: exilar cemitérios; sobrecarga sem remoção.
    expect(f('{T}, Sacrifice this land: Exile all graveyards.', 'Land')).not.toContain('wide');
    expect(
      f("Exile target card that's an instant or sorcery from your graveyard.", 'Sorcery', [
        'Overload',
      ]),
    ).not.toContain('wide');
    // Ódio ao cemitério.
    expect(
      f(
        "If a card would be put into an opponent's graveyard from anywhere, instead exile it with a void counter on it.",
        'Creature',
      ),
    ).toContain('graveyard');
    expect(
      f(
        '{B}, {T}: Exile target creature card from a graveyard. Each opponent loses 2 life.',
        'Creature',
      ),
    ).toContain('graveyard');
  });

  it('ninjutsu, commander ninjutsu e sneak; ganho de vida por vínculo dado e Comida', () => {
    const f = (oracleText: string, typeLine = 'Creature — Ninja') =>
      cardFeatures({ name: 'X', cmc: 5, typeLine, oracleText });
    expect(
      f(
        'Ninjutsu {2}{U}{B} ({2}{U}{B}, Return an unblocked attacker you control to hand: Put this card onto the battlefield from your hand tapped and attacking.)',
      ).swapCost,
    ).toEqual({ kind: 'ninjutsu', cost: '{2}{U}{B}' });
    expect(
      f(
        'Commander ninjutsu {U}{B}\nWhenever a Ninja you control deals combat damage to a player, draw a card.',
      ).swapCost,
    ).toEqual({ kind: 'ninjutsu', cost: '{U}{B}' });
    expect(
      f(
        'Sneak {1}{B} (You may cast this spell for {1}{B} if you also return an unblocked attacker you control to hand during the declare blockers step.)\nSearch your library for a card, put that card into your hand, then shuffle.',
        'Sorcery',
      ).swapCost,
    ).toEqual({ kind: 'sneak', cost: '{1}{B}' });
    expect(f('Flying').swapCost).toBeNull();
    // Ganho de vida.
    expect(
      f('Equipped creature has deathtouch and lifelink.\nEquip {2}', 'Artifact — Equipment')
        .lifeDefense,
    ).toContain('lifegain');
    expect(
      f('Whenever this creature enters or attacks, create a Food token.').lifeDefense,
    ).toContain('lifegain');
  });

  it('dobrar gatilhos de entrada e criaturas como fonte de mana (texto real)', () => {
    const f = (oracleText: string, typeLine = 'Artifact') =>
      cardFeatures({ name: 'X', cmc: 4, typeLine, oracleText });
    expect(
      f(
        'If an artifact or creature entering the battlefield causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.',
      ).etbDouble,
    ).toBe(true);
    expect(
      f(
        'If a permanent entering causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.',
        'Legendary Creature',
      ).etbDouble,
    ).toBe(true);
    expect(
      f(
        'If a creature dying causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.',
        'Legendary Creature',
      ).etbDouble,
    ).toBe(false);
    expect(
      f('Creatures you control have "{T}: Add one mana of any color."', 'Enchantment'),
    ).toMatchObject({ creatureMana: 'creatures', ramp: true });
    expect(
      f('Tokens you control have "{T}: Add {G}."\nChoose a Background', 'Legendary Creature')
        .creatureMana,
    ).toBe('tokens');
    // Urza (texto real): artefatos que não dão mana viram fonte de {U}.
    expect(
      f(
        'When Urza, Lord High Artificer enters, create a 0/0 colorless Construct artifact creature token with "This token gets +1/+1 for each artifact you control."\nTap an untapped artifact you control: Add {U}.\n{5}: Shuffle your library, then exile the top card. Until end of turn, you may play that card without paying its mana cost.',
        'Legendary Creature — Human Artificer',
      ).artifactMana,
    ).toBe('U');
    expect(f('{T}: Add {C}{C}.', 'Artifact').artifactMana).toBeNull();
  });

  it('redutores de custo (texto real): de quais mágicas e quanto; nunca os dos oponentes', () => {
    const r = (oracleText: string, typeLine = 'Creature') =>
      cardFeatures({ name: 'X', cmc: 2, typeLine, oracleText }).costReduction;
    expect(
      r(
        'Instant and sorcery spells you cast cost {1} less to cast.\n{T}: Copy target instant or sorcery spell you control. You may choose new targets for the copy.',
      ),
    ).toEqual({ amount: 1, types: ['instant', 'sorcery'], minPower: 0 });
    expect(
      r(
        'Creature spells you cast with power 4 or greater cost {2} less to cast.\nWhenever Goreclaw, Terror of Qal Sisma attacks, each creature you control with power 4 or greater gets +1/+1 and gains trample until end of turn.',
      ),
    ).toEqual({ amount: 2, types: ['creature'], minPower: 4 });
    expect(r('Spells cost {1} less to cast.', 'Artifact')).toEqual({
      amount: 1,
      types: [],
      minPower: 0,
    });
    expect(r('Noncreature spells your opponents cast cost {1} more to cast.')).toBeNull();
    expect(r('Spells your opponents cast that target Lady cost {2} more to cast.')).toBeNull();
    expect(
      r('This spell costs {1} less to cast for each creature you control.\nTrample'),
    ).toBeNull();
  });

  it('compra ao conjurar (texto real): tipo, quantas, só a primeira', () => {
    const d = (oracleText: string) =>
      cardFeatures({ name: 'X', cmc: 4, typeLine: 'Creature', oracleText }).castDraw;
    expect(d('Whenever you cast a creature spell, draw a card.')).toEqual({
      types: ['creature'],
      amount: 1,
      firstOnly: false,
    });
    expect(
      d('Magecraft — Whenever you cast or copy an instant or sorcery spell, draw a card.'),
    ).toEqual({ types: ['instant', 'sorcery'], amount: 1, firstOnly: false });
    expect(
      d(
        'Whenever you cast a historic spell, draw a card. (Artifacts, legendaries, and Sagas are historic.)',
      )?.types,
    ).toEqual(['artifact', 'legendary', 'saga']);
    expect(
      d('Whenever you cast an Aura, Equipment, or Vehicle spell, draw a card.')?.types,
    ).toEqual(['aura', 'equipment', 'vehicle']);
    expect(
      d('Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.'),
    ).toBeNull();
  });

  it('compra quando criatura entra (texto real): poder mínimo, só as que não são ficha, só as suas', () => {
    const d = (oracleText: string, typeLine = 'Enchantment') =>
      cardFeatures({ name: 'X', cmc: 4, typeLine, oracleText }).enterDraw;
    expect(
      d(
        'Whenever another creature you control with power 3 or greater enters, you may draw a card.',
        'Creature — Wolf',
      ),
    ).toEqual({ minPower: 3, nontoken: false });
    expect(
      d(
        "Whenever a nontoken creature you control enters, if it doesn't have the same name as another creature you control or a creature card in your graveyard, draw a card.",
      ),
    ).toEqual({ minPower: 0, nontoken: true });
    expect(
      d('Whenever a creature you control with power 3 or greater enters, you may draw a card.'),
    ).toEqual({ minPower: 3, nontoken: false });
    expect(
      d(
        "Whenever a creature enters the battlefield under an opponent's control, you may draw a card.",
      ),
    ).toBeNull();
  });

  it('Spirit Guide (texto real) é um ritual de 1; a criatura que dá mana virando não', () => {
    const r = (oracleText: string) =>
      cardFeatures({
        name: 'X',
        cmc: 3,
        typeLine: 'Creature — Elf Spirit',
        oracleText,
        power: '2',
        toughness: '2',
      }).ritualMana;
    expect(r('Exile this card from your hand: Add {G}.')).toBe(1);
    expect(r('{T}: Add {G}.')).toBe(0);
  });

  it('evasão para o combate contra a mesa (texto real): time, equipada e fichas', () => {
    const f = (oracleText: string, typeLine: string) =>
      cardFeatures({ name: 'X', cmc: 3, typeLine, oracleText });
    expect(
      f('Other creatures you control have trample.', 'Legendary Creature — Human').teamEvasion,
    ).toBe(true);
    expect(
      f("Equipped creature can't be blocked and has shroud.\nEquip {2}", 'Artifact — Equipment')
        .attachEvasion,
    ).toBe(true);
    expect(
      f(
        'At the beginning of your upkeep, create a 1/1 black Faerie Rogue creature token with flying. You lose 1 life.',
        'Tribal Enchantment — Faerie',
      ).evasiveTokens,
    ).toBe(true);
    expect(f('Create two 1/1 white Soldier creature tokens.', 'Sorcery').evasiveTokens).toBe(false);
  });

  it('custo alternativo sem mana conta como barata (texto real)', () => {
    const cheap = (cmc: number, typeLine: string, oracleText: string) =>
      cardFeatures({ name: 'X', cmc, typeLine, oracleText }).cheap;
    expect(
      cheap(
        5,
        'Instant',
        "You may pay 1 life and exile a blue card from your hand rather than pay this spell's mana cost.\nCounter target spell.",
      ),
    ).toBe(true);
    expect(
      cheap(
        3,
        'Instant',
        'If you control a commander, you may cast this spell without paying its mana cost.\nCounter target noncreature spell.',
      ),
    ).toBe(true);
    expect(
      cheap(
        5,
        'Creature — Elemental Incarnation',
        "Flash\nLifelink\nWhen Solitude enters, exile up to one other target creature. That creature's controller gains life equal to its power.\nEvoke—Exile a white card from your hand.",
      ),
    ).toBe(true);
    expect(cheap(3, 'Instant', 'Counter target spell.')).toBe(false);
  });

  it('lendárias populares que o modelo não lia (texto real)', () => {
    const f = (oracleText: string, typeLine = 'Legendary Creature') =>
      cardFeatures({ name: 'X', cmc: 3, typeLine, oracleText, power: '2', toughness: '2' });
    expect(
      f(
        'If a creature attacking causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.',
      ).attackDouble,
    ).toBe(true);
    expect(
      f(
        'Whenever a commander you control deals combat damage to an opponent, it deals that much damage to each other opponent.\nPartner',
      ).commanderSplash,
    ).toBe(true);
    expect(
      f(
        'If you would put one or more counters on a creature or planeswalker you control or on yourself, put that many plus one of each of those kinds of counters on that permanent or player instead.\nChoose a Background',
      ).counterBoost,
    ).toBe(true);
    expect(
      f(
        'Landfall — Whenever a land you control enters, you may have target player lose 3 life. If you do, put three +1/+1 counters on Ob Nixilis, the Fallen.',
      ).landfall,
    ).toEqual({ damageEach: 3, grow: 3, draw: false, mana: 0 });
    expect(
      f("Creatures you control with power or toughness 1 or less can't be blocked.").grantsEvasion,
    ).toBe(true);
    expect(
      f(
        "Indestructible\n{1}{U}: Target creature you control can't be blocked this turn.",
        'Legendary Enchantment Creature — God',
      ).grantsEvasion,
    ).toBe(true);
  });

  it('moer o oponente: quanto, em quem, quando repete; Bruvac e Mindcrank (texto real)', () => {
    const f = (oracleText: string, typeLine = 'Creature') =>
      cardFeatures({ name: 'X', cmc: 2, typeLine, oracleText });
    expect(
      f('Landfall — Whenever a land you control enters, each opponent mills three cards.'),
    ).toMatchObject({ mill: { amount: 3, each: true, per: 'land' }, damage: ['mill'] });
    expect(f('Target player mills half their library, rounded down.', 'Sorcery').mill).toEqual({
      amount: 40,
      each: false,
      per: null,
    });
    expect(
      f('Whenever another permanent you control enters, each opponent mills a card.', 'Artifact')
        .mill,
    ).toEqual({ amount: 1, each: true, per: 'enter' });
    expect(
      f('If an opponent would mill one or more cards, they mill twice that many cards instead.')
        .millBoost,
    ).toBe('double');
    expect(
      f('Whenever an opponent loses life, that player mills that many cards.', 'Artifact')
        .millBoost,
    ).toBe('fromDamage');
    // Moer a si mesmo não é moer o oponente.
    expect(f('When this creature enters, mill three cards.')).toMatchObject({
      mill: null,
      selfMill: true,
    });
  });

  it('monarca, iniciativa e provocar (texto real)', () => {
    const f = (oracleText: string, typeLine = 'Creature') =>
      cardFeatures({ name: 'X', cmc: 4, typeLine, oracleText });
    expect(
      f(
        'When this creature enters, you become the monarch.\nWhen this creature enters, exile target creature an opponent controls until an opponent becomes the monarch.',
      ),
    ).toMatchObject({ monarch: true, draw: true });
    expect(f('When this creature enters, you take the initiative.')).toMatchObject({
      monarch: true,
      draw: true,
    });
    expect(
      f(
        "Whenever a creature you control deals combat damage to a player, choose one —\n• Goad target creature that player controls.\n• Exile the top card of that player's library.",
        'Legendary Creature',
      ).goad,
    ).toEqual({ repeat: true, all: false });
    expect(f("Goad all creatures you don't control.", 'Sorcery')).toMatchObject({
      goad: { repeat: false, all: true },
      lifeDefense: expect.arrayContaining(['pillowfort']),
    });
    expect(f('Flying').goad).toBeNull();
  });

  it('dobrar gatilhos de lendárias ou do tipo escolhido; Black Market (texto real)', () => {
    const f = (oracleText: string, typeLine = 'Legendary Enchantment') =>
      cardFeatures({ name: 'X', cmc: 3, typeLine, oracleText });
    expect(
      f(
        'When Annie Joins Up enters, it deals 5 damage to target creature or planeswalker an opponent controls.\nIf a triggered ability of a legendary creature you control triggers, that ability triggers an additional time.',
      ).triggerDouble,
    ).toBe('legendary');
    expect(
      f(
        'As this artifact enters, choose a creature type.\nIf a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.',
        'Legendary Artifact',
      ).triggerDouble,
    ).toBe('creature');
    expect(
      f(
        'Whenever a creature dies, put a charge counter on this enchantment.\nAt the beginning of your first main phase, add {B} for each charge counter on this enchantment.',
        'Enchantment',
      ),
    ).toMatchObject({ deathMana: true, triggerDouble: null });
  });
});

describe('lendárias populares em branco, segunda leva (texto real)', () => {
  const f = (oracleText: string, typeLine = 'Legendary Creature') =>
    cardFeatures({ name: 'X', cmc: 4, typeLine, oracleText, power: '2', toughness: '2' });
  it('Emry conjura artefatos do cemitério (recursão)', () => {
    expect(
      f(
        'Affinity for artifacts\nWhen Emry enters, mill four cards.\n{T}: Choose target artifact card in your graveyard. You may cast that card this turn.',
      ).recursion,
    ).toBe(true);
  });
  it('Ulamog exila 20 cartas do grimório a cada ataque (moer)', () => {
    expect(
      f(
        'Indestructible\nWhenever Ulamog attacks, defending player exiles the top twenty cards of their library.',
      ).mill,
    ).toEqual({ amount: 20, each: false, per: 'turn' });
  });
  it('Jin-Gitaxias copia a mágica (lista com vírgula antes do "or")', () => {
    expect(
      f(
        'Whenever you cast an artifact, instant, or sorcery spell, copy that spell. You may choose new targets for the copy. This ability triggers only once each turn.',
      ).spellCopy,
    ).toBe(true);
  });
  it('Delney dobra os gatilhos das criaturas de poder até 2', () => {
    expect(
      f(
        'If a triggered ability of a creature you control with power 2 or less triggers, that ability triggers an additional time.',
      ).triggerDouble,
    ).toBe('small');
  });
  it('Thalia e Urabrask: criaturas dos oponentes entram viradas (defesa)', () => {
    expect(
      f('First strike\nCreatures and nonbasic lands your opponents control enter tapped.')
        .lifeDefense,
    ).toContain('pillowfort');
    expect(
      f('Creatures you control have haste.\nCreatures your opponents control enter tapped.')
        .lifeDefense,
    ).toContain('pillowfort');
  });
});

describe('lendárias populares em branco, terceira leva (texto real)', () => {
  const f = (oracleText: string, typeLine = 'Legendary Creature') =>
    cardFeatures({ name: 'X', cmc: 4, typeLine, oracleText, power: '2', toughness: '2' });
  it('clones que entram como cópia (Sakashima, Chameleon)', () => {
    expect(
      f(
        "You may have Sakashima enter as a copy of another creature you control, except it has Sakashima's other abilities.",
      ).copies,
    ).toEqual({ repeat: false });
    expect(
      f(
        'You may have Chameleon enter as a copy of a creature you control, except his name is Chameleon, Master of Disguise.',
      ).copies,
    ).toEqual({ repeat: false });
  });
  it('Arwen: as outras criaturas entram com marcadores (bônus de 2)', () => {
    expect(
      f(
        "Each other creature you control enters with a number of additional +1/+1 counters on it equal to Arwen's toughness.",
      ),
    ).toMatchObject({ anthem: true, anthemSize: 2 });
  });
  it('Bruenor: +2/+0 por equipamento ligado', () => {
    expect(
      f('Each creature you control gets +2/+0 for each Equipment attached to it.').equipBoost,
    ).toBe(2);
  });
  it('Halana and Alena: marcadores em outra criatura a cada combate', () => {
    expect(
      f(
        "At the beginning of combat on your turn, put X +1/+1 counters on another target creature you control, where X is Halana and Alena's power.",
      ).counters,
    ).toBe('one');
  });
  it('dano recorrente na manutenção ou na etapa final; condicional e habilidade de ficha não contam', () => {
    expect(
      f(
        "At the beginning of each opponent's upkeep, Mogis deals 2 damage to that player unless they sacrifice a creature of their choice.",
        'Legendary Enchantment Creature — God',
      ).upkeepDrain,
    ).toBe(6);
    expect(
      f('At the beginning of your end step, each opponent loses 1 life.', 'Artifact').upkeepDrain,
    ).toBe(3);
    expect(
      f(
        'At the beginning of your end step, if there are thirty or more counters among artifacts and creatures you control, this artifact deals 10 damage to each opponent.',
        'Artifact',
      ).upkeepDrain,
    ).toBe(0);
    expect(
      f(
        'At the beginning of your end step, create a tapped 0/1 black Wizard creature token with "Whenever you cast a noncreature spell, this token deals 1 damage to each opponent."',
      ).upkeepDrain,
    ).toBe(0);
  });
});

describe('lendárias populares em branco, quarta leva (texto real)', () => {
  const f = (oracleText: string, typeLine = 'Legendary Creature') =>
    cardFeatures({ name: 'X', cmc: 4, typeLine, oracleText, power: '3', toughness: '3' });
  it('Kona e Kodama põem permanentes da mão em jogo (ramp)', () => {
    expect(
      f(
        'Survival — At the beginning of your second main phase, if Kona is tapped, you may put a permanent card from your hand onto the battlefield.',
      ).ramp,
    ).toBe(true);
    expect(
      f(
        "Whenever another permanent you control enters, if it wasn't put onto the battlefield with this ability, you may put a permanent card with equal or lesser mana value from your hand onto the battlefield.",
      ).ramp,
    ).toBe(true);
  });
  it('Gonti, Tinybones e Plargg and Nassari jogam cartas do oponente (compra)', () => {
    expect(
      f(
        "When Gonti enters, look at the top four cards of target opponent's library, exile one of them face down, then put the rest on the bottom of that library in a random order. You may cast that card for as long as it remains exiled.",
      ).draw,
    ).toBe(true);
    expect(
      f(
        "Whenever Tinybones deals combat damage to a player, you may cast target nonland permanent card from that player's graveyard, and mana of any type can be spent to cast that spell.",
      ).draw,
    ).toBe(true);
    expect(
      f(
        'At the beginning of your upkeep, each player exiles cards from the top of their library until they exile a nonland card. An opponent chooses a nonland card exiled this way. You may cast up to two spells from among the other cards exiled this way without paying their mana costs.',
      ).draw,
    ).toBe(true);
  });
  it('Varragoth busca uma carta (tutor); Questing Beast tem evasão parcial', () => {
    expect(
      f(
        'Boast — {1}{B}: Target player searches their library for a card, then shuffles and puts that card on top.',
      ).tutor,
    ).toBe(true);
    expect(
      f(
        "Questing Beast can't be blocked by creatures with power 2 or less.",
        'Legendary Creature — Beast',
      ).evasive,
    ).toBe(true);
  });
  it('Gandalf dobra gatilhos de lendárias e artefatos entrando; Rionya cria cópias a cada combate', () => {
    expect(
      f(
        'If a legendary permanent or an artifact entering or leaving the battlefield causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.',
      ).etbDouble,
    ).toBe(true);
    expect(
      f(
        "At the beginning of combat on your turn, create X tokens that are copies of another target creature you control, where X is one plus the number of instant and sorcery spells you've cast this turn.",
      ).copies,
    ).toEqual({ repeat: true });
  });
});

describe('Ulamog, the Defiler (texto real)', () => {
  it('exilar metade do grimório do oponente ao conjurar conta como moer ~40, uma vez', () => {
    const f = cardFeatures({
      name: 'Ulamog, the Defiler',
      cmc: 10,
      typeLine: 'Legendary Creature — Eldrazi',
      oracleText:
        'When you cast this spell, target opponent exiles the top half of their library, rounded up.\nWard—Sacrifice two permanents.\nUlamog enters with a number of +1/+1 counters on it equal to the greatest mana value among cards in exile.',
      power: '7',
      toughness: '7',
    });
    expect(f.mill).toEqual({ amount: 40, each: false, per: null });
  });
});

describe('lendárias populares em branco, quinta leva (texto real)', () => {
  const f = (oracleText: string) =>
    cardFeatures({
      name: 'X',
      cmc: 4,
      typeLine: 'Legendary Creature',
      oracleText,
      power: '2',
      toughness: '2',
    });
  it('Mirri limita quem ataca você (defesa da vida)', () => {
    expect(
      f(
        "First strike\nWhenever Mirri attacks, each opponent can't block with more than one creature this combat.\nAs long as Mirri is tapped, no more than one creature can attack you each combat.",
      ).lifeDefense,
    ).toContain('pillowfort');
  });
  it('Toph, Earthbending Master: earthbend a cada ataque (marcadores)', () => {
    expect(
      f(
        'Landfall — Whenever a land you control enters, you get an experience counter.\nWhenever you attack, earthbend X, where X is the number of experience counters you have.',
      ).counters,
    ).toBe('one');
  });
  it('Zhulodok dá cascata às mágicas grandes (cartas a mais)', () => {
    expect(
      f(
        'Colorless spells you cast from your hand with mana value 7 or greater have "cascade, cascade."',
      ).draw,
    ).toBe(true);
  });
});

describe('contramágica: o que cobre (texto real)', () => {
  const scope = (oracleText: string) =>
    cardFeatures({ name: 'X', cmc: 2, typeLine: 'Instant', oracleText }).counterScope;
  it('ampla, só não-criatura, só criatura; e o que não é contramágica', () => {
    expect(scope('Counter target spell.')).toBe('any');
    expect(scope('Counter target noncreature spell.')).toBe('noncreature');
    expect(scope('Counter target creature spell.')).toBe('creature');
    expect(scope('Destroy target creature.')).toBeNull();
  });
});
