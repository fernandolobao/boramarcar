/**
 * Bracket Arcana (fase 2): o que cada carta faz para os seis eixos. A base são as tags do
 * Scryfall Tagger (`arcanaTags`, `roles`); o texto de regras e as palavras-chave completam o que
 * não tem tag (dreno, multiplicadores de dano, travas, veneno…) e corrigem tags que enganam
 * (ex.: a ave do Swan Song é do oponente; quem ganha vida com Espadas é o oponente).
 */

/** O mínimo da carta que os classificadores leem (vem do cache de cartas). */
export interface ArcanaCardInput {
  name: string;
  cmc: number;
  typeLine: string;
  oracleText?: string | null;
  power?: string | null;
  toughness?: string | null;
  keywords?: readonly string[] | null;
  roles?: readonly string[] | null;
  /** `null`: tags ainda não consultadas (usa só o texto). */
  arcanaTags?: readonly string[] | null;
  /** Cores de mana que a carta gera (Scryfall `produced_mana`): terrenos que corrigem cor. */
  producedMana?: readonly string[] | null;
}

/** Tipos de ameaça que a carta responde (eixo de Interação). */
export type ArcanaAnswer = 'creature' | 'wide' | 'artifact' | 'enchantment' | 'stack' | 'graveyard';
/** Tipos de dano/vitória (eixo de Força, "alcance"). */
export type ArcanaDamage = 'combat' | 'direct' | 'drain' | 'poison' | 'mill' | 'altWin';
/** Defesa dos pontos de vida (eixo de Proteção). */
export type ArcanaLifeDefense = 'blocker' | 'lifegain' | 'fog' | 'pillowfort';

export interface CardFeatures {
  answers: ArcanaAnswer[];
  /**
   * O que a contramágica cobre quando a ameaça é conjurada: `any` ("counter target spell"),
   * `noncreature` (artefatos e encantamentos) ou `creature`. Na Interação, meia resposta a cada
   * tipo de ameaça coberto.
   */
  counterScope: 'any' | 'noncreature' | 'creature' | null;
  /** Instantânea, com Lampejo ou com "segundo dividido": responde na hora. */
  instantSpeed: boolean;
  /**
   * Custo de mana até 2, ou um custo alternativo sem mana: Force of Will ("rather than pay this
   * spell's mana cost"), Fierce Guardianship e Deadly Rollick ("if you control a commander… without
   * paying its mana cost"), Solitude (evocar exilando uma carta da mão).
   */
  cheap: boolean;
  damage: ArcanaDamage[];
  /** Poder numérico (criaturas); `null` sem poder ou com "*". */
  power: number | null;
  /** Criatura com evasão própria (voar, atropelar, ameaçar…, ou não pode ser bloqueada). */
  evasive: boolean;
  /** Dá evasão a outras criaturas (ex.: Rogue's Passage). */
  grantsEvasion: boolean;
  /**
   * Evasão para o combate contra a mesa: o time inteiro (Craterhoof, Surrak, Nylea), a criatura
   * equipada ou encantada (Whispersilk Cloak) e as fichas criadas (Bitterblossom, Talrand).
   */
  teamEvasion: boolean;
  attachEvasion: boolean;
  evasiveTokens: boolean;
  /**
   * Vira os bloqueadores ou os impede de bloquear (Sleep, Staff of Domination, "can't block"): o
   * ataque do time passa, como evasão.
   */
  tapsBlockers: boolean;
  /** Toma o controle de uma criatura do oponente a cada combate, desvirada e com ímpeto (Edea). */
  stealAttacker: boolean;
  /**
   * Poder que cresce com o que está em jogo: "+N para cada X que você controla" (`per`, `count` = o
   * tipo, no singular), "poder igual ao número de X" e um valor fixo estimado (`plus`: "maior
   * custo entre os artefatos" ≈ 3).
   */
  dynamicPower: { count: string | null; per: number; plus: number } | null;
  /**
   * Ninjutsu, commander ninjutsu e Sneak: um custo alternativo pago devolvendo à mão um atacante
   * não bloqueado (na partida solo, qualquer atacante). A criatura entra atacando; a mágica com
   * Sneak sai mais barata no combate. Custo em símbolos (`{1}{B}`).
   */
  swapCost: { kind: 'ninjutsu' | 'sneak'; cost: string } | null;
  /** Gatilhos de entrada disparam de novo (Panharmonicon, Yarok). */
  etbDouble: boolean;
  /**
   * Criaturas (ou só as fichas) viram fonte de mana: Cryptolith Rite ("creatures you control have
   * '{T}: Add…'"), Jaheira ("tokens you control have…").
   */
  creatureMana: 'creatures' | 'tokens' | null;
  /**
   * Artefatos que não dão mana viram fonte (Urza, Lord High Artificer: "tap an untapped artifact
   * you control: add {U}"). Cor da mana gerada.
   */
  artifactMana: string | null;
  /**
   * Redutor de custo em jogo ("creature spells you cast cost {1} less", Goblin Electromancer,
   * Helm of Awakening): quanto desconta e de quais mágicas (`types`: palavras do tipo, com "non"
   * para exclusão; vazio = todas; `minPower`: "with power 4 or greater").
   */
  costReduction: { amount: number; types: string[]; minPower: number } | null;
  /**
   * Compra ao conjurar (Beast Whisperer, Archmage Emeritus, Jhoira, Sram): cartas por mágica do
   * tipo indicado (`types` como em `costReduction`); `firstOnly`: só a primeira do turno.
   */
  castDraw: { types: string[]; amount: number; firstOnly: boolean } | null;
  /**
   * Compra quando uma criatura sua entra (Guardian Project, Garruk's Packleader, Elemental Bond,
   * The Great Henge): poder mínimo e se só as que não são ficha.
   */
  enterDraw: { minPower: number; nontoken: boolean } | null;
  /**
   * Moer o oponente: quantas cartas (`amount`; "metade do grimório" ≈ 40), se em cada oponente
   * (`each`) ou num só, e quando repete (`per`: a cada turno, por terreno que entra, por permanente
   * que entra; `null` = uma vez, ao conjurar).
   */
  mill: { amount: number; each: boolean; per: 'turn' | 'land' | 'enter' | null } | null;
  /** Mói o dobro (Bruvac) ou o dano também mói (Mindcrank). */
  millBoost: 'double' | 'fromDamage' | null;
  /**
   * Monarca ou iniciativa: um estado do jogo (vale depois que a carta resolve) que dá uma compra a
   * mais por turno (o monarca compra no fim do turno; a iniciativa explora a Masmorra).
   */
  monarch: boolean;
  /**
   * Provocar (goad): as criaturas provocadas atacam outro jogador. `repeat` = de novo a cada
   * turno (gatilho); `all` = todas as criaturas dos oponentes de uma vez (Disrupt Decorum).
   */
  goad: { repeat: boolean; all: boolean } | null;
  /**
   * Gatilhos de um tipo de fonte disparam de novo: das lendárias (Annie Joins Up) ou das criaturas
   * do tipo escolhido (Roaming Throne; aproximado como todas as criaturas).
   */
  /** `small`: criaturas suas de poder até 2 (Delney). */
  triggerDouble: 'legendary' | 'creature' | 'small' | null;
  /** Black Market: um marcador a cada criatura que morre; mana igual aos marcadores no seu turno. */
  deathMana: boolean;
  /** Gatilhos de morte disparam de novo (Teysa Karlov, Drivnod). */
  deathDouble: boolean;
  doubleStrike: boolean;
  extraCombat: boolean;
  overrun: boolean;
  anthem: boolean;
  /** Multiplica ou soma dano (Torbran, Fiery Emancipation). */
  amplifier: boolean;
  /**
   * Marcadores +1/+1 que a carta põe de novo a cada turno (ataque, gatilho): em cada criatura
   * (`each`, ex.: proliferar, "on each creature you control") ou numa só (`one`).
   */
  counters: 'each' | 'one' | null;
  /** Aumenta os marcadores +1/+1 postos (Hardened Scales, High Score…). */
  counterBoost: boolean;
  /**
   * Cria fichas de criatura: quantas, de que poder, e se de novo a cada turno (gatilho de
   * ataque, de etapa, "sempre que…") ou uma vez (ao entrar/conjurar).
   */
  tokens: { count: number; power: number; repeat: boolean } | null;
  /** Ganha vida de novo a cada turno (Soul Warden, "no início da sua manutenção…", vínculo). */
  repeatLifegain: boolean;
  /** Vida que os oponentes perdem a cada vez que você ganha vida (Sanguine Bond, Vito…). */
  lifegainDrain: number;
  /** "The Ring tempts you" (O Senhor dos Anéis): o Portador do Anel ganha evasão, saque e dreno. */
  ringTempts: boolean;
  /**
   * Fichas de artefato e de terreno que a carta cria, por tipo, e se de novo a cada turno:
   * Tesouro (1 mana), Comida (ganhar 3 de vida), Sangue (descartar e comprar), Mutagen (um
   * marcador +1/+1), Pista (comprar) e Planeta (terreno-ficha que gera mana).
   */
  artifactTokens: ArtifactTokens | null;
  /**
   * Multiplica as fichas que você cria: `double` ("o dobro", Doubling Season, Parallel Lives) e
   * `plus` (mais uma ficha de um tipo a cada criação: Peregrin → Comida, Donatello → Mutagen).
   */
  tokenDoubler: { double: boolean; plus: ArtifactTokenKind | null } | null;
  /** Cria fichas que são cópias de criaturas (Helm of the Host, Kiki-Jiki), uma vez ou por turno. */
  copies: { repeat: boolean } | null;
  /**
   * Gatilho de criatura entrando ("sempre que uma criatura entrar"): dano a cada oponente por
   * criatura (Impact Tremors), dano igual ao poder (Terror of the Peaks), marcador em cada
   * criatura (Cathars' Crusade) ou ganho de vida (Soul Warden).
   */
  etb: {
    damageEach: number;
    powerDamage: boolean;
    countersEach: boolean;
    lifegain: boolean;
  } | null;
  /** Quanto as criaturas recebem (+N/+N) de um anthem ou lorde ("outros Elfos +1/+1"). */
  anthemSize: number;
  /** Perda de vida dos oponentes a cada ataque (por atacante, quando o gatilho é por criatura). */
  attackDrain: { amount: number; perAttacker: boolean } | null;
  /**
   * Perda de vida recorrente, a cada turno, no início da manutenção ou na etapa final (Mogis,
   * Sulfuric Vortex): quanto a mesa perde por turno, já com "cada oponente" × 3.
   */
  upkeepDrain: number;
  /** Cada equipamento ligado dá mais poder (Bruenor Battlehammer: +2/+0 por equipamento). */
  equipBoost: number;
  /**
   * Yuriko: a cada criatura desse tipo (`ninja`) que causa dano de combate, revela o topo e cada
   * oponente perde o custo da carta revelada.
   */
  revealDrain: string | null;
  /** Perda de vida dos oponentes a cada criatura que morre (Blood Artist, Zulaport). */
  deathDrain: number;
  /** Perda de vida dos oponentes a cada instantânea/feitiço conjurado (Guttersnipe). */
  spellDrain: number;
  /**
   * Mana que cresce: "adicione {G} para cada criatura/Elfo" (`creatures`), "para cada
   * Pântano/terreno" (`lands`) ou igual ao maior poder (`power`: Selvala, Marwyn).
   */
  dynamicMana: 'creatures' | 'lands' | 'power' | null;
  /** Cada permanente (não terreno) virado para mana dá uma a mais (Kinnan). */
  manaBoost: boolean;
  /** A cada combate, uma criatura ganha +X/+X igual ao próprio poder (Xenagos). */
  combatDouble: boolean;
  /** Terreno que vira criatura (Mutavault): o poder quando anima (0 = não anima). */
  manland: number;
  /** Terreno que corrige cor: gera duas ou mais cores, qualquer cor, ou muda o tipo dos terrenos. */
  fixer: boolean;
  /**
   * Sacrificar como valor: o que a carta dá por criatura/permanente sacrificado (mana de altar,
   * compra, dano ou dreno nos oponentes) e se é de graça (sem {T}: quantas vezes quiser).
   */
  sacValue: { mana: number; draw: boolean; damage: number; free: boolean } | null;
  /** Mágica com custo adicional de sacrificar (Culling the Weak, Diabolic Intent, Crop Rotation). */
  sacCost: 'creature' | 'artifact' | 'land' | null;
  /** Mana que uma instantânea/feitiço dá ao resolver (ritual: Dark Ritual, Culling the Weak). */
  ritualMana: number;
  /** Equipamento/aura: quanto a criatura equipada/encantada recebe de poder (voltron). */
  attachBonus: number;
  /** Landfall: a cada terreno que entra — dano a cada oponente, +1/+1, compra, mana. */
  landfall: { damageEach: number; grow: number; draw: boolean; mana: number } | null;
  /** Terrenos a mais por turno (Azusa: 2; Aesi, Exploration: 1). */
  extraLands: number;
  /** A cada instantânea/feitiço: +N de poder no time até o fim do turno (Balmor, prowess em massa). */
  spellPump: number;
  /** A cada instantânea/feitiço, a própria criatura ganha +N (prowess, Veyran, Shantotto). */
  spellPumpSelf: number;
  /** Ao atacar, a própria criatura ganha +N (Ruby; "whenever ~ attacks, ~ gets +N/+N"). */
  attackPump: number;
  /** Gatilhos de ataque disparam de novo (Isshin, Two Heavens as One). */
  attackDouble: boolean;
  /**
   * O dano de combate do comandante vai também a cada outro oponente (Kediss, Emberclaw
   * Familiar).
   */
  commanderSplash: boolean;
  /** A criatura equipada ou encantada ganha golpe duplo (Halvar, Reyav). */
  equippedDoubleStrike: boolean;
  /** Copia instantâneas/feitiços (Aziza, Bill Potts): cada mágica conta duas vezes. */
  spellCopy: boolean;
  /** Protege as peças do plano (dar proteção/indestrutível/hexproof, mudar alvo, anular). */
  protectsEngine: boolean;
  lifeDefense: ArcanaLifeDefense[];
  recursion: boolean;
  sacOutlet: boolean;
  selfMill: boolean;
  /** Trava o jogo (limita conjurar, desvirar ou encarece mágicas). */
  lock: boolean;
  /** Busca uma carta (não conta buscar terreno básico). */
  tutor: boolean;
  draw: boolean;
  ramp: boolean;
}

