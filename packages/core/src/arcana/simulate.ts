/**
 * Bracket Arcana (fase 3): simulação de partidas solo ("goldfish"). Sem oponentes interagindo:
 * mede quando o motor do deck fica pronto e em que turno o deck venceria sozinho ("turno de
 * ouro"). Determinística: a mesma semente dá o mesmo resultado.
 *
 * Modelo (de propósito simples, ver o desenho): comandante na zona de comando; mão de 7 com
 * mulligan (mantém 2 a 5 terrenos; o primeiro é grátis; até dois); a cada turno compra, joga um
 * terreno e conjura na ordem ramp → compra → motor/comandante → tutores → ameaças. Dano: as
 * criaturas que já estavam em jogo (ou com ímpeto) atacam; alvo 120 de vida (três oponentes),
 * 30 marcadores de veneno ou 21 de dano de comandante.
 */
import {
  cardFeatures,
  type ArcanaCardInput,
  type ArtifactTokenKind,
  type CardFeatures,
  rulesText,
} from './features';

export interface SimCardInput extends ArcanaCardInput {
  manaCost?: string | null;
  producedMana?: readonly string[] | null;
  /** Faces da carta (aventura: a criatura e a mágica da aventura, cada uma com o seu custo). */
  faces?:
    | readonly {
        name: string;
        manaCost: string | null;
        typeLine: string;
        oracleText: string | null;
        power?: string | null;
        toughness?: string | null;
      }[]
    | null;
}

export interface GoldfishDeck {
  commanders: readonly SimCardInput[];
  /** As outras cartas (99 num deck completo). */
  library: readonly SimCardInput[];
  /** Nomes das peças do motor (precisam estar todas em jogo). Vazio: sem motor. */
  engine: readonly string[];
  /** `all` (padrão): todas as peças; `any`: basta uma (rota de vitória com várias cartas). */
  engineMode?: 'all' | 'any';
  /** Combo que vence: com as peças em jogo e a mana para ativar, vence no turno. */
  winCombo?: { pieces: readonly string[]; mana?: number } | null;
  /**
   * Vários conjuntos de peças (ex.: os combos de um deck de cEDH): o motor fica pronto com
   * qualquer um completo, e cada um vence quando completo. Vale no lugar de `engine`/`winCombo`.
   */
  engineSets?: readonly (readonly string[])[];
  /**
   * Peças usadas no cemitério (Necrotic Ooze com Devoted Druid): contam como prontas desde que
   * estejam na mão ou já tenham sido usadas (os decks que as usam têm descarte e Entomb).
   */
  graveyardPieces?: readonly string[];
  /** Cores do deck (terrenos sem `producedMana`, como fetchlands, geram estas). */
  colorIdentity?: readonly string[];
}

export interface GoldfishOptions {
  games?: number;
  seed?: number;
  maxTurns?: number;
  /** Mesa: de 4 (Commander, o padrão) ou duelo (Duel Commander, 20 de vida). */
  table?: ArcanaTable;
  /**
   * Combate contra a mesa (proposta em docs/arcana/proposta-interacao.md, opção A): os oponentes
   * bloqueiam os maiores atacantes sem evasão. Desligado: partida solo (o padrão).
   */
  blockers?: boolean;
  /**
   * Remoção do motor (opção B da proposta de interação): depois que o motor fica pronto, cada
   * oponente remove a peça mais valiosa em jogo com `removalChance` por turno. Usada só para a
   * Resiliência e a Proteção (a Velocidade e a Força vêm da simulação sem remoção).
   */
  removal?: boolean;
}

export interface GoldfishResult {
  games: number;
  /** Mediana do turno em que o motor fica pronto; `null` se na maioria das partidas não fica. */
  engineTurn: number | null;
  /** Mediana do turno da vitória sem interação; `null` se na maioria não vence até o limite. */
  goldTurn: number | null;
  /** Mediana do maior dano num turno. */
  peakDamage: number;
  /** Dano médio por turno, a partir do turno do motor (ou do primeiro, sem motor). */
  damagePerTurn: number;
  /**
   * Pico e dano por turno em vida equivalente: o dano de comandante mata com 21 em vez de 40 e
   * vale 120/63 ≈ 1,9 (como o veneno vale 4). A nota de Força usa estes; os números mostrados são
   * os reais (`peakDamage`, `damagePerTurn`).
   */
  peakWeighted: number;
  damagePerTurnWeighted: number;
  /** Fração das partidas com o motor pronto até o turno 6. */
  engineByTurn6: number;
  /** Fração acumulada das partidas vencidas até cada turno (índice 0 = turno 1). */
  winsByTurn: number[];
  /** Com `removal`: tentativas de remoção por partida e a fração impedida pela proteção. */
  removalAttempts?: number;
  removalStopped?: number | null;
}

/**
 * A mesa da simulação. Os efeitos de "cada oponente" já vêm contados três vezes (mesa de 4, 120
 * de vida); o duelo (Duel Commander) usa a mesma escala: o dano a um alvo só vale três vezes e
 * vence em 60 (= 3 × 20 de vida), então "cada oponente perde 2" vale o mesmo que 2 de dano.
 */
export type ArcanaTable = 'multiplayer' | 'duel';
interface TableRules {
  /** Vida equivalente para vencer (na escala dos efeitos de "cada oponente" × 3). */
  life: number;
  /** Quanto vale o dano a um alvo só (combate, mágica num alvo). */
  single: number;
  /** Vida por marcador de veneno: 30 marcadores na mesa de 4; 10 no duelo (20 de vida). */
  poisonPerLife: number;
  /** Vida por carta moída (por oponente): ~80 cartas ≈ 40; no duelo ~93 ≈ 20. */
  millPerLife: number;
  /** Moer "target player" vale um oponente; "each" vale três (no duelo, o único oponente). */
  millSingle: number;
  /** Peso a mais do dano de comandante (21 mata um oponente de 40); no duelo, 21 > 20: nenhum. */
  commanderBonus: number;
  /** Provocar só faz sentido com outros oponentes. */
  goad: boolean;
  /** Oponentes na mesa: cada um põe um bloqueador por turno a partir do 3º, até dois. */
  opponents: number;
  /** Chance de cada oponente remover a peça mais valiosa do motor, por turno (com `removal`). */
  removalChance: number;
  /**
   * Fator dos valores de dano que a nota de Força usa. Duelo: 1 (os valores já vêm na escala × 3
   * por dentro); calibrado em 04/12/2026 para a Força média dos 20 decks de referência no duelo
   * (6,2) ficar perto da da mesa de 4 (5,9). Com × 2 (120/60), o duelo saturava em 9 e 10.
   */
  powerScale: number;
  /**
   * Vitória antes do motor conta o motor como pronto naquele turno. No duelo (20 de vida) isso é
   * comum e, sem a regra, o motor "nunca" ficaria pronto; na mesa de 4, fica como está (mudaria a
   * calibração).
   */
  engineOnWin: boolean;
}
const TABLES: Record<ArcanaTable, TableRules> = {
  multiplayer: {
    life: 120,
    single: 1,
    poisonPerLife: 4,
    millPerLife: 0.5,
    millSingle: 1,
    commanderBonus: 120 / (3 * 21) - 1,
    goad: true,
    opponents: 3,
    removalChance: 0.25,
    powerScale: 1,
    engineOnWin: false,
  },
  duel: {
    life: 60,
    single: 3,
    poisonPerLife: 2,
    millPerLife: 20 / 93,
    millSingle: 3,
    commanderBonus: 0,
    goad: false,
    opponents: 1,
    removalChance: 0.25,
    powerScale: 1,
    engineOnWin: true,
  },
};
/** Bloqueadores por oponente no combate, no máximo (ver o combate). */
const BLOCKERS_PER_OPPONENT = 2;
const COLORS = ['W', 'U', 'B', 'R', 'G'];

/** Gerador pseudoaleatório com semente (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Custo: genérico + um conjunto de cores aceitas por símbolo colorido. */
interface Cost {
  generic: number;
  pips: string[][];
}

export function parseManaCost(manaCost: string | null | undefined): Cost {
  const cost: Cost = { generic: 0, pips: [] };
  const front = (manaCost ?? '').split('//')[0]!;
  for (const [, raw] of front.matchAll(/\{([^}]+)\}/g)) {
    const s = raw!.toUpperCase();
    if (/^\d+$/.test(s)) cost.generic += Number(s);
    else if (s === 'X' || s === 'Y' || s.endsWith('/P'))
      continue; // X = 0; phyrexiano paga com vida
    else if (s === 'S') cost.generic += 1;
    else if (s.includes('/')) {
      const parts = s.split('/');
      const colors = parts.filter((p) => COLORS.includes(p) || p === 'C');
      // {2/W}: a cor (mais barato); {W/U}: qualquer das duas.
      cost.pips.push(colors.length ? colors : ['C']);
    } else cost.pips.push([s]);
  }
  return cost;
}

