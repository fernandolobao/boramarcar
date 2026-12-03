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
}

/** Tipos de ameaça que a carta responde (eixo de Interação). */
export type ArcanaAnswer = 'creature' | 'wide' | 'artifact' | 'enchantment' | 'stack' | 'graveyard';
/** Tipos de dano/vitória (eixo de Força, "alcance"). */
export type ArcanaDamage = 'combat' | 'direct' | 'drain' | 'poison' | 'altWin';
/** Defesa dos pontos de vida (eixo de Proteção). */
export type ArcanaLifeDefense = 'blocker' | 'lifegain' | 'fog' | 'pillowfort';

export interface CardFeatures {
  answers: ArcanaAnswer[];
  /** Instantânea, com Lampejo ou com "segundo dividido": responde na hora. */
  instantSpeed: boolean;
  /** Custo de mana até 2. */
  cheap: boolean;
  damage: ArcanaDamage[];
  /** Poder numérico (criaturas); `null` sem poder ou com "*". */
  power: number | null;
  /** Criatura com evasão própria (voar, atropelar, ameaçar…, ou não pode ser bloqueada). */
  evasive: boolean;
  /** Dá evasão a outras criaturas (ex.: Rogue's Passage). */
  grantsEvasion: boolean;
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
  if (!m) return null;
  const count = NUMBER_WORDS[m[1]!] ?? (Number(m[1]) || 1);
  const power = m[2] === 'x' ? 2 : Number(m[2]);
  // De novo a cada turno: gatilho ("sempre que", "no início de") ou habilidade de virar ({T}:).
  const repeat = /(\b(whenever|at the beginning of)\b|\{t\}[^:]*:)[^.]*create/.test(text);
  return { count: Math.min(count, 10), power, repeat };
}

/** O que a carta faz para os seis eixos do Bracket Arcana. */
export function cardFeatures(card: ArcanaCardInput): CardFeatures {
  // Sem o texto de lembrete (entre parênteses): ele explica regras e engana os padrões (ex.: o
  // do "segundo dividido" fala em "players can't cast spells").
  const text = (card.oracleText ?? '').replace(/\([^)]*\)/g, '').toLowerCase();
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
  const destroysOrExiles = /\b(destroy|exile|return)s? (target|all|each)\b/;
  if (
    tag('creature-removal') ||
    (!card.arcanaTags && destroysOrExiles.test(text) && /creature/.test(text))
  )
    answers.push('creature');
  if (
    tag('sweeper') ||
    (!card.arcanaTags && /\b(destroy|exile|return) all\b|each creature/.test(text))
  )
    answers.push('wide');
  if (tag('artifact-removal') || (!card.arcanaTags && /(destroy|exile) target artifact/.test(text)))
    answers.push('artifact');
  if (
    tag('enchantment-removal') ||
    (!card.arcanaTags && /(destroy|exile) target (artifact or )?enchantment/.test(text))
  )
    answers.push('enchantment');
  if (counters || tag('hand-disruption') || /\bdiscards? (that|a) card\b/.test(text))
    answers.push('stack');
  if (
    tag('graveyard-hate') ||
    /exile (target player's|each opponent's|all cards from) graveyard/.test(text)
  )
    answers.push('graveyard');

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
    /deals? (\d+|x|that much) damage to (any target|each opponent|target (player|opponent))/.test(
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
  if (tag('win-condition') || /\byou win the game\b/.test(text)) damage.push('altWin');

  const evasive =
    isCreature &&
    (EVASIVE_KEYWORDS.some((k) => has(keywords, k)) || /this creature can't be blocked/.test(text));
  const grantsEvasion =
    !isCreature &&
    /(target creature|creatures you control|equipped creature|enchanted creature)[^.]*(can't be blocked|\b(gains?|ha(s|ve))\b[^.]*\b(flying|trample|menace)\b)/.test(
      text,
    );

  // Proteção
  const grantsProtection =
    tag('protects-creature') ||
    tag('protects-permanent') ||
    /(gains?|ha(s|ve)) (hexproof|indestructible|shroud|protection)/.test(text) ||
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
  if (has(keywords, 'Lifelink') || /\byou gain (\d+|x|that much)? ?life\b/.test(text))
    lifeDefense.push('lifegain');
  if (tag('fog') || /prevent all combat damage/.test(text)) lifeDefense.push('fog');
  if (tag('pillowfort') || /can't attack you\b/.test(text)) lifeDefense.push('pillowfort');

  // Resiliência
  const lock =
    /\b(players|each player|your opponents) can't (cast|untap|activate)\b/.test(text) ||
    /\bspells? (your opponents cast )?cost \{\d+\} more\b/.test(text) ||
    /\bnoncreature spells cost \{\d+\} more\b/.test(text) ||
    /\bdon't untap during\b/.test(text);

  // Consistência: tutor que busca uma carta (não terreno básico).
  const tutor =
    (role('tutor') || tag('tutor-creature') || /search your library for an? /.test(text)) &&
    // Buscar terreno (básico, fetchland "Forest or Island card"…) é ramp/correção, não tutor.
    !/search your library for[^.]*\b(land|forest|island|swamp|mountain|plains)\b/.test(text) &&
    /search your library for/.test(text);

  return {
    answers,
    instantSpeed,
    cheap: card.cmc <= 2,
    damage,
    power,
    evasive,
    grantsEvasion,
    doubleStrike:
      has(keywords, 'Double strike') ||
      /(equipped|enchanted|target) creature[^.]*\b(gains?|ha(s|ve))\b[^.]*double strike/.test(text),
    extraCombat: tag('extra-combat') || /additional combat phase/.test(text),
    overrun: tag('overrun'),
    anthem: tag('anthem') || /creatures you control get \+\d/.test(text),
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
        : /(put|with) (a|one|two|three|an additional|\d+|x) \+1\/\+1 counters? on (target|it|this creature|that creature|equipped|enchanted)/.test(
              text,
            ) && /\b(whenever|at the beginning|\{t\}|attacks)\b/.test(text)
          ? 'one'
          : null,
    counterBoost: /\+1\/\+1 counters? would be (put|placed)/.test(text),
    recursion: tag('recursion') || role('recursion'),
    sacOutlet: tag('sacrifice-outlet'),
    selfMill: tag('self-mill'),
    lock,
    tutor,
    tokens: tokensOf(text),
    // Vínculo, "sempre que…/no início… você ganha vida", ou Comida criada de novo a cada turno.
    repeatLifegain:
      has(keywords, 'Lifelink') ||
      // O ganho é o efeito (depois da vírgula), não a condição ("sempre que você ganhar vida").
      /\b(whenever|at the beginning of)\b[^.]*,[^.]*\byou gain (\d+|x|that much)? ?life\b/.test(
        text,
      ) ||
      /\b(whenever|at the beginning of)\b[^.]*create (a|one|two|\d+) food tokens?/.test(text),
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
    draw: role('draw') || /the ring tempts you/.test(text),
    // Tesouro é mana; reduzir custo também adianta (contam como ramp, além da tag do Tagger).
    ramp:
      role('ramp') ||
      /create[^.]*\btreasure token/.test(text) ||
      /spells? (you cast )?costs? \{\d+\} less|costs? \{\d+\} less to cast/.test(text),
  };
}