const EVASIVE_KEYWORDS = [
  'Flying',
  'Trample',
  'Menace',
  'Shadow',
  'Fear',
  'Intimidate',
  'Skulk',
  'Horsemanship',
];

const has = (list: readonly string[] | null | undefined, item: string) =>
  (list ?? []).includes(item);

/**
 * Fichas que não são criatura, agrupadas pelo que fazem no jogo:
 * - `mana`: mana de uma vez (Tesouro, Ouro, Eldrazi Spawn/Scion);
 * - `source`: fonte de mana permanente (Planeta e outros terrenos-ficha, Powerstone, mana rock);
 * - `land`: busca um terreno básico (Lander);
 * - `food`: ganha 3 de vida (Comida);
 * - `grow`: um +1/+1 numa criatura (Mutagen, papéis/Roles, Map);
 * - `draw`: compra ou filtra (Pista/investigar, Sangue, Junk, Shard);
 * - `incubator`: vira uma criatura com os marcadores (soma do poder).
 */
export type ArtifactTokenKind = 'mana' | 'source' | 'land' | 'food' | 'grow' | 'draw';
export type ArtifactTokens = Record<ArtifactTokenKind, number> & {
  incubator: number;
  repeat: boolean;
};

/** Ordem de valor para o plano, quando a carta dá uma escolha ("Comida ou Tesouro"). */
const ARTIFACT_TOKEN_KINDS: ArtifactTokenKind[] = [
  'mana',
  'source',
  'land',
  'food',
  'grow',
  'draw',
];
const ARTIFACT_TOKEN_PATTERNS: Record<ArtifactTokenKind, RegExp> = {
  mana: /\b(treasure|gold)\b|eldrazi (spawn|scion)/,
  source: /\b(planet|powerstone)\b|land tokens?|manalith/,
  land: /\blander\b/,
  food: /\bfood\b/,
  grow: /\b(mutagen|role|map) tokens?/,
  draw: /\b(clue|blood|junk|shard)\b|\binvestigate\b/,
};

/** Gatilho ou habilidade que se repete a cada turno (inclui landfall e {T}:). */
const REPEATS = /(\b(whenever|at the beginning of)\b|\{t\}[^:]*:)/;

const GRAVEYARD_KEYWORDS = [
  'Flashback',
  'Escape',
  'Unearth',
  'Retrace',
  'Jump-start',
  'Disturb',
  'Embalm',
  'Eternalize',
  'Dredge',
  'Encore',
  'Aftermath',
  'Scavenge',
];

/** +N/+N de anthem ou lorde ("other Elf creatures you control get +1/+1", Elesh Norn +2/+2). */
function anthemSizeOf(text: string, tagged: boolean): number {
  const m = text.match(
    /(?:other )?(?:[a-z]+ )?(?:creatures|[a-z]+s)(?: you control)? get \+(\d+)\/\+\d+(?! until)/,
  );
  if (m) return Number(m[1]);
  // Arwen: marcadores iguais à resistência dela (2) em cada criatura que entra.
  if (/each other creature you control enters with [^.]*\+1\/\+1 counters?/.test(text)) return 2;
  return tagged ? 1 : 0;
}

/** Perda de vida a cada ataque ("whenever … attacks, … each opponent loses N"). */
function attackDrainOf(text: string): CardFeatures['attackDrain'] {
  const clause = text.match(/whenever ([^.,]*) attacks?,[^.]*/)?.[0];
  if (!clause) return null;
  const n = (s: string | undefined) => (s === 'x' ? 2 : Number(s ?? 1));
  const each = clause.match(
    /(deals (\d+|x) damage to each opponent|each opponent loses (\d+|x) life)/,
  );
  const defending = clause.match(
    /(deals (\d+|x) damage to (the )?(defending player|player or planeswalker it'?s attacking|player it'?s attacking)|defending player loses (\d+|x) life)/,
  );
  const amount = each ? 3 * n(each[2] ?? each[3]) : defending ? n(defending[2] ?? defending[5]) : 0;
  if (!amount) return null;
  // "Sempre que um Vampiro que você controla atacar": por atacante; "sempre que este atacar": um.
  const perAttacker = /\b(a|another|each) [^.]*(you control|creature)/.test(
    clause.split('attack')[0]!,
  );
  return { amount, perAttacker };
}