interface Prepared {
  name: string;
  /** Linha de tipo em minúsculas (tribo: "ninja" da Yuriko). */
  typeLine: string;
  cmc: number;
  f: CardFeatures;
  cost: Cost;
  /** Ninjutsu/Sneak: custo alternativo trocando por um atacante (ver `CardFeatures.swapCost`). */
  swapCost: Cost | null;
  isLand: boolean;
  isCreature: boolean;
  isPermanent: boolean;
  haste: boolean;
  grantsHaste: boolean;
  infect: boolean;
  /** Fonte de mana: cores e quantidade por turno. */
  source: { colors: string[]; amount: number; entersTapped: boolean } | null;
  /**
   * Fonte que não desvira sozinha (Mana Vault, Grim Monolith): dá a mana ao entrar e depois para
   * (pagar para desvirar quase não rende mana a mais).
   */
  noUntap: boolean;
  /** Ramp que busca terrenos: quantos vão para o campo e quantos para a mão. */
  fetchLands: { battlefield: number; hand: number } | null;
  drawOnce: number;
  drawEach: number;
  /** Dano direto ao ser conjurada (instantâneas e feitiços). */
  burn: number;
  /** A mágica de dano atinge cada oponente (já contada três vezes em `burn`). */
  burnEach: boolean;
  overrunBonus: number;
  poisonTeam: boolean;
  /** Só responde ameaças (fica na mão no goldfish). */
  answerOnly: boolean;
  /**
   * Saga: o efeito de cada capítulo, como uma mágica de graça (I ao entrar, II no turno
   * seguinte…; depois do último, a saga é sacrificada). `null` se não for saga.
   */
  chapters: Prepared[] | null;
  /** Aventura: a mágica da outra face, com o custo dela (a carta é a criatura). */
  adventure: Prepared | null;
  /**
   * Carta que transforma (a face de trás não tem custo: Delver, Esika, Sephiroth): a face de trás,
   * que o permanente vira depois de dois turnos seus em jogo (a condição real varia; aproximado).
   */
  back: Prepared | null;
}

const WORD_NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
const toNumber = (s: string) => WORD_NUMBERS[s] ?? Number(s);

function prepare(card: SimCardInput, identity: string[]): Prepared {
  // Aventura: a carta é a criatura (face da frente); a mágica da aventura, com o custo dela, vai
  // primeiro e manda a carta para o exílio, de onde a criatura é conjurada depois.
  const adventureFace =
    card.faces?.length === 2 && /adventure/i.test(card.faces[1]!.typeLine) ? card.faces[1]! : null;
  if (adventureFace) {
    const front = card.faces![0]!;
    const creature = prepare(
      {
        ...card,
        manaCost: front.manaCost,
        typeLine: front.typeLine,
        oracleText: front.oracleText,
        faces: null,
      },
      identity,
    );
    const cost = parseManaCost(adventureFace.manaCost);
    creature.adventure = prepare(
      {
        name: `${card.name} (aventura)`,
        manaCost: adventureFace.manaCost,
        cmc: cost.generic + cost.pips.length,
        typeLine: adventureFace.typeLine,
        oracleText: adventureFace.oracleText,
      },
      identity,
    );
    return creature;
  }
  const f = cardFeatures(card);
  // Sem o lembrete entre parênteses (o do Tesouro fala em "{T}, Sacrifice…: Add").
  const text = rulesText(card.oracleText);
  const type = card.typeLine.toLowerCase().split('//')[0]!;
  const isLand = type.includes('land');
  // Mana tirada da mão (Spirit Guide): vira um ritual de custo 0, nunca a criatura (quase
  // ninguém conjura um 2/2 por 3).
  const pitch = f.ritualMana > 0 && /from your hand: add/.test(text);
  const isCreature = type.includes('creature') && !pitch;
  const isPermanent = !type.includes('instant') && !type.includes('sorcery') && !pitch;

  let source: Prepared['source'] = null;
  const produced = (card.producedMana ?? []).filter((c) => c);
  const tapAbility = text.match(/\{t\}(?:, [^:]*)?: add ([^.]*)/);
  if (isLand || (isPermanent && tapAbility)) {
    const symbols = tapAbility ? (tapAbility[1]!.match(/\{[^}]+\}/g)?.length ?? 1) : 1;
    const colors = produced.length ? produced : identity.length ? identity : ['C'];
    source = {
      colors,
      amount: Math.max(1, symbols),
      entersTapped: /enters (the battlefield )?tapped/.test(text) && !/unless/.test(text),
    };
  }

  let fetchLands: Prepared['fetchLands'] = null;
  if (
    !isLand &&
    /search your library for[^.]*land/.test(text) &&
    /onto the battlefield/.test(text)
  ) {
    const many = /put (them|those cards) onto the battlefield/.test(text);
    const upTo = text.match(/up to (two|three|\d+) [^.]*land/);
    fetchLands = {
      battlefield: many && upTo ? toNumber(upTo[1]!) : 1,
      hand: /the other into your hand/.test(text) ? 1 : 0,
    };
  }

  const repeated = /\b(whenever|at the beginning of)\b[^.]*draw/.test(text);
  const drawMatch = text.match(/\bdraws? (a|an|one|two|three|four|\d+) cards?/);
  const drawn = drawMatch ? toNumber(drawMatch[1]!) : f.draw ? 1 : 0;
  const putBack = text.match(/put (two|three|\d+) cards from your hand on top/);
  const drawOnce = repeated
    ? 0
    : Math.max(drawn > 0 ? 1 : 0, drawn - (putBack ? toNumber(putBack[1]!) : 0));

  const burnMatch = text.match(
    /deals? (\d+) damage to (any target|each opponent|target (player|opponent))/,
  );
  const burnEach = burnMatch?.[2] === 'each opponent';
  const burn = !isPermanent && burnMatch ? Number(burnMatch[1]) * (burnEach ? 3 : 1) : 0;
  const pump = text.match(/creatures you control get \+(\d+|x)\/\+/);

  return {
    name: card.name,
    typeLine: card.typeLine.toLowerCase(),
    cmc: card.cmc,
    f,
    cost: pitch ? { generic: 0, pips: [] } : parseManaCost(card.manaCost),
    noUntap: /doesn't untap during your untap step/.test(text),
    swapCost: f.swapCost ? parseManaCost(f.swapCost.cost) : null,
    isLand,
    isCreature,
    isPermanent,
    haste: (card.keywords ?? []).includes('Haste'),
    grantsHaste: /(creatures you control|equipped creature) (have|has|gain|gains)[^.]*haste/.test(
      text,
    ),
    infect: f.damage.includes('poison') && isCreature,
    source,
    fetchLands,
    drawOnce,
    // Compra ao conjurar conta a cada mágica (em `cast`), não uma por turno.
    drawEach: repeated && (f.draw || drawMatch) && !f.castDraw && !f.enterDraw ? 1 : 0,
    burn,
    burnEach,
    overrunBonus: f.overrun ? (pump && pump[1] !== 'x' ? Number(pump[1]) : 3) : 0,
    poisonTeam: f.overrun && f.damage.includes('poison') && !isCreature,
    answerOnly: f.answers.length > 0 && f.damage.length === 0 && !f.ramp && !f.draw,
    chapters: type.includes('saga') ? sagaChapters(card, text, identity) : null,
    adventure: null,
    back: transformBack(card, identity),
  };
}

/**
 * Face de trás de uma carta que transforma: tem duas faces, a de trás sem custo e que não é
 * terreno (MDFC tem custo nas duas faces ou um terreno atrás; aventura é tratada à parte).
 */
function transformBack(card: SimCardInput, identity: string[]): Prepared | null {
  const back = card.faces?.length === 2 ? card.faces[1]! : null;
  if (!back || back.manaCost || /\b(land|adventure)\b/i.test(back.typeLine)) return null;
  return prepare(
    {
      name: card.name,
      manaCost: card.faces![0]!.manaCost,
      cmc: card.cmc,
      typeLine: back.typeLine,
      oracleText: back.oracleText,
      // Poder da face de trás (cache antigo sem ele: herda o da frente).
      power: /creature/i.test(back.typeLine) ? (back.power ?? card.power) : null,
      toughness: back.toughness ?? card.toughness,
      faces: null,
    },
    identity,
  );
}

const ROMAN: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6 };

/** Capítulos de uma saga ("I — …", "II, III — …"), cada um como uma mágica de graça. */
function sagaChapters(card: SimCardInput, text: string, identity: string[]): Prepared[] | null {
  const effects: string[] = [];
  for (const line of text.split('\n')) {
    const m = line.match(/^((?:i|ii|iii|iv|v|vi)(?:, (?:i|ii|iii|iv|v|vi))*) — (.+)$/);
    if (!m) continue;
    for (const roman of m[1]!.split(', ')) effects[ROMAN[roman]! - 1] = m[2]!;
  }
  if (!effects.length) return null;
  return Array.from({ length: effects.length }, (_, i) =>
    prepare(
      {
        name: `${card.name} (${i + 1})`,
        manaCost: '',
        cmc: 0,
        typeLine: 'Sorcery',
        oracleText: effects[i] ?? '',
      },
      identity,
    ),
  );
}

