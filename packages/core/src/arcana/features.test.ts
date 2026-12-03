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
    expect(f('Whenever another creature enters, you gain 1 life.').repeatLifegain).toBe(true);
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
});