/** O que sacrificar dá (por criatura/permanente sacrificado), pela habilidade "Sacrifice …: …". */
function sacValueOf(text: string): CardFeatures['sacValue'] {
  const m = text.match(
    /((?:\{[^}]+\}, )*)(?:\{t\}, )?(?:pay \d+ life, )?sacrifice (a|an|another) [a-z ]*?(creature|artifact|permanent|token|land)s?[^:.]*: ([^\n]*)/,
  );
  if (!m) return null;
  const effect = m[4]!;
  const cost = m[0].split(':')[0]!;
  const n = (x: string | undefined) => (x === undefined ? 0 : x === 'x' ? 2 : Number(x));
  const mana = /^add one mana/.test(effect)
    ? 1
    : (effect.match(/^add ((?:\{[wubrgc]\})+)/)?.[1]?.match(/\{/g)?.length ?? 0);
  const damage = /damage equal to the sacrificed (creature|artifact|permanent)'s/.test(effect)
    ? 2
    : n(
        effect.match(
          /deals (\d+|x) damage to (target player|target opponent|any target|each opponent)/,
        )?.[1],
      ) *
        (/each opponent/.test(effect) ? 3 : 1) +
      n(effect.match(/each opponent loses (\d+|x) life/)?.[1]) * 3;
  const draw = /\bdraw (a|one|two) cards?/.test(effect);
  if (!mana && !damage && !draw) return null;
  return { mana, draw, damage, free: !/\{t\}/.test(cost) };
}

/** Landfall: o que acontece a cada terreno que entra. */
function landfallOf(text: string): CardFeatures['landfall'] {
  // Com a frase seguinte quando ela continua o efeito ("…lose 3 life. If you do, put…").
  const clause = text.match(
    /(landfall —|whenever a land (you control )?enters)[^.]*(\. if you do[^.]*)?/,
  )?.[0];
  if (!clause) return null;
  const damage = clause.match(/deals (\d+) damage to each opponent/);
  const lose = clause.match(/(each opponent|target (player|opponent)) loses? (\d+) life/);
  const landfall = {
    // Ob Nixilis, the Fallen: "target player lose 3 life" (um só oponente).
    damageEach: damage
      ? 3 * Number(damage[1])
      : lose
        ? (lose[1] === 'each opponent' ? 3 : 1) * Number(lose[3])
        : 0,
    grow: (() => {
      // Em outra criatura ou na própria (Ob Nixilis, the Fallen: "on ob nixilis").
      const m = clause.match(/put (a|one|two|three|\d+) \+1\/\+1 counters? on /);
      return m ? (NUMBER_WORDS[m[1]!] ?? (Number(m[1]) || 1)) : 0;
    })(),
    draw: /\bdraw a card|\byou may draw/.test(clause),
    mana: /\badd \{|\badd one mana/.test(clause) ? 1 : 0,
  };
  return landfall.damageEach || landfall.grow || landfall.draw || landfall.mana ? landfall : null;
}

/** Gatilho de criatura entrando (o que acontece a cada criatura que entra). */
function etbOf(text: string): CardFeatures['etb'] {
  const m = text.match(
    /whenever (a|another|one or more)( other)? (nontoken )?creatures? (you control )?enters?[^.]*/,
  );
  if (!m) return null;
  const clause = m[0];
  const damage = clause.match(/deals (\d+) damage to each opponent/);
  const etb = {
    damageEach: damage ? Number(damage[1]) * 3 : 0,
    powerDamage: /damage equal to (that creature's|its) power/.test(clause),
    countersEach: /\+1\/\+1 counter on each creature/.test(clause),
    lifegain: /you gain (\d+|x) life/.test(clause),
  };
  return etb.damageEach || etb.powerDamage || etb.countersEach || etb.lifegain ? etb : null;
}

/** Fichas que não são criatura (por efeito), e se de novo a cada turno. */
function artifactTokensOf(text: string): ArtifactTokens | null {
  const counts = Object.fromEntries(ARTIFACT_TOKEN_KINDS.map((k) => [k, 0])) as Record<
    ArtifactTokenKind,
    number
  >;
  let incubator = 0;
  let repeat = false;
  let any = false;
  const sentences = text.split(/[.\n]/);
  for (const [i, sentence] of sentences.entries()) {
    if (!/\bcreate\b|\binvestigate\b|\bincubate\b/.test(sentence)) continue;
    const number = sentence.match(/create (a|an|one|two|three|four|five|x|that many|\d+)\b/);
    const count = Math.min(number ? (NUMBER_WORDS[number[1]!] ?? (Number(number[1]) || 1)) : 1, 10);
    // "Create an Incubator token with N +1/+1 counters" ou a palavra-chave "incubate N".
    const incubated =
      sentence.match(/incubator token with (a|one|two|three|four|five|x|\d+) \+1\/\+1 counters?/) ??
      sentence.match(/\bincubate (one|two|three|four|five|x|\d+)\b/);
    const kinds = ARTIFACT_TOKEN_KINDS.filter((k) => ARTIFACT_TOKEN_PATTERNS[k].test(sentence));
    if (!kinds.length && !incubated) continue;
    // "ou" (escolha): conta uma ficha, a de maior valor para o plano (mana primeiro).
    for (const k of / or /.test(sentence) ? kinds.slice(0, 1) : kinds) counts[k] += count;
    if (incubated)
      incubator += count * (NUMBER_WORDS[incubated[1]!] ?? (Number(incubated[1]) || 1));
    any = true;
    // O gatilho fica na mesma frase ("Landfall — Whenever…, create") ou na anterior
    // ("Whenever an opponent draws…. If…, you create"; "At the beginning…, choose — • Create").
    if (REPEATS.test(sentence) || REPEATS.test(sentences[i - 1] ?? '')) repeat = true;
  }
  return any ? { ...counts, incubator, repeat } : null;
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  x: 2,
};

/** Fichas de criatura que a carta cria (quantas, poder, se de novo a cada turno). */
function tokensOf(text: string): CardFeatures['tokens'] {
  const m = text.match(
    /create (a|an|one|two|three|four|five|x|\d+) (?:tapped )?(?:(?:and attacking )?)(\d+|x)\/(\d+|x)[^.]*?creature tokens?/,
  );
  if (!m) {
    // Amass N: um Exército 0/0 com N marcadores (a cada amass, cresce; aproximado como uma ficha
    // N/N por vez).
    const amass = text.match(/\bamass [a-z]+ (\d+|x)\b/);
    if (!amass) return null;
    return {
      count: 1,
      power: amass[1] === 'x' ? 2 : Number(amass[1]),
      repeat: /\b(whenever|at the beginning of)\b[^.]*amass/.test(text),
    };
  }
  const count = NUMBER_WORDS[m[1]!] ?? (Number(m[1]) || 1);
  const power = m[2] === 'x' ? 2 : Number(m[2]);
  // De novo a cada turno: gatilho ("sempre que", "no início de") ou habilidade de virar ({T}:).
  const repeat = /(\b(whenever|at the beginning of)\b|\{t\}[^:]*:)[^.]*create/.test(text);
  return { count: Math.min(count, 10), power, repeat };
}

/** Palavras-chave de coleção que compram ou dão cartas a mais (contam como compra). */
const CARD_ADVANTAGE_KEYWORDS = ['Connive', 'Explore', 'Discover', 'Cascade', 'Seek'];

/** Poder variável (ver `CardFeatures.dynamicPower`). Equipamentos e auras ficam com `attachBonus`. */
function dynamicPowerOf(text: string, front: string): CardFeatures['dynamicPower'] {
  if (/equipment|aura/.test(front)) return null;
  // Plural irregular: "Elves" → "elve" → "elf".
  const singular = (noun: string) => noun.replace(/ve$/, 'f');
  const equal = text.match(
    /power (?:and toughness are each|is) equal to the number of (?:other )?([a-z]+?)s? you control/,
  );
  if (equal) return { count: singular(equal[1]!), per: 1, plus: 0 };
  if (/power (?:and toughness are each|is) equal to the greatest mana value among/.test(text))
    return { count: null, per: 0, plus: 3 };
  const each = text.match(/gets \+(\d+)\/\+\d+ for each (?:other )?([a-z]+?)s? you control/);
  return each ? { count: singular(each[2]!), per: Number(each[1]), plus: 0 } : null;
}

/**
 * O texto que os padrões leem: sem o lembrete (entre parênteses), em minúsculas, e com as
 * habilidades de lealdade que sobem ou mantêm ("+1:", "0:") escritas como "{t}:" — o planeswalker
 * usa uma por turno, como uma habilidade de virar. As que baixam ("−3:") valem uma vez.
 */
export function rulesText(oracleText: string | null | undefined): string {
  return (oracleText ?? '')
    .replace(/\([^)]*\)/g, '')
    .toLowerCase()
    .replace(/^(\+\d+|0): /gm, '{t}: ');
}

/**
 * Respostas pelo texto (quando a carta não tem tags do Tagger). Ajustadas pela concordância com o
 * Tagger nas 1500 cartas mais jogadas (`arcana:concordancia`): o alvo precisa ser uma criatura ou
 * um permanente (não uma carta no cemitério), "target permanent" vale para os três tipos, e
 * sobrecarga (overload) varre o campo.
 */
function textAnswers(text: string, keywords: readonly string[]): Set<ArcanaAnswer> {
  const out = new Set<ArcanaAnswer>();
  // "target …" até o substantivo, sem "card" depois (não é carta no cemitério).
  const target = String.raw`(?:up to (?:one|two|three|x) )?(?:another )?(?:other )?target`;
  const kinds = String.raw`(?:[a-z-]+(?:,| or| and/or)? )*?`;
  const hits = (noun: string) =>
    new RegExp(
      String.raw`\b(?:destroy|exile)s? ${target} ${kinds}${noun}s?\b(?! cards?)|` +
        String.raw`\breturn ${target} ${kinds}${noun}s?\b(?! cards?)[^.]* to (?:its|their) owner's hand|` +
        String.raw`\bowner of ${target} ${kinds}${noun}\b[^.]*shuffles|` +
        String.raw`\bput ${target} ${kinds}${noun}\b(?! cards?)[^.]*(?:on (?:the )?(?:top|bottom) of|into) (?:its|their) owner's library`,
    );
  const anyPermanent = hits('(?:nonland )?permanent');
  if (
    hits('creature').test(text) ||
    anyPermanent.test(text) ||
    /deals? (\d+|x) damage to (target creature|any target|target creature or planeswalker|target attacking)/.test(
      text,
    ) ||
    /(each opponent|target player|target opponent|each other player) sacrifices (a|an|two|three)? ?(attacking )?(creature|nonland permanent)/.test(
      text,
    ) ||
    /target creature gets -(\d+|x)\/-(\d+|x)/.test(text)
  )
    out.add('creature');
  if (
    /\b(destroy|exile) all (?!cards|graveyards|the other|other cards)|\b(destroy|exile) each (?!card)/.test(
      text,
    ) ||
    /\breturn all [^.]*(creatures|permanents)[^.]* to (their|its) (owner's|owners') hands?/.test(
      text,
    ) ||
    /damage [^.]*to each (other )?creature|to each opponent and each creature (they|that player) controls?/.test(
      text,
    ) ||
    /\ball (other )?creatures get -(\d+|x)\/-(\d+|x)|each creature gets -(\d+|x)\/-(\d+|x)/.test(
      text,
    ) ||
    // "−N/−N para as criaturas dos oponentes" (Massacre Wurm, Elesh Norn).
    /creatures your opponents control get -(\d+|x)\/-(\d+|x)/.test(text) ||
    // "Cada jogador sacrifica…" (All Is Dust, Blasphemous Edict, Promise of Loyalty).
    /each player sacrifices (all|the rest|(two|three|four|five|six|thirteen|x|\d+) creatures)|sacrifices? all (colored |nonland |other )?(permanents|creatures)/.test(
      text,
    ) ||
    // Sobrecarga só varre quando o efeito remove (Mizzix's Mastery não).
    (keywords.some((k) => k.toLowerCase() === 'overload') &&
      /(destroy|exile|return|damage to|tap) (up to one )?target (creature|nonland permanent|artifact|enchantment|permanent)/.test(
        text,
      ))
  )
    out.add('wide');
  if (hits('artifact').test(text) || anyPermanent.test(text) || /destroy all artifacts/.test(text))
    out.add('artifact');
  if (
    hits('enchantment').test(text) ||
    anyPermanent.test(text) ||
    /destroy all enchantments/.test(text)
  )
    out.add('enchantment');
  if (
    /exile (target player's|each opponent's|all|each player's) graveyards?|exile all cards from (all )?graveyards?|exile (up to (one|two|three|x) )?target cards? from (a|an opponent's) graveyards?|exile each opponent's graveyard/.test(
      text,
    ) ||
    // Exilar no lugar do cemitério (Dauthi Voidwalker), uma carta de um cemitério (Deathrite) ou o
    // cemitério para o fundo do grimório (Endurance).
    /would be put into (an opponent's|a|your opponents') graveyards?[^.]*exile|(an opponent owns|your opponents own) would be put into a graveyard/.test(
      text,
    ) ||
    /exile target [a-z ]*card from a graveyard/.test(text) ||
    /put all cards from target player's graveyard on the bottom/.test(text)
  )
    out.add('graveyard');
  return out;
}