/** Tamanho do custo (genérico + símbolos coloridos), para comparar custos alternativos. */
const costSize = (cost: Cost) => cost.generic + cost.pips.length;

/** Paga um custo com as unidades de mana disponíveis (cada uma = cores que ela pode ser). */
/**
 * A mágica casa com os tipos de um redutor ou de um gatilho: "instant and sorcery" vale para
 * qualquer um dos dois; "noncreature" exclui; "colorless" exige custo sem cor; vazio = todas.
 */
function spellMatches(types: readonly string[], card: Prepared): boolean {
  const kinds = types.filter((t) => !t.startsWith('non') && t !== 'colorless');
  return (
    (kinds.length === 0 || kinds.some((t) => card.typeLine.includes(t))) &&
    types.every((t) => !t.startsWith('non') || !card.typeLine.includes(t.slice(3))) &&
    (!types.includes('colorless') || card.cost.pips.length === 0)
  );
}

function pay(cost: Cost, pool: string[][]): number[] | null {
  if (cost.generic + cost.pips.length > pool.length) return null;
  const used = new Set<number>();
  const pips = [...cost.pips].sort(
    (a, b) =>
      pool.filter((u) => u.some((c) => a.includes(c))).length -
      pool.filter((u) => u.some((c) => b.includes(c))).length,
  );
  for (const pip of pips) {
    let best = -1;
    for (let i = 0; i < pool.length; i++) {
      if (used.has(i) || !pool[i]!.some((c) => pip.includes(c))) continue;
      if (best < 0 || pool[i]!.length < pool[best]!.length) best = i;
    }
    if (best < 0) return null;
    used.add(best);
  }
  // Genérico: gasta primeiro as unidades menos flexíveis.
  const rest = pool
    .map((u, i) => [u.length, i] as const)
    .filter(([, i]) => !used.has(i))
    .sort((a, b) => a[0] - b[0]);
  if (rest.length < cost.generic) return null;
  for (let k = 0; k < cost.generic; k++) used.add(rest[k]![1]);
  return [...used];
}

/** Ficha de criatura (uma "carta" sintética por poder, para marcadores/anthem valerem nela). */
const TOKENS = new Map<string, Prepared>();
/** As "cartas" de ficha (para o sacrifício escolher fichas primeiro). */
const TOKEN_CARDS = new Set<Prepared>();
const tokenCard = (power: number, evasive = false): Prepared => {
  const key = `${power}${evasive ? ':voa' : ''}`;
  let token = TOKENS.get(key);
  if (!token) {
    token = prepare(
      {
        name: `Ficha ${power}/${power}${evasive ? ' voadora' : ''}`,
        cmc: 0,
        typeLine: 'Token Creature',
        power: String(power),
        toughness: String(power),
        keywords: evasive ? ['Flying'] : [],
      },
      [],
    );
    TOKENS.set(key, token);
    TOKEN_CARDS.add(token);
  }
  return token;
};
/** Terreno-ficha (Planeta, Powerstone, Lander, mana rock em ficha): mana de qualquer cor. */
let LAND_TOKEN: Prepared | null = null;
const landToken = (): Prepared =>
  (LAND_TOKEN ??= prepare(
    {
      name: 'Terreno-ficha',
      cmc: 0,
      typeLine: 'Token Land',
      producedMana: ['W', 'U', 'B', 'R', 'G'],
    },
    [],
  ));
/** Teto de criaturas em jogo (fichas): evita contas sem fim em decks que criam muitas. */
const MAX_CREATURES = 60;

interface Permanent {
  card: Prepared;
  sinceTurn: number;
  commander: boolean;
  /** Marcadores +1/+1 acumulados (decks de marcadores crescem a cada turno). */
  counters?: number;
  /** Turno em que entrou atacando e sem bloqueio (ninjutsu, sneak): os bloqueadores não param. */
  unblockedTurn?: number;
}

interface GameOutcome {
  removalAttempts: number;
  removalStopped: number;
  engineTurn: number | null;
  winTurn: number | null;
  peak: number;
  damageAfterEngine: number;
  turnsAfterEngine: number;
  peakWeighted: number;
  damageAfterEngineWeighted: number;
}