/** Moer o oponente (ver `CardFeatures.mill`). "O jogador alvo" conta como um oponente. */
function millOf(text: string): CardFeatures['mill'] {
  const m = text.match(
    /(each opponent|each other player|each player|any number of target players each|target opponent|target player|that player|defending player) (?:mills?|exiles the top) (half their library|half of their library|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|twenty|x|\d+)(?: cards?)?/,
  );
  if (!m) return null;
  const words: Record<string, number> = {
    a: 1,
    an: 1,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    twenty: 20,
    x: 3,
  };
  // Metade do grimório ≈ 40 cartas (Traumatize; Ulamog, the Defiler: "exiles the top half").
  const amount = /^half/.test(m[2]!) ? 40 : (words[m[2]!] ?? Number(m[2]));
  const each = /each|any number/.test(m[1]!);
  const before = text.slice(0, m.index).split(/\n/).pop() ?? '';
  const per = /landfall|whenever a land/.test(before)
    ? 'land'
    : /whenever (another )?(permanent|creature)[^.]*enters/.test(before)
      ? 'enter'
      : /\b(whenever|at the beginning of)\b|\{t\}[^:]*:/.test(before)
        ? 'turn'
        : null;
  return { amount, each, per };
}

/** O que a carta faz para os seis eixos do Bracket Arcana. */
/**
 * Redutor de custo de outras mágicas (não o da própria carta, "this spell costs…"): só as suas
 * ("spells you cast") ou as de todos ("spells cost"), nunca as dos oponentes.
 */
function costReductionOf(text: string): CardFeatures['costReduction'] {
  const m =
    /(?:^|[.\n] ?)([a-z, -]*?)\bspells (?:you cast )?(?:with (?:mana value|power) (\d+) or greater )?cost \{(\d+)\} less to cast/.exec(
      text,
    );
  if (!m || /opponents?|this spell/.test(m[0])) return null;
  const types = m[1]!
    .replace(/\b(the first|each|and|or)\b/g, ' ')
    .split(/[ ,]+/)
    .filter(Boolean);
  return {
    amount: Number(m[3]),
    types,
    minPower: /with power/.test(m[0]) ? Number(m[2]) : 0,
  };
}

/** Compra a cada mágica sua de um tipo ("whenever you cast a creature spell, draw a card"). */
function castDrawOf(text: string): CardFeatures['castDraw'] {
  const m =
    /whenever you cast (?:or copy )?(an?|your first) ([a-z ,-]*?)\bspells?(?: each turn)?, (?:you may )?draw (a|two) cards?/.exec(
      text,
    );
  if (!m) return null;
  const types = m[2]!
    .replace(/\b(and|or)\b/g, ' ')
    .split(/[ ,]+/)
    .filter(Boolean)
    // Histórica: artefato, lendária ou saga.
    .flatMap((t) => (t === 'historic' ? ['artifact', 'legendary', 'saga'] : [t]));
  return { types, amount: m[3] === 'two' ? 2 : 1, firstOnly: m[1] === 'your first' };
}

export function cardFeatures(card: ArcanaCardInput): CardFeatures {
  // Sem o texto de lembrete (entre parênteses): ele explica regras e engana os padrões (ex.: o
  // do "segundo dividido" fala em "players can't cast spells").
  const text = rulesText(card.oracleText);
  // O nome da própria carta vira "~" (textos antigos e novos dizem "Baylen" em vez de "this
  // creature"): só para os padrões que precisam disso.
  const selfName = card.name.split(/[ ,]/)[0]!.toLowerCase();
  const selfText =
    selfName.length >= 3
      ? text.replaceAll(new RegExp(`\\b${selfName.replace(/[^a-z]/g, '')}\\b`, 'g'), '~')
      : text;
  const type = card.typeLine.toLowerCase();
  const front = type.split('//')[0]!;
  const tags = card.arcanaTags ?? [];
  const roles = card.roles ?? [];
  const keywords = card.keywords ?? [];
  const isCreature = front.includes('creature');
  const tag = (t: string) => has(tags, t);
  const role = (r: string) => has(roles, r);

  // Interação
  const answers: ArcanaAnswer[] = [];
  const counters = tag('counterspell') || role('counterspell') || /\bcounter target\b/.test(text);
  // Sem tags, o texto decide (medido contra o Tagger com `arcana:concordancia`).
  const byText = card.arcanaTags ? null : textAnswers(text, keywords);
  if (tag('creature-removal') || byText?.has('creature')) answers.push('creature');
  // Atordoar por muito tempo é quase remoção: 2+ marcadores de atordoamento ou "não desvira
  // enquanto…" (Spider-Woman, T'Pol).
  else if (
    /tap target creature[^.]*(\. (that creature|it)\b[^.]*)?(and put (two|three|\d+) stun counters|can't become untapped|doesn't untap)/.test(
      text,
    )
  )
    answers.push('creature');
  // Remoção sem "destruir": sacrifício a cada morte (Grave Pact), exilar "até este sair" (Grasp
  // of Fate) e auras que tiram as habilidades ou viram terreno (Imprisoned in the Moon).
  if (
    !answers.includes('creature') &&
    (/whenever a creature you control dies, (each other player|each opponent) sacrifices a creature/.test(
      text,
    ) ||
      /exile (up to (one|two|three) )?target (creature|nonland permanent)[^.]*until [^.]*leaves the battlefield/.test(
        text,
      ) ||
      /enchanted (creature|permanent) (loses all abilities|is a colorless land|can't attack or block)/.test(
        text,
      ))
  )
    answers.push('creature');
  // Tomar o controle de vez tira a ameaça do oponente (Empress Galina, Memnarch); "até o fim do
  // turno" é só um ataque emprestado.
  const steals = text.match(
    /gain control of target (creature|artifact|enchantment|legendary permanent|permanent|nonland permanent)(?! until end of turn)(?:[^.]*)/,
  );
  if (steals && !/until end of turn/.test(steals[0])) {
    if (/creature|permanent/.test(steals[1]!) && !answers.includes('creature'))
      answers.push('creature');
    if (/artifact/.test(steals[1]!)) answers.push('artifact');
  }
  if (tag('sweeper') || byText?.has('wide')) answers.push('wide');
  if (tag('artifact-removal') || byText?.has('artifact')) answers.push('artifact');
  if (tag('enchantment-removal') || byText?.has('enchantment')) answers.push('enchantment');
  // Descarte só conta quando é o oponente que descarta ("descarte uma carta" como custo, não).
  if (
    counters ||
    tag('hand-disruption') ||
    /(target (player|opponent)|each opponent|that player) (reveals [^.]*hand[^.]*|discards?)\b/.test(
      text,
    )
  )
    answers.push('stack');
  if (tag('graveyard-hate') || byText?.has('graveyard')) answers.push('graveyard');

  const instantSpeed =
    front.includes('instant') || has(keywords, 'Flash') || has(keywords, 'Split second');

  // Força
  const powerNumber = Number(card.power);
  const power =
    isCreature && card.power != null && Number.isFinite(powerNumber) ? powerNumber : null;
  const damage: ArcanaDamage[] = [];
  if (isCreature && (power ?? 0) > 0) damage.push('combat');
  if (
    tag('burn') ||
    /deals? (\d+|x|that much) damage to (any target|each opponent|each player|target (player|opponent))/.test(
      text,
    ) ||
    // "Dano igual ao poder… a qualquer alvo" (Fling, Terror of the Peaks).
    /deals? damage equal to [^.]* to (any target|each opponent|each player|target (player|opponent))/.test(
      text,
    )
  )
    damage.push('direct');
  if (
    /(each opponent|target (player|opponent)) loses (\d+|x|that much) life/.test(text) ||
    /\bloses that much life\b/.test(text)
  )
    damage.push('drain');
  if (
    has(keywords, 'Infect') ||
    has(keywords, 'Toxic') ||
    has(keywords, 'Poisonous') ||
    /poison counter|\b(infect|toxic)\b/.test(text)
  )
    damage.push('poison');
  // Moer o oponente é uma rota de vitória (o oponente perde ao comprar do grimório vazio).
  if (millOf(text)) damage.push('mill');
  if (tag('win-condition') || /\byou win the game\b/.test(text)) damage.push('altWin');

  const evasive =
    isCreature &&
    (EVASIVE_KEYWORDS.some((k) => has(keywords, k)) ||
      /this creature can't be blocked/.test(text) ||
      // Só pelas pequenas (Questing Beast: "can't be blocked by creatures with power 2 or less").
      /can't be blocked by creatures with power \d or less/.test(text));
  const grantsEvasion =
    (!isCreature &&
      /(target creature|creatures you control|equipped creature|enchanted creature)[^.]*(can't be blocked|\b(gains?|ha(s|ve))\b[^.]*\b(flying|trample|menace)\b)/.test(
        text,
      )) ||
    // Evasão para parte do time (Tetsuko: "power or toughness 1 or less can't be blocked") ou
    // ativada numa criatura sua (Thassa), também em criaturas.
    /creatures you control with power (or toughness )?\d or less can't be blocked/.test(text) ||
    /target creature you control can't be blocked this turn/.test(text) ||
    // Fichas voadoras (Bitterblossom, Talrand, Shark Typhoon): dano que passa por cima.
    /create [^.]*creature tokens? with flying/.test(text) ||
    // Criatura que dá evasão ao time inteiro (Surrak, Nylea: "other creatures you control have
    // trample").
    /(other )?creatures you control (have|gain) [^.]*\b(flying|trample|menace)\b|(other )?creatures you control can't be blocked/.test(
      text,
    );

  // Proteção
  const grantsProtection =
    tag('protects-creature') ||
    tag('protects-permanent') ||
    /(gains?|ha(s|ve)) (hexproof|indestructible|shroud|protection)/.test(text) ||
    // O efeito pode vir depois de outros ("has haste and shroud": Lightning Greaves).
    /(equipped|enchanted) creature (gets [^.]*and )?(gains?|ha(s|ve))\b[^.]*\b(hexproof|indestructible|shroud|protection from)\b/.test(
      text,
    ) ||
    /(target creature you control|creatures you control|target permanent you control|permanents you control)[^.]*\b(gains?|ha(s|ve))\b[^.]*\b(hexproof|indestructible|shroud|protection from)\b/.test(
      text,
    ) ||
    // Piscar: exilar algo seu e devolver (Ephemerate, Cloudshift, Ghostly Flicker).
    /exile [^.]*target [^.]*you (control|own)[^.]*(,|\.) (then )?return (it|that card|them|those cards|the exiled cards?)\b/.test(
      text,
    ) ||
    // Sair de fase (Clever Concealment), voltar quando morre (Feign Death), undying/persist dado.
    /\bphases? out\b/.test(text) ||
    /(when|whenever) (that|this|enchanted|equipped|target) creature dies[^.]*return (it|that card) to the battlefield|when this creature dies, return it to the battlefield/.test(
      text,
    ) ||
    /gains? (undying|persist)\b/.test(text) ||
    has(keywords, 'Umbra armor') ||
    has(keywords, 'Totem armor') ||
    // Redirecionar (Spellskite).
    /change the target of target spell or ability to/.test(text) ||
    /choose new targets for target spell/.test(text) ||
    /your opponents can't cast spells[^.]*during your turn|during your turn, your opponents can't/.test(
      text,
    );
  const protectsEngine = grantsProtection || counters;

  const lifeDefense: ArcanaLifeDefense[] = [];
  const toughness = Number(card.toughness);
  if (
    isCreature &&
    ((Number.isFinite(toughness) && toughness >= 3) ||
      has(keywords, 'Defender') ||
      has(keywords, 'Reach'))
  )
    lifeDefense.push('blocker');
  // Só quando quem ganha a vida é você (Espadas dá vida ao oponente).
  if (
    has(keywords, 'Lifelink') ||
    /\byou gain (\d+|x|that much)? ?life\b/.test(text) ||
    // Vínculo dado a outra criatura (Basilisk Collar, Akroma's Will) e Comida (3 de vida).
    /\b(gains?|ha(s|ve))\b[^.]*\blifelink\b/.test(text) ||
    /create [^.]*\bfood tokens?/.test(text)
  )
    lifeDefense.push('lifegain');
  if (tag('fog') || /prevent all combat damage/.test(text)) lifeDefense.push('fog');
  // Provocar também afasta os ataques de você (as provocadas atacam outro jogador).
  if (
    tag('pillowfort') ||
    /can't attack you\b/.test(text) ||
    /\bgoad(s|ed)?\b/.test(text) ||
    // Mirri: "no more than one creature can attack you each combat".
    /no more than one creature can attack you/.test(text) ||
    // Thalia, Urabrask: as criaturas dos oponentes entram viradas.
    /creatures (and [a-z ]+ )?your opponents control enter tapped/.test(text)
  )
    lifeDefense.push('pillowfort');

  // Resiliência
  const lock =
    /\b(players|each player|your opponents) can't (cast|untap|activate)\b/.test(text) ||
    /\bspells? (your opponents cast )?cost \{\d+\} more\b/.test(text) ||
    /\bnoncreature spells cost \{\d+\} more\b/.test(text) ||
    /\bdon't untap during\b/.test(text);

  // Consistência: tutor que busca uma carta (não terreno básico).
  const searches =
    /search your (library|library and\/or graveyard|graveyard and\/or library) for (an? |up to (one|two|three|four|five|x) |x |two |three |any number of )|target player searches their library for a card/;
  const tutor =
    (role('tutor') || tag('tutor-creature') || searches.test(text)) &&
    // Buscar terreno básico ou de tipo básico (Cultivate, fetchland "Forest or Island card") é
    // ramp/correção; terreno específico ("a land card": Expedition Map) é tutor.
    !/search your library for[^.]*\b(basic|forest|island|swamp|mountain|plains)\b/.test(text) &&
    /search your (library|graveyard)|target player searches their library for a card/.test(text);

  return {
    answers,
    counterScope: /\bcounter target spell\b/.test(text)
      ? 'any'
      : /\bcounter target noncreature spell\b/.test(text)
        ? 'noncreature'
        : /\bcounter target creature spell\b/.test(text)
          ? 'creature'
          : null,
    instantSpeed,
    cheap:
      card.cmc <= 2 ||
      /rather than pay this spell's mana cost/.test(text) ||
      /if you control a commander, you may cast this spell without paying its mana cost/.test(
        text,
      ) ||
      /\bevoke[^a-z]+exile an? [a-z]+ card from your hand/.test(text),
    damage,
    power,
    evasive,
    grantsEvasion,
    teamEvasion:
      /(other )?creatures you control (have|gain) [^.]*\b(flying|trample|menace)\b|(other )?creatures you control can't be blocked/.test(
        text,
      ),
    attachEvasion:
      /equipment|aura/.test(front) &&
      /(equipped|enchanted) creature [^.]*(can't be blocked|\b(flying|trample|menace|shadow)\b)/.test(
        text,
      ),
    evasiveTokens: /create [^.]*creature tokens? with [^.]*\b(flying|menace|trample)\b/.test(text),
    tapsBlockers:
      /\btap all (other )?(nonland permanents|creatures|permanents) (your opponents control|defending player controls|target player controls|target opponent controls|an opponent controls)/.test(
        text,
      ) ||
      /\btap (up to )?(two|three|four|five|x|\d+) target creatures/.test(text) ||
      /creatures (your opponents control|defending player controls|target player controls) (can't block|don't untap)/.test(
        text,
      ) ||
      // "Não podem bloquear criaturas com poder menor que…" (Champion of Lambholt).
      /creatures your opponents control can't block creatures with/.test(text),
    dynamicPower: dynamicPowerOf(text, front),
    swapCost: (() => {
      const m = text.match(/^(commander ninjutsu|ninjutsu|sneak) ((?:\{[^}]+\})+)/m);
      return m
        ? { kind: m[1] === 'sneak' ? 'sneak' : 'ninjutsu', cost: m[2]!.toUpperCase() }
        : null;
    })(),
    etbDouble:
      /(artifact or creature|creature|permanent) entering( the battlefield)? causes a triggered ability[^.]*triggers? an additional time/.test(
        text,
      ) ||
      /(legendary permanent|artifact)[^.]*entering[^.]*causes a triggered ability[^.]*triggers? an additional time/.test(
        text,
      ),
    creatureMana: /\btokens you control have "?\{t\}: add/.test(text)
      ? 'tokens'
      : /\bcreatures you control have "?\{t\}: add/.test(text)
        ? 'creatures'
        : null,
    artifactMana:
      /\btap an untapped artifact you control: add \{([wubrgc])\}/.exec(text)?.[1]?.toUpperCase() ??
      null,
    costReduction: costReductionOf(text),
    castDraw: castDrawOf(text),
    enterDraw: (() => {
      const m =
        /whenever (?:another |a |one or more )?(nontoken )?creatures?(?: you control)?(?: with power (\d+) or greater)? enters?(?: the battlefield)?(?: under your control)?[^.]*?, (?:you may )?draw a card/.exec(
          text,
        );
      // Só as suas: "you control" / "under your control" (as dos oponentes não contam).
      return m && /you control|under your control/.test(m[0])
        ? { minPower: m[2] ? Number(m[2]) : 0, nontoken: !!m[1] }
        : null;
    })(),
    mill: millOf(text),
    millBoost:
      /would mill one or more cards, they mill twice that many|mills? twice that many/.test(text)
        ? 'double'
        : /whenever an opponent loses life, that player mills that many/.test(text)
          ? 'fromDamage'
          : null,
    monarch: /you become the monarch|you take the initiative|take the initiative/.test(text),
    goad: /\bgoad(s|ed)?\b/.test(text)
      ? {
          repeat: /\b(whenever|at the beginning of)\b[^.]*\bgoad/.test(text),
          all: /goad (all|each) creatures?/.test(text),
        }
      : null,
    triggerDouble:
      /triggered ability of a legendary (creature|permanent) you control triggers, that ability triggers an additional time/.test(
        text,
      )
        ? 'legendary'
        : /triggered ability of another creature you control of the chosen type triggers, it triggers an additional time/.test(
              text,
            )
          ? 'creature'
          : /triggered ability of a creature you control with power 2 or less triggers, that ability triggers an additional time/.test(
                text,
              )
            ? 'small'
            : null,
    deathMana:
      /whenever a creature dies, put a charge counter[\s\S]{0,120}?add \{[wubrgc]\} for each charge counter/.test(
        text,
      ),
    deathDouble: /creature dying causes a triggered ability[^.]*triggers? an additional time/.test(
      text,
    ),
    stealAttacker:
      /\b(whenever|at the beginning of)\b[^.]*gain control of target creature[^.]*until end of turn\. untap (it|that creature)/.test(
        text,
      ),
    doubleStrike:
      has(keywords, 'Double strike') ||
      /(equipped|enchanted|target) creature[^.]*\b(gains?|ha(s|ve))\b[^.]*double strike/.test(text),
    extraCombat: tag('extra-combat') || /additional combat phase/.test(text),
    // Overrun pela tag ou pelo texto: bônus no time que cresce com o número de atacantes ou da
    // tribo (Jazal, Ashcoat).
    overrun:
      tag('overrun') ||
      /creatures you control get \+x\/\+x until end of turn, where x is the number of/.test(text) ||
      /other [a-z]+s you control get \+x\/\+x until end of turn, where x is the number of/.test(
        text,
      ),
    anthem:
      tag('anthem') ||
      // Lordes antigos não dizem "you control" ("Other Goblin creatures get +1/+1").
      /(creatures|[a-z]+s) you control get \+\d(?![^.]*until end of turn)|other [a-z]+ creatures get \+\d/.test(
        text,
      ) ||
      // Tribo escolhida (Morophon) e "+X/+X" fixo, sem "até o fim do turno" (Jodah).
      /creatures you control of the chosen type get \+\d/.test(text) ||
      /(creatures|[a-z]+s) you control get \+x\/\+x(?![^.]*until end of turn)/.test(text) ||
      // As outras criaturas entram com marcadores (Arwen, Weaver of Hope): como um bônus fixo.
      /each other creature you control enters with [^.]*\+1\/\+1 counters?/.test(text),
    amplifier:
      /(deals|it deals) (double|triple|that much damage plus)/.test(text) ||
      /\bdamage[^.]*is doubled\b/.test(text),
    protectsEngine,
    lifeDefense,
    counters:
      /\bproliferate\b/.test(text) ||
      /\+1\/\+1 counters? on (each|all)\b/.test(text) ||
      /on each (other )?(creature|of those creatures|[a-z]+ you control)/.test(text)
        ? 'each'
        : /(put|with) (a|one|two|three|an additional|\d+|x) \+1\/\+1 counters? on (target|another target|it|this creature|that creature|equipped|enchanted|~)/.test(
              selfText,
            ) &&
            // Repete: gatilho, {T} ou "vire N fichas/criaturas" (Baylen).
            /\b(whenever|at the beginning|\{t\}|attacks)\b|\btap (two|three|four|five|\d+) untapped [a-z]+ you control:/.test(
              text,
            )
          ? 'one'
          : // Earthbend a cada ataque ou turno (Toph, Earthbending Master): marcadores numa criatura.
            /\b(whenever|at the beginning of)\b[^.]*\bearthbend\b/.test(text)
            ? 'one'
            : null,
    // "Would be put… twice that many" (Doubling Season) ou "that many plus one" (Hardened Scales,
    // Lae'zel, que vale para todo tipo de marcador).
    counterBoost:
      /\+1\/\+1 counters? would be (put|placed)/.test(text) ||
      /would put one or more counters on [^.]*put that many plus one/.test(text),
    // Cemitério: recursão pela tag, por palavra-chave (flashback, escape, unearth…) ou por
    // jogar/conjurar do cemitério (Muldrotha, Ramunap).
    recursion:
      tag('recursion') ||
      role('recursion') ||
      GRAVEYARD_KEYWORDS.some((k) => has(keywords, k)) ||
      /(cast|play)[^.]*from your graveyard|return target [^.]*card from your graveyard|from a graveyard onto the battlefield|card in your graveyard\. you may cast (that|it)/.test(
        text,
      ) ||
      // Animate Dead (aura que traz uma criatura do cemitério) e Kaya's Ghostform.
      /return enchanted creature card to the battlefield|(dies|put into exile), return (that card|it) to the battlefield/.test(
        text,
      ) ||
      // Conjurar do cemitério dado por outra carta (Underworld Breach, Snapcaster), pôr no topo do
      // grimório (Mystic Sanctuary, Academy Ruins), buscar no "grimório e/ou cemitério" (Finale of
      // Devastation) e todos os cemitérios (Living Death).
      /(cards? in your graveyard (has|have|gains?) (escape|flashback|retrace|jump-start))|(target [^.]*card in your graveyard gains (flashback|escape))/.test(
        text,
      ) ||
      /\b(put|return) [^.]*\bcards? from (your|a|all|target player's) graveyards? (onto the battlefield|on top of|into|to)/.test(
        text,
      ) ||
      /search your (library and\/or graveyard|graveyard and\/or library)/.test(text) ||
      /exiles? all creature cards from (all|their) graveyards[^.]*\. [^.]*onto the battlefield/.test(
        text,
      ) ||
      // "… card com mana value 3 … from your graveyard" (Sun Titan) e "escolha cartas no seu
      // cemitério … devolva" (Victimize).
      /return [^.]*\bcards?\b[^.]* from your graveyard/.test(text) ||
      /target [^.]*cards? in your graveyard[^.]*\. [^.]*return/.test(text) ||
      // "Até um/dois alvos" e a própria carta voltando do cemitério (Squee, Sephiroth).
      /return (up to (one|two|three|x) )?(other )?target [^.]*cards? from your graveyard|return up to (one|two|three|x) [^.]*cards? from your graveyard|return (this card|it) from your graveyard/.test(
        text,
      ) ||
      // Volta quando morre (Athreos, Yedora) ou escolhe uma criatura no cemitério (Meren).
      /creature you (control|own) dies, (you may )?return it|target creature card in your graveyard[^.]*\. [^.]*return it/.test(
        text,
      ),
    // Saída de sacrifício pela tag ou pelo texto ("Sacrifice a creature: …").
    sacOutlet:
      tag('sacrifice-outlet') ||
      /sacrifice (a|an|another|one|two|three|x|any number of) (other )?[a-z ,]*?(creature|artifact|permanent|token)s?[^:.]*:/.test(
        text,
      ),
    selfMill: tag('self-mill') || /\bmill (a|one|two|three|four|five|x|\d+) cards?\b/.test(text),
    lock,
    tutor,
    tokens: tokensOf(text),
    // Vínculo, "sempre que…/no início… você ganha vida", ou Comida criada de novo a cada turno.
    repeatLifegain:
      (has(keywords, 'Lifelink') ||
        // Vínculo dado ao time ou às fichas (Teysa, Odric).
        /(creatures|creature tokens|[a-z]+s) you control (have|gain)[^.]*\blifelink\b/.test(text) ||
        // O ganho é o efeito (depois da vírgula), não a condição ("sempre que você ganhar vida").
        /\b(whenever|at the beginning of)\b[^.]*,[^.]*\byou gain (\d+|x|that much)? ?life\b/.test(
          text,
        ) ||
        // Comida (não "Comida ou Tesouro": aí conta o Tesouro).
        /\b(whenever|at the beginning of)\b[^.]*create (a|one|two|\d+) food tokens?(?! or)/.test(
          text,
        )) &&
      // Ganho por criatura que entra conta em `etb` (um evento por criatura, não por turno).
      !/whenever (a|another|one or more)( other)? (nontoken )?creatures? (you control )?enters?[^.]*you gain/.test(
        text,
      ),
    lifegainDrain: /whenever you gain (one or more )?life[^.]*each opponent loses/.test(text)
      ? 3
      : /whenever you gain (one or more )?life[^.]*(target opponent|target player)[^.]*loses/.test(
            text,
          )
        ? // "Perde a mesma quantidade" (Sanguine Bond): ~2 por ganho, na média.
          /loses that much life/.test(text)
          ? 2
          : 1
        : 0,
    ringTempts: /the ring tempts you/.test(text),
    artifactTokens: artifactTokensOf(text),
    tokenDoubler:
      /tokens? would be created under your control|would create one or more tokens/.test(text)
        ? {
            double: /twice that many/.test(text),
            // "Mais uma ficha de um tipo" a cada criação (Peregrin: Comida; Donatello: Mutagen).
            plus:
              ARTIFACT_TOKEN_KINDS.find((k) => {
                const m = text.match(/(plus|and) (a|an|an additional) ([a-z]+) token/);
                return m ? ARTIFACT_TOKEN_PATTERNS[k].test(`${m[3]} tokens`) : false;
              }) ?? null,
          }
        : null,
    // Fichas-cópia (também no plural: Rionya) e clones que entram como cópia (Sakashima, Chameleon).
    copies:
      /tokens? that(?:'?s| are) (?:a )?cop(?:y|ies) of|enter as a copy of (?:another |any |a )?creature/.test(
        text,
      )
        ? {
            repeat:
              /(\b(whenever|at the beginning of)\b|\{t\}[^:]*:)[^.]*tokens? that(?:'?s| are) (?:a )?cop/.test(
                text,
              ),
          }
        : null,
    etb: etbOf(text),
    anthemSize: anthemSizeOf(text, tag('anthem')),
    attackDrain: attackDrainOf(text),
    attackDouble:
      /creature attacking causes a triggered ability[^.]*triggers? an additional time/.test(text),
    commanderSplash:
      /whenever a commander you control deals combat damage to an opponent, it deals that much damage to each other opponent/.test(
        text,
      ),
    upkeepDrain: (() => {
      const m = text.match(
        /at the beginning of (?:your|each opponent's|each player's|each) (?:upkeep|end step)[^.]*?(?:each opponent loses (\d+) life|deals (\d+) damage to (?:that player|each opponent))/,
      );
      // Condicional ("if there are thirty or more counters…", Lux Artillery) não conta, nem a
      // habilidade entre aspas de uma ficha criada (Kuja: a ficha drena, não o gatilho).
      return m && !/,? if /.test(m[0]) && !m[0].includes('"') ? 3 * Number(m[1] ?? m[2]) : 0;
    })(),
    equipBoost: Number(
      text.match(
        /creatures? you control gets? \+(\d+)\/\+0 for each equipment attached to it/,
      )?.[1] ?? 0,
    ),
    revealDrain:
      text.match(
        /whenever an? ([a-z]+)(?: or [a-z]+)? you control deals combat damage to a player[^\n]*each opponent loses life equal to (that card's|its) mana value/,
      )?.[1] ?? null,
    // "Sempre que esta ou outra criatura morrer, cada oponente perde N" (Zulaport, Blood Artist).
    deathDrain: (() => {
      const m = text.match(
        /whenever [^.]*creatures?[^.]*\bdies?\b[^.]*(each opponent|target player|target opponent) loses (\d+|x)/,
      );
      if (!m) return 0;
      const n = m[2] === 'x' ? 2 : Number(m[2]);
      return m[1] === 'each opponent' ? 3 * n : n;
    })(),
    spellDrain: (() => {
      const m = text.match(
        /whenever you cast (an|a) (instant|sorcery|instant or sorcery|noncreature) spell[^.]*deals (\d+) damage to each opponent/,
      );
      return m ? 3 * Number(m[3]) : 0;
    })(),
    dynamicMana: /add [^.]*for each (creature|[a-z]+ creature|[a-z]+) you control/.test(text)
      ? /for each (swamp|forest|island|mountain|plains|land)\b/.test(text)
        ? 'lands'
        : 'creatures'
      : /add (x mana|an amount of \{[wubrgc]\})[^.]*(greatest power|equal to [^.]*'s power)/.test(
            text,
          )
        ? 'power'
        : null,
    manaBoost: /whenever you tap an? (nonland permanent|creature|artifact) for mana, add/.test(
      text,
    ),
    combatDouble:
      /gets \+x\/\+x until end of turn, where x is (that|its|this) creature's power/.test(text),
    manland: (() => {
      if (!front.includes('land')) return 0;
      const m = text.match(/becomes an? (\d+|x)\/(\d+|x)[^.]*creature/);
      return m ? (m[1] === 'x' ? 3 : Number(m[1])) : 0;
    })(),
    sacValue: sacValueOf(text),
    sacCost: (() => {
      const m = text.match(
        /as an additional cost to cast this spell, sacrifice (a|an) (creature|artifact|land)/,
      );
      return m ? (m[2] as 'creature' | 'artifact' | 'land') : null;
    })(),
    ritualMana:
      !front.includes('creature') && /\b(instant|sorcery)\b/.test(front)
        ? (text.match(/^add ((?:\{[wubrgc]\})+)/m)?.[1]?.match(/\{/g)?.length ?? 0)
        : // Mana tirada da mão (Elvish e Simian Spirit Guide): um ritual de custo 0.
          (text.match(/exile [^.:]* from your hand: add ((?:\{[wubrgc]\})+)/)?.[1]?.match(/\{/g)
            ?.length ?? 0),
    attachBonus: (() => {
      if (!/equipment|aura/.test(front)) return 0;
      // "+1/+1 para cada terreno" (Blackblade) ≈ 5; "para cada cor" (Conqueror's Flail) ≈ 3.
      const per = text.match(
        /(equipped|enchanted) creature gets \+(\d+)\/\+\d+ for each (land|color)/,
      );
      if (per) return Number(per[2]) * (per[3] === 'land' ? 5 : 3);
      const m = text.match(/(equipped|enchanted) creature gets \+(\d+)\/\+\d+/);
      if (m) return Number(m[2]);
      // "Poder e resistência base N/N" (Wrecking Ball Arm): o que passa de uma criatura comum (~3).
      const base = text.match(
        /(equipped|enchanted) creature has base power and toughness (\d+)\/\d+/,
      );
      return base ? Math.max(0, Number(base[2]) - 3) : 0;
    })(),
    landfall: landfallOf(text),
    extraLands: /play two additional lands/.test(text)
      ? 2
      : /play an additional land on each of your turns/.test(text)
        ? 1
        : 0,
    spellPump: (() => {
      const m = text.match(
        /whenever you cast an? (instant or sorcery|noncreature) spell[^.]*creatures you control get \+(\d+)\/\+\d+/,
      );
      if (m) return Number(m[2]);
      return /creatures you control have prowess/.test(text) ? 1 : 0;
    })(),
    spellPumpSelf: (() => {
      if (has(keywords, 'Prowess')) return 1;
      const m = text.match(
        /whenever you cast (or copy )?an? (instant or sorcery|noncreature|instant|sorcery) spell[^.]*\b(this creature|[a-z',-]+(?: [a-z',-]+)?) gets \+(\d+|x)\/\+\d+/,
      );
      if (!m || /target creature|creatures you control/.test(m[0])) return 0;
      // "+X/+0, onde X é o custo da mágica": uns 2 em média.
      return m[4] === 'x' ? 2 : Number(m[4]);
    })(),
    attackPump: (() => {
      // Melee: +1/+1 por oponente atacado (ataca um por vez na partida solo).
      if (has(keywords, 'Melee')) return 1;
      const m = text.match(
        /whenever [^,.]* attacks[^,.]*, (it|this creature|[a-z',-]+) gets \+(\d+)\/\+\d+ until end of turn/,
      );
      return m && !/creatures you control|another|each/.test(m[0]) ? Number(m[2]) : 0;
    })(),
    equippedDoubleStrike:
      /(enchanted or equipped|equipped or enchanted)[^.]*(have|gains?) double strike/.test(text) ||
      // Equipamento ou aura que dá golpe duplo (Genji Glove, Embercleave).
      (/equipment|aura/.test(front) &&
        /(equipped|enchanted) creature (gets [^.]*and )?has [^.]*double strike/.test(text)) ||
      /that's enchanted or equipped attacks, that creature gains double strike/.test(text),
    // A cópia pode vir na frase seguinte ("If you do, copy that spell": Aziza).
    spellCopy:
      // Também em lista (Jin-Gitaxias: "an artifact, instant, or sorcery spell").
      /whenever you cast an? (?:[a-z]+,? )*(?:or )?(instant|sorcery) spell[^\n]*copy (that|it)/.test(
        text,
      ),
    fixer:
      front.includes('land') &&
      ((card.producedMana ?? []).filter((c) => c !== 'C').length >= 2 ||
        /one mana of any color|add \{[wubrg]\} or \{[wubrg]\}|each land is an? /.test(text) ||
        /search your library for an? [^.]*(\bor\b|basic land)/.test(text)),
    // O Anel saqueia; Pista, Sangue, Junk e Shard compram ou filtram.
    draw:
      role('draw') ||
      // Monarca e iniciativa: uma compra a mais por turno enquanto durar.
      /you become the monarch|take the initiative/.test(text) ||
      // Compra de uma vez ou em laço (Brainstorm, Faithless Looting), não só motores: quem compra é
      // você (não o oponente).
      /(?<!(opponent|controller) )\bdraws? (a|one|two|three|four|five|six|seven|x|\d+|that many) (additional )?cards?/.test(
        text,
      ) ||
      /\bdraws? cards equal to\b/.test(text) ||
      // "Ponha na sua mão" (Fact or Fiction, Necropotence, Eternal Witness), sem ser busca de
      // terreno nem tutor.
      (/\b(put|return)s? [^.]*\binto your hand\b/.test(text) &&
        !/search your library|basic land|land cards? into your hand/.test(text)) ||
      // Jogar do topo do grimório (Bolas's Citadel, Mystic Forge) ou exilar o topo para jogar
      // (Ragavan, Light Up the Stage).
      /(play|cast) [^.]*from the top of your library/.test(text) ||
      // Jogar cartas do oponente (Gonti, Tinybones, Plargg and Nassari): cartas a mais.
      /exile one of them face down[^.]*\. you may cast that card/.test(text) ||
      /you may cast target [^.]*card from that player's graveyard/.test(text) ||
      /you may cast (up to two spells|[^.]*spells?) from among the other cards exiled/.test(text) ||
      // Dar cascata às suas mágicas (Zhulodok): uma mágica a mais de graça.
      /spells you cast [^.]*have "?cascade/.test(text) ||
      /exile the top (card|two cards|\w+ cards) of [^.]*library[^.]*\. [^.]*you may (play|cast)/.test(
        text,
      ) ||
      // Compra por exílio ("exile the top N cards… you may play/cast them": Etali, Dragonhawk).
      /exile the top (a|an|one|two|three|x|\d+)?[^.]*cards? of your library[^.]*\.?[^.]*you may (play|cast)/.test(
        text,
      ) ||
      // Motores de compra: "sempre que / no início de … compre" (Rhystic Study, Phyrexian Arena,
      // Sylvan Library, Guardian Project, Skullclamp).
      /\b(whenever|at the beginning of)\b[^.]*\b(you )?(may )?draws? (a|an|one|two|three|that many|\d+|an additional|two additional) (additional )?cards?/.test(
        text,
      ) ||
      // Cavar: "olhe as N do topo e ponha (uma/várias) de certo tipo na mão ou no campo"
      // (Gilgamesh, Astor, Impulse).
      /look at the top (two|three|four|five|six|seven|eight|nine|ten|x|\d+) cards of your library[^.]*\. [^.]*(put|reveal) [^.]*(into your hand|onto the battlefield)/.test(
        text,
      ) ||
      // Mecânicas de coleção que compram ou trazem cartas: connive, explore, discover, cascade, seek.
      CARD_ADVANTAGE_KEYWORDS.some((k) => has(keywords, k)) ||
      // Habilidade de virar que compra (Loran, Kwain) e constellation que compra.
      /\{t\}[^:\n]*:[^\n]*\bdraws? (a|one|two|three|\d+) cards?/.test(text) ||
      /whenever (an|another) enchantment (you control )?enters[^.]*\bdraw/.test(text) ||
      // Compra ao conjurar certo tipo de mágica (Sram: Aura, Equipamento ou Veículo).
      /whenever you cast an? [a-z, ]*spell, draw a card/.test(text) ||
      // Compra ao sacrificar (Ayara) ou a cada terreno (Aesi).
      /sacrifice [^:\n]*:[^\n]*\bdraw (a|one|two) cards?/.test(text) ||
      /(landfall —|whenever a land (you control )?enters)[^.]*\b(draw a card|you may draw)/.test(
        text,
      ) ||
      // Compra a cada ataque ou dano de combate a jogador (Toski, Bident of Thassa).
      /(attacks?|deals combat damage to (a|an opponent|a player))[^.]*\bdraw (a|one|two) cards?/.test(
        text,
      ) ||
      /the ring tempts you/.test(text) ||
      /create[^.]*\b(clue|blood|junk|shard) tokens?|\binvestigate\b/.test(text),
    // Tesouro é mana; reduzir custo também adianta (contam como ramp, além da tag do Tagger).
    ramp:
      role('ramp') ||
      // Criaturas ou fichas que viram fonte de mana (Cryptolith Rite, Jaheira).
      /\b(creatures|tokens) you control have "?\{t\}: add/.test(text) ||
      // Conjurar de graça todo turno (Zaffai) ou sempre (Omniscience) é mana a mais.
      /you may cast spells from your hand without paying their mana costs/.test(text) ||
      /(once (during )?each of your turns|whenever|at the beginning of)[^.]*cast [^.]*without paying (its|their) mana costs?/.test(
        text,
      ) ||
      // Desvirar terrenos ou permanentes é mana a mais (Patron of the Orochi, Ioreth, Seedborn).
      /\buntap (all|target|another target|up to (two|three|four|five|x|\d+) target|each) (lands?|forests?|islands?|swamps?|mountains?|plains|permanents?|artifacts?)\b/.test(
        text,
      ) ||
      /untap all permanents you control during each other player's untap step/.test(text) ||
      // Buscar terreno para o campo (Rampant Growth, Cultivate), também pelo texto.
      /search your library for [^.]*(land|forest|island|swamp|mountain|plains)[^.]*cards?[^.]*onto the battlefield/.test(
        text,
      ) ||
      // Mana a mais quando um terreno é virado (Wild Growth, High Tide, Crypt Ghast) ou mana que
      // cresce (Cabal Coffers, Selvala).
      /tapped for mana, (its controller )?adds? (an additional|one additional|that much)/.test(
        text,
      ) ||
      /causes you to add [^.]*, add an additional/.test(text) ||
      /\badd [^.]*for each [a-z ]+ you control|\badd (x mana|an amount of \{[wubrgc]\})/.test(
        text,
      ) ||
      // Terrenos a mais (Explore, Azusa), da mão para o campo (Spelunking) ou de volta do
      // cemitério (Splendid Reclamation).
      /play (an|two|three) additional lands?/.test(text) ||
      /put (a|up to (one|two)|any number of) (land|permanent) cards? (with [^.]*)?from your hand onto the battlefield/.test(
        text,
      ) ||
      /return (all|up to (one|two|three|x)|target)? ?land cards? from your graveyard (to|onto) the battlefield/.test(
        text,
      ) ||
      /create[^.]*\b(treasure|gold|powerstone|lander) tokens?|create[^.]*land tokens?|eldrazi (spawn|scion)/.test(
        text,
      ) ||
      /spells? (you cast )?costs? \{\d+\} less|costs? \{\d+\} less to cast/.test(text),
  };
}