function playGame(
  commanders: Prepared[],
  library: Prepared[],
  engine: Set<string>,
  sets: string[][],
  combos: { pieces: string[]; mana: number }[],
  random: () => number,
  maxTurns: number,
  graveyard: ReadonlySet<string> = new Set(),
  table: TableRules = TABLES.multiplayer,
  tableBlocks = false,
  tableRemoval = false,
): GameOutcome {
  const shuffle = (cards: Prepared[]) => {
    const deck = [...cards];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [deck[i], deck[j]] = [deck[j]!, deck[i]!];
    }
    return deck;
  };
  const landsIn = (cards: Prepared[]) => cards.filter((c) => c.isLand).length;

  // Mulligan: o primeiro é grátis; no segundo, uma carta vai para o fundo; depois, mantém.
  let deck = shuffle(library);
  let hand = deck.splice(0, 7);
  for (let mulligan = 1; mulligan <= 2; mulligan++) {
    const lands = landsIn(hand);
    if (lands >= 2 && lands <= 5) break;
    deck = shuffle(library);
    hand = deck.splice(0, 7);
    if (mulligan === 2) {
      const tooMany = landsIn(hand) > 5;
      const pick = hand
        .map((c, i) => [c, i] as const)
        .filter(([c]) => (tooMany ? c.isLand : !c.isLand))
        .sort((a, b) => b[0].cmc - a[0].cmc)[0];
      if (pick) deck.push(...hand.splice(pick[1], 1));
    }
  }

  const command = [...commanders];
  const battlefield: Permanent[] = [];
  /** Cartas de aventura no exílio: a criatura pode ser conjurada de lá. */
  const onAdventure: Prepared[] = [];
  const played = new Set<string>(); // instantâneas e feitiços conjurados
  const inPlay = (name: string) =>
    played.has(name) ||
    battlefield.some((p) => p.card.name === name) ||
    (graveyard.has(name) && hand.some((c) => c.name === name));
  /** Quantas vezes o Anel tentou (O Senhor dos Anéis). */
  let ringTempts = 0;
  /** Mortes de criaturas até aqui (Black Market). */
  let deathsSoFar = 0;
  /** Monarca ou iniciativa: uma compra a mais por turno (ninguém rouba na partida solo). */
  let monarch = false;
  /** O que entrou e o que se ganhou neste turno (gatilhos de entrada e de ganho de vida). */
  const events = {
    lands: 0,
    deaths: 0,
    entered: 0,
    enteredPower: 0,
    gains: 0,
    grow: 0,
    spells: 0,
    tokens: [] as Permanent[],
  };
  /** Multiplicadores de fichas em jogo: o dobro (2, 4…) e as fichas a mais por criação. */
  const doublers = () => {
    let factor = 1;
    const plus: ArtifactTokenKind[] = [];
    for (const p of battlefield) {
      if (!p.card.f.tokenDoubler) continue;
      if (p.card.f.tokenDoubler.double) factor = Math.min(factor * 2, 4);
      if (p.card.f.tokenDoubler.plus) plus.push(p.card.f.tokenDoubler.plus);
    }
    return { factor, plus };
  };
  /** Criaturas viradas para mana neste turno (não atacam). */
  /** Bloqueadores da mesa no turno (só com `blockers`; ver o combate). */
  const blockersAt = (turn: number) =>
    tableBlocks && turn >= 3
      ? Math.min(table.opponents * (turn - 2), BLOCKERS_PER_OPPONENT * table.opponents)
      : 0;
  const tappedForMana = new Set<Permanent>();
  /** Compras por gatilho (ao conjurar, ao entrar) já feitas por cada motor neste turno. */
  const castDraws = new Map<Permanent, number>();
  const enter = (power: number, token: boolean, self: Permanent | null) => {
    events.entered += 1;
    events.enteredPower += Math.max(0, power);
    // Compra quando a criatura entra (Guardian Project, Garruk's Packleader): até 3 por motor
    // por turno, como a compra ao conjurar; a criatura não dispara o próprio gatilho.
    for (const p of battlefield) {
      const d = p.card.f.enterDraw;
      if (!d || p === self || power < d.minPower || (token && d.nontoken)) continue;
      const n = castDraws.get(p) ?? 0;
      if (n >= 3) continue;
      castDraws.set(p, n + 1);
      hand.push(...deck.splice(0, 1));
    }
  };
  const addCreatureTokens = (count: number, power: number, sinceTurn: number, evasive = false) => {
    const room = MAX_CREATURES - battlefield.filter((p) => p.card.isCreature).length;
    for (let k = 0; k < Math.min(count, room); k++) {
      const token: Permanent = { card: tokenCard(power, evasive), sinceTurn, commander: false };
      battlefield.push(token);
      events.tokens.push(token);
      enter(power, true, token);
    }
  };
  // Pool de mana do turno (definido a cada turno; fichas de mana entram nele).
  let pool: string[][] = [];
  const ANY_COLOR = ['W', 'U', 'B', 'R', 'G', 'C'];
  /** Efeito de fichas que não são criatura (ver `ArtifactTokenKind`). */
  const applyArtifactTokens = (kind: ArtifactTokenKind, n: number, turn: number) => {
    if (n <= 0) return;
    if (kind === 'mana') for (let k = 0; k < n; k++) pool.push(ANY_COLOR);
    else if (kind === 'source' || kind === 'land')
      for (let k = 0; k < n; k++)
        battlefield.push({ card: landToken(), sinceTurn: turn + 1, commander: false });
    else if (kind === 'food') events.gains += n;
    else if (kind === 'grow') events.grow += n;
    else hand.push(...deck.splice(0, Math.min(n, 3)));
  };
  const createArtifactTokens = (
    tokens: NonNullable<CardFeatures['artifactTokens']>,
    turn: number,
  ) => {
    const { factor, plus } = doublers();
    for (const kind of ['mana', 'source', 'land', 'food', 'grow', 'draw'] as const)
      applyArtifactTokens(kind, tokens[kind] * factor, turn);
    if (tokens.incubator) addCreatureTokens(factor, tokens.incubator, turn + 1);
    // "Mais uma ficha" (Peregrin, Donatello): uma por criação.
    for (const kind of plus) applyArtifactTokens(kind, 1, turn);
  };
  const addTokens = (
    tokens: NonNullable<CardFeatures['tokens']>,
    turn: number,
    evasive: boolean,
  ) => {
    const { factor, plus } = doublers();
    addCreatureTokens(tokens.count * factor, tokens.power, turn, evasive);
    for (const kind of plus) applyArtifactTokens(kind, 1, turn);
  };
  /** Ficha que é cópia da maior criatura em jogo (com ímpeto: ataca já). */
  const copyBiggest = (turn: number) => {
    const creatures = battlefield.filter((p) => p.card.isCreature);
    if (!creatures.length) return;
    const best = Math.max(...creatures.map((c) => (c.card.f.power ?? 0) + (c.counters ?? 0)));
    const { factor } = doublers();
    addCreatureTokens(factor, best, turn - 1);
  };
  let engineTurn: number | null = null;
  /** Remoções tentadas pelos oponentes e as impedidas pela proteção (com `removal`). */
  let removalAttempts = 0;
  let removalStopped = 0;
  let peak = 0;
  let damageAfterEngine = 0;
  let peakWeighted = 0;
  let weightedTotal = 0;
  let damageAfterEngineWeighted = 0;
  let turnsAfterEngine = 0;

  for (let turn = 1; turn <= maxTurns; turn++) {
    // Compra (no multijogador, todos compram no primeiro turno), mais as compras recorrentes.
    const draws = 1 + battlefield.reduce((n, p) => n + p.card.drawEach, 0) + (monarch ? 1 : 0);
    hand.push(...deck.splice(0, draws));

    Object.assign(events, {
      lands: 0,
      deaths: 0,
      entered: 0,
      enteredPower: 0,
      gains: 0,
      grow: 0,
      spells: 0,
      tokens: [],
    });
    // Terreno: prefere o que dá uma cor que falta para o que está na mão; desvirado. Com
    // terrenos a mais por turno (Azusa, Aesi), joga mais de um.
    const landDrops = 1 + battlefield.reduce((n, p) => n + p.card.f.extraLands, 0);
    for (let drop = 0; drop < landDrops; drop++) {
      const available = new Set(battlefield.flatMap((p) => p.card.source?.colors ?? []));
      const wanted = new Set(
        [...hand, ...command].flatMap((c) => c.cost.pips.flat()).filter((c) => !available.has(c)),
      );
      const landChoice = hand
        .map((c, i) => [c, i] as const)
        .filter(([c]) => c.isLand)
        .sort(
          ([a], [b]) =>
            (b.source?.colors.filter((c) => wanted.has(c)).length ?? 0) * 10 -
            (b.source?.entersTapped ? 1 : 0) -
            ((a.source?.colors.filter((c) => wanted.has(c)).length ?? 0) * 10 -
              (a.source?.entersTapped ? 1 : 0)),
        )[0];
      if (landChoice) {
        const [land, index] = landChoice;
        hand.splice(index, 1);
        battlefield.push({
          card: land,
          sinceTurn: land.source?.entersTapped ? turn + 1 : turn,
          commander: false,
        });
        events.lands += 1;
      }
    }

    // Mana do turno: fontes desviradas (criaturas e terrenos virados só no turno seguinte).
    pool = [];
    const creatureCount = battlefield.filter((p) => p.card.isCreature).length;
    const landCount = battlefield.filter((p) => p.card.isLand).length;
    const maxPower = battlefield
      .filter((p) => p.card.isCreature)
      .reduce((n, p) => Math.max(n, (p.card.f.power ?? 0) + (p.counters ?? 0)), 0);
    // Kinnan: cada permanente que não é terreno, virado para mana, dá uma a mais.
    const manaBoost = battlefield.some((p) => p.card.f.manaBoost);
    // Black Market: mana preta igual às mortes até aqui (os marcadores ficam).
    if (battlefield.some((p) => p.card.f.deathMana))
      for (let k = 0; k < Math.min(deathsSoFar, 12); k++) pool.push(['B']);
    // Cryptolith Rite, Jaheira: criaturas fracas (poder ≤ 1) viram fonte de mana e não atacam
    // neste turno (o jogador vira as que pouco batem).
    const creatureMana = battlefield.find((p) => p.card.f.creatureMana)?.card.f.creatureMana;
    tappedForMana.clear();
    castDraws.clear();
    if (creatureMana)
      for (const p of battlefield) {
        if (!p.card.isCreature || p.sinceTurn >= turn || p.card.source) continue;
        if (creatureMana === 'tokens' && !TOKEN_CARDS.has(p.card)) continue;
        if ((p.card.f.power ?? 0) + (p.counters ?? 0) > 1) continue;
        tappedForMana.add(p);
        pool.push(ANY_COLOR);
      }
    // Urza: cada artefato que não é fonte de mana (equipamento, ficha de Construto, Tesouro
    // guardado) vira uma mana da cor dele.
    const artifactMana = battlefield.find((p) => p.card.f.artifactMana)?.card.f.artifactMana;
    if (artifactMana)
      for (const p of battlefield)
        if (p.card.typeLine.includes('artifact') && !p.card.source && p.sinceTurn <= turn)
          pool.push([artifactMana]);
    for (const p of battlefield) {
      if (!p.card.source || p.card.noUntap) continue;
      const ready = p.card.isCreature ? p.sinceTurn < turn : p.sinceTurn <= turn;
      // Mana que cresce: por criatura (Gaea's Cradle, Elvish Archdruid) ou por terreno (Cabal
      // Coffers conta Pântanos: metade dos terrenos, aproximado).
      const amount =
        (p.card.f.dynamicMana === 'creatures'
          ? Math.max(1, creatureCount)
          : p.card.f.dynamicMana === 'lands'
            ? Math.max(1, Math.floor(landCount / 2))
            : p.card.f.dynamicMana === 'power'
              ? Math.max(1, maxPower)
              : p.card.source.amount) + (manaBoost && !p.card.isLand ? 1 : 0);
      if (ready) for (let k = 0; k < amount; k++) pool.push(p.card.source.colors);
    }
    // Landfall que dá mana (Dal R'El): uma por terreno que entrou.
    const landfallMana = battlefield.reduce((n, p) => n + (p.card.f.landfall?.mana ?? 0), 0);
    for (let k = 0; k < landfallMana * events.lands; k++) pool.push(ANY_COLOR);

    // Fichas de "a cada turno" que não são criatura (Tesouro, Comida, Pista…): antes de conjurar,
    // para a mana valer no turno.
    for (const source of [...battlefield]) {
      if (source.card.f.artifactTokens?.repeat && source.sinceTurn < turn)
        createArtifactTokens(source.card.f.artifactTokens, turn);
    }

    let overrun = 0;
    let poisonTeam = false;
    let burn = 0;
    /** Dano entre os oponentes por criaturas provocadas neste turno. */
    let goadDamage = 0;
    /** Cartas moídas (somando os oponentes) por mágicas conjuradas neste turno. */
    let milledNow = 0;
    /** Algo para sacrificar como custo: ficha primeiro, depois a menor criatura (não o comandante). */
    const fodder = (kind: 'creature' | 'artifact' | 'land'): Permanent | null => {
      if (kind === 'land') return battlefield.find((p) => p.card.isLand) ?? null;
      if (kind === 'artifact')
        return battlefield.find((p) => /artifact/i.test(p.card.name)) ?? null;
      const creatures = battlefield.filter((p) => p.card.isCreature && !p.commander);
      return (
        creatures.find((p) => TOKEN_CARDS.has(p.card)) ??
        creatures.sort((a, b) => (a.card.f.power ?? 0) - (b.card.f.power ?? 0))[0] ??
        null
      );
    };
    /** Quem volta para a mão no ninjutsu/sneak: o atacante de menor poder que não é o comandante. */
    // Contra a mesa, só troca quem passa sem bloqueio: os evasivos e os que sobram além dos
    // bloqueadores (que param os maiores).
    const swapTarget = () => {
      const ready = battlefield.filter(
        (p) => p.card.isCreature && !p.commander && p.sinceTurn < turn,
      );
      const blockers = blockersAt(turn);
      const teamEvasive = battlefield.some((p) => p.card.f.teamEvasion);
      const blocked = new Set(
        ready
          .filter((p) => !p.card.f.evasive && !teamEvasive)
          .sort((a, b) => (b.card.f.power ?? 0) - (a.card.f.power ?? 0))
          .slice(0, blockers),
      );
      return (
        ready
          .filter((p) => !blocked.has(p))
          .sort((a, b) => (a.card.f.power ?? 0) - (b.card.f.power ?? 0))[0] ?? null
      );
    };
    // Redutores em jogo (Goblin Electromancer, Goreclaw): descontam do genérico das mágicas
    // que casam com o tipo.
    const discounted = (card: Prepared): Cost => {
      let off = 0;
      for (const p of battlefield) {
        const r = p.card.f.costReduction;
        if (!r || (card.f.power ?? 0) < r.minPower) continue;
        const fits = spellMatches(r.types, card);
        if (fits) off += r.amount;
      }
      return off ? { ...card.cost, generic: Math.max(0, card.cost.generic - off) } : card.cost;
    };
    const cast = (card: Prepared, fromCommand: boolean): boolean => {
      // Custo adicional de sacrificar (Culling the Weak, Diabolic Intent): sem o que
      // sacrificar, não dá para conjurar. (Artefato: sem rastrear artefatos-ficha, libera.)
      const sacrificed =
        card.f.sacCost && card.f.sacCost !== 'artifact' ? fodder(card.f.sacCost) : null;
      if (card.f.sacCost && card.f.sacCost !== 'artifact' && !sacrificed) return false;
      // Ninjutsu/Sneak: com um atacante disponível (sem bloqueadores, todos passam), paga o custo
      // alternativo se for menor e devolve à mão o atacante mais fraco (não o comandante).
      // Criatura só troca por uma mais fraca (trocar ninja por ninja não ganha nada), a não ser
      // que o valor seja o gatilho de dano (Yuriko pelo comandante, ninjas que drenam); mágica com
      // Sneak troca pelo desconto.
      const candidate = card.swapCost ? swapTarget() : null;
      const swapOut =
        candidate &&
        (!card.isCreature ||
          fromCommand ||
          !!card.f.revealDrain ||
          (candidate.card.f.power ?? 0) < (card.f.power ?? 0))
          ? candidate
          : null;
      const swapUsed =
        swapOut && card.swapCost && costSize(card.swapCost) < costSize(card.cost)
          ? pay(card.swapCost, pool)
          : null;
      // Aventura: da mão, a mágica da aventura vai primeiro, se der para pagar (a não ser que a
      // criatura seja peça do motor: esperar atrasaria o plano).
      const fromExile = onAdventure.includes(card);
      if (card.adventure && !fromCommand && !fromExile && !engine.has(card.name)) {
        const paid = pay(card.adventure.cost, pool);
        if (paid) {
          for (const i of paid.sort((a, b) => b - a)) pool.splice(i, 1);
          hand.splice(hand.indexOf(card), 1);
          onAdventure.push(card);
          played.add(card.adventure.name);
          events.spells += 1;
          resolve(card.adventure);
          return true;
        }
      }
      const used = swapUsed ?? pay(discounted(card), pool);
      if (!used) return false;
      if (swapUsed && swapOut) {
        battlefield.splice(battlefield.indexOf(swapOut), 1);
        if (!TOKEN_CARDS.has(swapOut.card)) hand.push(swapOut.card);
      }
      if (sacrificed) {
        battlefield.splice(battlefield.indexOf(sacrificed), 1);
        if (sacrificed.card.isCreature) events.deaths += 1;
      }
      // Ritual: a mana entra ao resolver.
      for (let k = 0; k < card.f.ritualMana; k++) pool.push(ANY_COLOR);
      for (const i of used.sort((a, b) => b - a)) pool.splice(i, 1);
      if (fromCommand) command.splice(command.indexOf(card), 1);
      else if (fromExile) onAdventure.splice(onAdventure.indexOf(card), 1);
      else hand.splice(hand.indexOf(card), 1);
      // Compra ao conjurar (Beast Whisperer, Archmage Emeritus): até 3 por motor por turno (a
      // carta que acabou de ser conjurada não dispara o próprio gatilho).
      for (const p of battlefield) {
        const d = p.card.f.castDraw;
        if (!d || !spellMatches(d.types, card)) continue;
        const n = castDraws.get(p) ?? 0;
        if (n >= (d.firstOnly ? 1 : 3)) continue;
        castDraws.set(p, n + 1);
        hand.push(...deck.splice(0, d.amount));
      }
      if (card.isPermanent) {
        // Entrou atacando (ninjutsu/sneak): ataca neste turno.
        battlefield.push({
          card,
          sinceTurn: swapUsed && card.isCreature ? turn - 1 : turn,
          ...(swapUsed && card.isCreature ? { unblockedTurn: turn } : {}),
          commander: fromCommand,
        });
        // Pedras de mana e terrenos entram desvirados; a mana já serve neste turno.
        if (card.source && !card.isCreature && !card.isLand && !card.source.entersTapped)
          for (let k = 0; k < card.source.amount; k++) pool.push(card.source.colors);
      } else {
        played.add(card.name);
        events.spells += 1;
      }
      if (card.isCreature) enter(card.f.power ?? 0, false, battlefield.at(-1) ?? null);
      // Saga: o capítulo I agora (os outros, um por turno); o texto inteiro não conta junto.
      resolve(card.chapters ? card.chapters[0]! : card);
      return true;
    };

    /** Efeitos ao conjurar/entrar (e de cada capítulo de saga). */
    const resolve = (card: Prepared) => {
      if (card.f.monarch) monarch = true;
      // Provocar todas as criaturas (Disrupt Decorum): cada oponente leva um ataque (~3) de outro.
      if (card.f.goad?.all && !card.f.goad.repeat && table.goad) goadDamage += 3 * 3;
      if (card.f.mill && card.f.mill.per === null)
        milledNow += card.f.mill.amount * (card.f.mill.each ? 3 : table.millSingle);
      // Fichas criadas ao entrar/conjurar (as de "a cada turno" entram antes do combate).
      if (card.f.tokens && !card.f.tokens.repeat)
        addTokens(card.f.tokens, turn, card.f.evasiveTokens);
      if (card.f.artifactTokens && !card.f.artifactTokens.repeat)
        createArtifactTokens(card.f.artifactTokens, turn);
      if (card.f.copies && !card.f.copies.repeat) copyBiggest(turn);
      if (card.fetchLands) {
        for (let k = 0; k < card.fetchLands.battlefield + card.fetchLands.hand; k++) {
          const i = deck.findIndex((c) => c.isLand && !c.source?.entersTapped);
          if (i < 0) break;
          const [land] = deck.splice(i, 1);
          if (k < card.fetchLands.battlefield) events.lands += 1;
          if (k < card.fetchLands.battlefield)
            battlefield.push({ card: land!, sinceTurn: turn + 1, commander: false });
          else hand.push(land!);
        }
      }
      hand.push(...deck.splice(0, card.drawOnce));
      if (card.f.tutor) {
        // O tutor traz para a mão a peça do motor que falta.
        const target = missingEngine().find((n) => deck.some((d) => d.name === n));
        const i = target ? deck.findIndex((d) => d.name === target) : -1;
        if (i >= 0) hand.push(...deck.splice(i, 1));
      }
      burn += card.burnEach ? card.burn : card.burn * table.single;
      overrun += card.overrunBonus;
      poisonTeam ||= card.poisonTeam;
    };

    const missingEngine = () => {
      // O conjunto mais perto de completo (vazio: algum está completo).
      let best: string[] | null = null;
      for (const set of sets) {
        const missing = set.filter((n) => !inPlay(n));
        if (!best || missing.length < best.length) best = missing;
        if (!missing.length) break;
      }
      return best ?? [];
    };
    const castGroup = (pick: (c: Prepared) => boolean, order: 1 | -1) => {
      let progress = true;
      while (progress) {
        progress = false;
        const options = [
          ...command.filter(pick).map((c) => [c, true] as const),
          // Da mão, a carta de aventura também entra pelo que a aventura faz (Fertile Footsteps
          // é ramp, mesmo com a criatura não sendo).
          ...hand
            .filter((c) => !c.isLand && (pick(c) || (!!c.adventure && pick(c.adventure))))
            .map((c) => [c, false] as const),
          ...onAdventure.filter(pick).map((c) => [c, false] as const),
        ].sort((a, b) => (a[0].cmc - b[0].cmc) * order);
        for (const [card, fromCommand] of options) {
          if (cast(card, fromCommand)) {
            progress = true;
            break;
          }
        }
      }
    };

    // Cartas que transformam: depois de dois turnos seus em jogo, viram a face de trás (com o
    // poder e os efeitos dela; o tempo em jogo continua, então ataca normalmente).
    for (const p of battlefield) if (p.card.back && turn - p.sinceTurn >= 2) p.card = p.card.back;
    // Sagas: depois da compra, cada uma avança um capítulo; depois do último, é sacrificada.
    for (const p of [...battlefield]) {
      const chapters = p.card.chapters;
      if (!chapters || p.sinceTurn >= turn) continue;
      const index = turn - p.sinceTurn;
      if (index < chapters.length) resolve(chapters[index]!);
      if (index >= chapters.length - 1) battlefield.splice(battlefield.indexOf(p), 1);
    }

    castGroup(
      (c) => !c.answerOnly && (c.f.ramp || !!c.fetchLands) && (!!c.source || !!c.fetchLands),
      1,
    );
    castGroup((c) => !c.answerOnly && (c.drawOnce > 0 || c.drawEach > 0) && !engine.has(c.name), 1);
    // Peças de qualquer conjunto do motor (as de outros combos também adiantam), e o comandante.
    const engineOrCommander = (c: Prepared) =>
      (engine.has(c.name) && !inPlay(c.name)) || command.includes(c);
    // Arrancada: se os rituais e Spirit Guides da mão cobrem o que falta para uma peça do motor
    // (ou o comandante), gasta-os agora (os de mais mana líquida primeiro). Sem isso, a mana
    // deles nunca vira motor (o turbo parecia lento).
    const rituals = hand.filter((c) => !c.isPermanent && c.f.ritualMana > costSize(c.cost));
    if (rituals.length) {
      const extra = rituals.reduce((n, c) => n + c.f.ritualMana - costSize(c.cost), 0);
      const target = [...command, ...hand.filter((c) => engine.has(c.name) && !inPlay(c.name))]
        .filter((c) => !rituals.includes(c) && !pay(c.cost, pool))
        .filter((c) => costSize(c.cost) <= pool.length + extra)
        .sort((a, b) => costSize(a.cost) - costSize(b.cost))[0];
      if (target)
        for (const r of rituals.sort(
          (a, b) => b.f.ritualMana - costSize(b.cost) - (a.f.ritualMana - costSize(a.cost)),
        )) {
          if (pay(target.cost, pool)) break;
          cast(r, false);
        }
    }
    castGroup(engineOrCommander, -1);
    // Tutores: buscam a peça do motor que falta e tentam conjurá-la.
    castGroup((c) => c.f.tutor && missingEngine().some((n) => deck.some((d) => d.name === n)), 1);
    castGroup(engineOrCommander, -1);
    castGroup(
      (c) =>
        !c.answerOnly &&
        (c.isCreature ||
          c.burn > 0 ||
          c.f.anthem ||
          c.f.extraCombat ||
          c.f.amplifier ||
          (c.overrunBonus > 0 && battlefield.some((p) => p.card.isCreature))),
      -1,
    );
    // Com quem paga por mágica em jogo (Guttersnipe), o plano é conjurar instantâneas e feitiços.
    if (
      battlefield.some(
        (p) => p.card.f.spellDrain > 0 || p.card.f.spellPump > 0 || p.card.f.spellPumpSelf > 0,
      )
    )
      castGroup((c) => !c.isPermanent, 1);
    // Sem oponentes, o resto das permanentes também entra (artefatos, encantamentos…).
    castGroup((c) => !c.answerOnly && c.isPermanent, -1);

    // Motor pronto?
    if (engineTurn === null && sets.length && missingEngine().length === 0) engineTurn = turn;

    // Fichas de novo a cada turno (gatilho, etapa ou habilidade de virar).
    for (const source of [...battlefield]) {
      if (source.card.f.tokens?.repeat && source.sinceTurn <= turn)
        addTokens(source.card.f.tokens, turn, source.card.f.evasiveTokens);
      // Cópias de novo a cada turno (Helm of the Host, Kiki-Jiki).
      if (source.card.f.copies?.repeat && source.sinceTurn <= turn) copyBiggest(turn);
    }

    // Marcadores +1/+1: cada fonte põe de novo a cada turno (em cada criatura ou na maior);
    // quem aumenta os marcadores (Hardened Scales, High Score…) dobra.
    const boost = battlefield.some((p) => p.card.f.counterBoost) ? 2 : 1;
    // Annie Joins Up (lendárias), Roaming Throne (tipo escolhido): os gatilhos dessa fonte
    // disparam duas vezes.
    const doubled = battlefield.find((p) => p.card.f.triggerDouble)?.card.f.triggerDouble;
    const twice = (p: Permanent) =>
      !doubled
        ? 1
        : doubled === 'small'
          ? p.card.isCreature && (p.card.f.power ?? 0) + (p.counters ?? 0) <= 2
            ? 2
            : 1
          : p.card.typeLine.includes(doubled === 'legendary' ? 'legendary' : 'creature')
            ? 2
            : 1;
    const creatures = battlefield.filter((p) => p.card.isCreature);
    // Gatilhos de criatura entrando: dano por criatura (Impact Tremors), dano igual ao poder
    // (Terror of the Peaks), marcador em cada criatura (Cathars' Crusade) e ganho de vida.
    let etbDamage = 0;
    // Panharmonicon, Yarok: cada gatilho de entrada dispara duas vezes.
    const etbTimes = battlefield.some((p) => p.card.f.etbDouble) ? 2 : 1;
    for (const p of battlefield) {
      const etb = p.card.f.etb;
      if (!etb || p.sinceTurn > turn || !events.entered) continue;
      etbDamage += etb.damageEach * events.entered * etbTimes * twice(p);
      if (etb.powerDamage) etbDamage += events.enteredPower * etbTimes;
      if (etb.countersEach)
        for (const c of creatures)
          c.counters = (c.counters ?? 0) + boost * events.entered * etbTimes;
      if (etb.lifegain) events.gains += events.entered * etbTimes;
    }
    // Um +1/+1 de Mutagen, papéis (Roles) e Map vai para a maior criatura.
    if (events.grow && creatures.length) {
      const top = creatures.reduce((a, b) =>
        (b.card.f.power ?? 0) + (b.counters ?? 0) > (a.card.f.power ?? 0) + (a.counters ?? 0)
          ? b
          : a,
      );
      top.counters = (top.counters ?? 0) + events.grow * boost;
    }
    for (const source of battlefield) {
      if (source.sinceTurn > turn || !source.card.f.counters || !creatures.length) continue;
      if (source.card.f.counters === 'each') {
        for (const c of creatures) c.counters = (c.counters ?? 0) + boost;
      } else {
        const biggest = creatures.reduce((a, b) =>
          (b.card.f.power ?? 0) + (b.counters ?? 0) > (a.card.f.power ?? 0) + (a.counters ?? 0)
            ? b
            : a,
        );
        biggest.counters = (biggest.counters ?? 0) + boost;
      }
    }

    // Landfall: cada terreno que entrou dispara (dano, +1/+1, compra).
    let landfallDamage = 0;
    for (const p of battlefield) {
      const lf = p.card.f.landfall;
      if (!lf || !events.lands) continue;
      landfallDamage += lf.damageEach * events.lands * twice(p);
      events.grow += lf.grow * events.lands;
      if (lf.draw) hand.push(...deck.splice(0, Math.min(events.lands, 2)));
    }
    // Motores de mágica: +N no time a cada instantânea/feitiço (cópias contam em dobro).
    const spellCasts = events.spells * (battlefield.some((p) => p.card.f.spellCopy) ? 2 : 1);
    overrun += spellCasts * battlefield.reduce((n, p) => n + p.card.f.spellPump, 0);

    // Combate.
    // Anthems e lordes com o tamanho (+1, +2…); o lorde não se dá o bônus.
    const sizeOf = (p: Permanent) => (p.card.f.anthem ? Math.max(1, p.card.f.anthemSize) : 0);
    const anthems = battlefield
      .filter((p) => !p.card.isCreature)
      .reduce((n, p) => n + sizeOf(p), 0);
    const anthemCreatures = battlefield
      .filter((p) => p.card.isCreature)
      .reduce((n, p) => n + sizeOf(p), 0);
    const anyHaste = battlefield.some((p) => p.card.grantsHaste);
    // Isshin: os gatilhos de ataque (dreno, bônus ao atacar) disparam duas vezes.
    const attackTimes = battlefield.some((p) => p.card.f.attackDouble) ? 2 : 1;
    // Kediss: o dano de combate do comandante vai também aos outros dois oponentes.
    const splash = battlefield.some((p) => p.card.f.commanderSplash);
    const extraCombat = battlefield.some((p) => p.card.f.extraCombat) ? 2 : 1;
    const amplify = battlefield.some((p) => p.card.f.amplifier) ? 2 : 1;
    const doubleStrikeGear = battlefield.some(
      (p) => !p.card.isCreature && p.card.f.doubleStrike && p.card.f.grantsEvasion,
    );
    let turnDamage = landfallDamage;
    let biggest = 0;
    let attackers = 0;
    let turnCommander = 0;
    /** Poder que cresce com o que está em jogo (Adeline: criaturas; Lumra: terrenos). */
    const dynamicPowerOf = (p: Permanent) => {
      const dyn = p.card.f.dynamicPower;
      if (!dyn) return 0;
      const counted = dyn.count
        ? battlefield.filter((q) => q !== p && q.card.typeLine.includes(dyn.count!)).length
        : 0;
      return dyn.per * counted + dyn.plus;
    };
    let revealDamage = 0;
    const revealSource = battlefield.find((p) => p.card.f.revealDrain) ?? null;
    const revealTribe = revealSource?.card.f.revealDrain ?? null;
    // Voltron: equipamentos e auras (em jogo desde antes) vão para o comandante, se ataca; senão
    // para a maior criatura.
    // Bruenor: cada equipamento ligado dá mais poder.
    const equipBoost = battlefield.reduce((n, p) => n + p.card.f.equipBoost, 0);
    const attach = battlefield
      .filter((p) => p.card.f.attachBonus && p.sinceTurn < turn)
      .reduce(
        (n, p) =>
          n + p.card.f.attachBonus + (p.card.typeLine.includes('equipment') ? equipBoost : 0),
        0,
      );
    const canAttack = (p: Permanent) =>
      p.card.isCreature && (p.sinceTurn < turn || p.card.haste || anyHaste);
    const equippedDoubleStrike = battlefield.some((p) => p.card.f.equippedDoubleStrike);
    const carrier = attach
      ? (battlefield.find((p) => p.commander && canAttack(p)) ??
        battlefield
          .filter(canAttack)
          .sort((a, b) => (b.card.f.power ?? 0) - (a.card.f.power ?? 0))[0])
      : undefined;
    // Evasão do time (Craterhoof, Whispersilk Cloak na criatura equipada).
    const teamEvasive = battlefield.some((p) => p.card.f.teamEvasion);
    const carrierEvasive = battlefield.some((p) => p.card.f.attachEvasion && p.sinceTurn < turn);
    const swings: {
      p: Permanent;
      dealt: number;
      lifeEquivalent: number;
      power: number;
      evasive: boolean;
    }[] = [];
    for (const p of battlefield) {
      if (!p.card.isCreature) continue;
      if (p.sinceTurn >= turn && !p.card.haste && !anyHaste) continue;
      if (tappedForMana.has(p)) continue;
      // Bônus próprios: por mágica do turno (prowess) e ao atacar (Ruby).
      const base =
        (p.card.f.power ?? 0) +
        (p.counters ?? 0) +
        (p === carrier ? attach : 0) +
        p.card.f.spellPumpSelf * spellCasts +
        p.card.f.attackPump * attackTimes +
        dynamicPowerOf(p);
      if (base <= 0 && overrun === 0 && anthems === 0) continue;
      const power = Math.max(0, base + anthems + anthemCreatures - sizeOf(p) + overrun);
      const hits =
        (p.card.f.doubleStrike || (p === carrier && equippedDoubleStrike) ? 2 : 1) * extraCombat;
      const dealt = power * hits * amplify;
      // Dano a um alvo só (o oponente atacado); veneno em vida equivalente.
      const lifeEquivalent =
        (p.card.infect || poisonTeam ? dealt * table.poisonPerLife : dealt) * table.single;
      attackers += 1;
      swings.push({
        p,
        dealt,
        lifeEquivalent,
        power,
        evasive:
          p.card.f.evasive ||
          teamEvasive ||
          (p === carrier && carrierEvasive) ||
          p.unblockedTurn === turn,
      });
    }
    // A mesa bloqueia: a partir do turno 3, cada oponente põe um bloqueador por turno (até dois
    // cada). Cada um para o maior atacante sem evasão (voar, atropelar, ameaçar, "não pode ser
    // bloqueada"); o dano dele não chega ao jogador (os gatilhos de ataque valem).
    const blockers = blockersAt(turn);
    const blocked = new Set(
      swings
        .filter((s) => !s.evasive)
        .sort((a, b) => b.lifeEquivalent - a.lifeEquivalent)
        .slice(0, blockers),
    );
    for (const s of swings) {
      if (blocked.has(s)) continue;
      const { p, dealt, lifeEquivalent, power } = s;
      turnDamage += lifeEquivalent;
      biggest = Math.max(biggest, power);
      if (p.commander) {
        // O peso do dano de comandante vale para o dano comum; veneno já pesa 4 (não soma os dois).
        if (!(p.card.infect || poisonTeam)) turnCommander += dealt;
        // Kediss: aos outros dois oponentes (no duelo não há outro).
        if (splash && table.goad) turnDamage += 2 * lifeEquivalent;
      }
      // Yuriko: cada criatura do tipo que causa dano revela o topo; cada oponente perde o custo.
      if (revealTribe && (p.commander || p.card.typeLine.includes(revealTribe))) {
        const top = deck.shift();
        if (top) {
          revealDamage += top.cmc * 3 * (revealSource ? twice(revealSource) : 1);
          hand.push(top);
        }
      }
    }
    // Terrenos que viram criatura (Mutavault) atacam a partir do turno 4 (mana para animar).
    for (const p of battlefield) {
      if (!p.card.isLand || !p.card.f.manland || p.sinceTurn >= turn || turn < 4) continue;
      turnDamage += (p.card.f.manland + anthems) * amplify * table.single;
      attackers += 1;
    }
    if (doubleStrikeGear) turnDamage += biggest * extraCombat * amplify * table.single;
    // Edea, Loki: a cada combate, uma criatura do oponente ataca do nosso lado (poder 3 em média).
    const stolen = battlefield.filter((p) => p.card.f.stealAttacker && p.sinceTurn < turn).length;
    if (stolen) {
      turnDamage += 3 * stolen * extraCombat * amplify * table.single;
      attackers += stolen;
    }
    // Xenagos: a cada combate, a maior criatura ganha +X/+X igual ao próprio poder.
    if (battlefield.some((p) => p.card.f.combatDouble))
      turnDamage += biggest * extraCombat * amplify * table.single;
    // Dano a cada ataque (Sanctum Seeker por atacante; Arabella uma vez).
    if (attackers > 0)
      for (const p of battlefield) {
        const drain = p.card.f.attackDrain;
        if (drain && p.sinceTurn <= turn)
          turnDamage += drain.amount * (drain.perAttacker ? attackers : 1) * twice(p) * attackTimes;
      }
    // Perda de vida recorrente no início da manutenção ou na etapa final (Mogis).
    turnDamage += battlefield.reduce(
      (n, p) => n + (p.sinceTurn < turn ? p.card.f.upkeepDrain * twice(p) : 0),
      0,
    );
    // Dano a cada instantânea/feitiço conjurado (Guttersnipe).
    const spellDrain = battlefield.reduce((n, p) => n + p.card.f.spellDrain * twice(p), 0);
    turnDamage += events.spells * spellDrain;
    // Sacrifício como valor, depois do combate: com uma saída em jogo, as fichas do turno vão
    // para o sacrifício. Cada uma dá o que as cartas pagam: mana (altares), compra, dano, e o
    // dreno por morte (Blood Artist, Zulaport). Saídas com {T} valem uma vez por turno.
    const deathDrain = battlefield.reduce((n, p) => n + p.card.f.deathDrain * twice(p), 0);
    const outlets = battlefield.filter((p) => p.card.f.sacOutlet || p.card.f.sacValue);
    const freeValue = outlets.filter((p) => p.card.f.sacValue?.free);
    const tapValue = outlets.filter((p) => p.card.f.sacValue && !p.card.f.sacValue.free);
    const worthIt = deathDrain > 0 || outlets.some((p) => p.card.f.sacValue);
    let afterCombatMana = 0;
    // Cada sacrifício paga **uma** habilidade: a melhor saída de graça, ou uma de {T} (uma vez
    // por turno cada). O dreno por morte (Blood Artist, Zulaport) dispara em todas.
    const valueOf = (o: Permanent) => {
      const v = o.card.f.sacValue!;
      return v.damage + v.mana + (v.draw ? 2 : 0);
    };
    const bestFree = freeValue.sort((a, b) => valueOf(b) - valueOf(a))[0];
    const taps = [...tapValue].sort((a, b) => valueOf(b) - valueOf(a));
    if (worthIt && outlets.length && events.tokens.length) {
      for (const token of events.tokens) {
        const i = battlefield.indexOf(token);
        if (i < 0) continue;
        const outlet =
          taps[0] && (!bestFree || valueOf(taps[0]) > valueOf(bestFree)) ? taps[0] : bestFree;
        // Só compensa se o que rende for pelo menos o que a ficha causaria atacando (~3 turnos do
        // poder dela); 0/1 sempre compensa.
        const gain = deathDrain + (outlet ? valueOf(outlet) : 0);
        if (gain < (token.card.f.power ?? 0) * 3) continue;
        battlefield.splice(i, 1);
        events.deaths += 1;
        if (outlet) {
          const v = outlet.card.f.sacValue!;
          afterCombatMana += v.mana;
          turnDamage += v.damage;
          if (v.draw) hand.push(...deck.splice(0, 1));
          if (outlet === taps[0]) taps.shift();
        }
      }
    }
    // Teysa: cada gatilho de morte dispara duas vezes.
    const deathTimes = battlefield.some((p) => p.card.f.deathDouble) ? 2 : 1;
    turnDamage += events.deaths * deathDrain * deathTimes;
    deathsSoFar += events.deaths;
    // Ganho de vida que drena: cada fonte de ganho de vida recorrente é um evento no turno, e
    // cada evento faz os oponentes perderem o que as cartas de "sempre que você ganhar vida" dão.
    const gainEvents =
      battlefield.filter((p) => p.card.f.repeatLifegain && p.sinceTurn <= turn).length +
      events.gains;
    const drainPerGain = battlefield.reduce((n, p) => n + p.card.f.lifegainDrain * twice(p), 0);
    turnDamage += gainEvents * drainPerGain;
    // O Anel: cada carta que tenta, uma vez por turno; da 4ª tentação em diante, o Portador do
    // Anel que causa dano de combate faz cada oponente perder 3.
    ringTempts += battlefield.filter((p) => p.card.f.ringTempts && p.sinceTurn <= turn).length;
    if (ringTempts >= 4 && attackers > 0) turnDamage += 9;
    // Provocar todo turno: uma criatura do oponente (poder ~3) ataca outro oponente.
    for (const p of battlefield)
      if (p.card.f.goad?.repeat && p.sinceTurn <= turn && table.goad)
        goadDamage += p.card.f.goad.all ? 9 : 3;
    turnDamage += burn * amplify + etbDamage + revealDamage + goadDamage;
    // Moer o oponente: mágicas deste turno e permanentes que moem de novo (a cada turno, por
    // terreno ou por permanente que entra). Bruvac dobra; com Mindcrank o dano também mói.
    let milled = milledNow;
    for (const p of battlefield) {
      const m = p.card.f.mill;
      if (!m || m.per === null || p.sinceTurn > turn) continue;
      const times = m.per === 'land' ? events.lands : m.per === 'enter' ? events.entered : 1;
      milled += m.amount * (m.each ? 3 : table.millSingle) * times;
    }
    if (battlefield.some((p) => p.card.f.millBoost === 'double')) milled *= 2;
    turnDamage += milled * table.millPerLife;
    if (battlefield.some((p) => p.card.f.millBoost === 'fromDamage'))
      turnDamage += turnDamage * table.millPerLife;
    peak = Math.max(peak, turnDamage);
    const weighted = turnDamage + turnCommander * table.commanderBonus;
    peakWeighted = Math.max(peakWeighted, weighted);
    weightedTotal += weighted;
    // Segunda fase principal: a mana dos altares conjura o que der (vale para o próximo turno).
    if (afterCombatMana) {
      for (let k = 0; k < afterCombatMana; k++) pool.push(ANY_COLOR);
      castGroup((c) => !c.answerOnly && c.isPermanent, -1);
    }
    if (engineTurn !== null || !sets.length) {
      damageAfterEngine += turnDamage;
      damageAfterEngineWeighted += weighted;
      turnsAfterEngine++;
    }

    const comboReady = combos.some(
      (combo) => combo.pieces.every((n) => inPlay(n)) && pool.length >= combo.mana,
    );
    // Vitória: os três oponentes mortos. Em vida equivalente (dano de comandante vale 120/63),
    // 120 é a mesa toda; 21 de comandante num oponente só derruba um.
    if (comboReady || weightedTotal >= table.life) {
      return {
        removalAttempts,
        removalStopped,
        engineTurn: engineTurn ?? (table.engineOnWin && sets.length ? turn : null),
        winTurn: turn,
        peak,
        damageAfterEngine,
        turnsAfterEngine,
        peakWeighted,
        damageAfterEngineWeighted,
      };
    }

    // Turnos dos oponentes: com o motor já pronto uma vez, cada um remove a peça mais valiosa
    // em jogo (uma do motor; senão, o comandante) com `removalChance`.
    if (tableRemoval && engineTurn !== null)
      for (let o = 0; o < table.opponents; o++) {
        if (random() >= table.removalChance) continue;
        const target =
          battlefield.find((p) => engine.has(p.card.name) && p.commander) ??
          battlefield.find((p) => engine.has(p.card.name)) ??
          battlefield.find((p) => p.commander);
        if (!target) continue;
        removalAttempts++;
        // Proteção em jogo (Lightning Greaves e afins) ou na mão (gasta a instantânea).
        if (battlefield.some((p) => p.card.f.protectsEngine && p !== target)) {
          removalStopped++;
          continue;
        }
        const shield = hand.find((c) => c.f.protectsEngine && !c.isPermanent);
        if (shield) {
          hand.splice(hand.indexOf(shield), 1);
          removalStopped++;
          continue;
        }
        battlefield.splice(battlefield.indexOf(target), 1);
        if (target.commander) {
          // Volta para a zona de comando e custa 2 a mais (imposto de comandante).
          command.push({
            ...target.card,
            cost: { ...target.card.cost, generic: target.card.cost.generic + 2 },
          });
          continue;
        }
        // Recursão na mão devolve a peça (gasta a recursão); senão, ela vai embora.
        const regrowth = hand.find((c) => c.f.recursion && !c.isPermanent);
        if (regrowth) {
          hand.splice(hand.indexOf(regrowth), 1);
          hand.push(target.card);
        }
      }
  }
  return {
    removalAttempts,
    removalStopped,
    engineTurn,
    winTurn: null,
    peak,
    damageAfterEngine,
    turnsAfterEngine,
    peakWeighted,
    damageAfterEngineWeighted,
  };
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)]!;
};

/** Simula `games` partidas solo do deck e resume os resultados. */
export function simulateGoldfish(
  deck: GoldfishDeck,
  options: GoldfishOptions = {},
): GoldfishResult {
  const {
    games = 2000,
    seed = 1,
    maxTurns = 15,
    table = 'multiplayer',
    blockers = false,
    removal = false,
  } = options;
  const rules = TABLES[table];
  // Mostrado: dano real (no duelo, no único oponente). Para a nota: o fator da mesa (`powerScale`).
  const shown = 1 / rules.single;
  const toScore = rules.powerScale;
  const identity = [...(deck.colorIdentity ?? [])];
  const cache = new Map<string, Prepared>();
  const prep = (c: SimCardInput) => {
    let p = cache.get(c.name);
    if (!p) cache.set(c.name, (p = prepare(c, identity)));
    return p;
  };
  const commanders = deck.commanders.map(prep);
  const library = deck.library.map(prep);
  const sets: string[][] = deck.engineSets?.length
    ? deck.engineSets.map((set) => [...set])
    : !deck.engine.length
      ? []
      : deck.engineMode === 'any'
        ? deck.engine.map((n) => [n])
        : [[...deck.engine]];
  const engine = new Set(sets.flat());
  const combos = deck.engineSets?.length
    ? sets.map((pieces) => ({ pieces, mana: deck.winCombo?.mana ?? 0 }))
    : deck.winCombo
      ? [{ pieces: [...deck.winCombo.pieces], mana: deck.winCombo.mana ?? 0 }]
      : [];
  const random = rng(seed);

  const outcomes: GameOutcome[] = [];
  for (let g = 0; g < games; g++)
    outcomes.push(
      playGame(
        commanders,
        library,
        engine,
        sets,
        combos,
        random,
        maxTurns,
        new Set(deck.graveyardPieces ?? []),
        rules,
        blockers,
        removal,
      ),
    );

  const never = maxTurns + 1;
  const engineMedian = median(outcomes.map((o) => o.engineTurn ?? never));
  const goldMedian = median(outcomes.map((o) => o.winTurn ?? never));
  const afterTurns = outcomes.reduce((n, o) => n + o.turnsAfterEngine, 0);
  const winsByTurn = Array.from(
    { length: maxTurns },
    (_, t) => outcomes.filter((o) => o.winTurn !== null && o.winTurn <= t + 1).length / games,
  );
  return {
    games,
    engineTurn: engineMedian > maxTurns ? null : engineMedian,
    goldTurn: goldMedian > maxTurns ? null : goldMedian,
    peakDamage: median(outcomes.map((o) => o.peak)) * shown,
    damagePerTurn: afterTurns
      ? (outcomes.reduce((n, o) => n + o.damageAfterEngine, 0) / afterTurns) * shown
      : 0,
    peakWeighted: median(outcomes.map((o) => o.peakWeighted)) * toScore,
    damagePerTurnWeighted: afterTurns
      ? (outcomes.reduce((n, o) => n + o.damageAfterEngineWeighted, 0) / afterTurns) * toScore
      : 0,
    engineByTurn6:
      outcomes.filter((o) => o.engineTurn !== null && o.engineTurn <= 6).length / games,
    winsByTurn,
    ...(removal
      ? {
          removalAttempts: outcomes.reduce((n, o) => n + o.removalAttempts, 0) / games,
          removalStopped: (() => {
            const tried = outcomes.reduce((n, o) => n + o.removalAttempts, 0);
            return tried ? outcomes.reduce((n, o) => n + o.removalStopped, 0) / tried : null;
          })(),
        }
      : {}),
  };
}
