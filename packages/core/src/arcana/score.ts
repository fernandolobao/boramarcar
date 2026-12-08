/**
 * Bracket Arcana (fase 4): o motor do deck (automático, ou o que o dono escolheu) e as seis notas
 * de 1 a 10, cada uma com os indicadores e as cartas que contaram (sem caixa-preta). Ver o
 * desenho em docs/superpowers/specs/2026-12-03-bracket-arcana-design.md.
 *
 * Cada eixo junta indicadores de 0 a 1 com pesos numa nota contínua (0 a 1), que vira 1 a 10
 * pelos cortes de `ARCANA_CUTS`, ajustados com os decks de referência (ver o teste de calibração).
 */
import { atLeast } from '../analysis/mana';
import type { ComboInfo } from '../analysis/brackets';
import { cardFeatures, type CardFeatures } from './features';
import {
  simulateGoldfish,
  type ArcanaTable,
  type GoldfishResult,
  type SimCardInput,
} from './simulate';

export const ARCANA_AXES = [
  'speed',
  'power',
  'interaction',
  'protection',
  'resilience',
  'consistency',
] as const;
export type ArcanaAxis = (typeof ARCANA_AXES)[number];

export interface ArcanaDeckInput {
  commanders: readonly SimCardInput[];
  /** As outras cartas, uma entrada por cópia (99 num deck completo). */
  library: readonly SimCardInput[];
  combos?: readonly ComboInfo[];
  colorIdentity?: readonly string[];
  /** Motor escolhido pelo dono (vale no lugar do automático). */
  engineOverride?: readonly string[] | null;
}

export type ArcanaEngineSource = 'owner' | 'combo' | 'commander' | 'route' | 'none';

export interface ArcanaEngine {
  cards: string[];
  source: ArcanaEngineSource;
  /** `any`: basta uma das cartas (rota de vitória); `all`: todas. */
  mode: 'all' | 'any';
  /** Os combos decisivos do deck, quando o motor é combo (o primeiro é o de menos peças). */
  combos: ComboInfo[];
}

export interface ArcanaIndicator {
  key: string;
  /** Valor legível (turno, contagem, fração…), para o "como chegamos aqui". */
  value: number | null;
  /** Contribuição de 0 a 1. */
  score: number;
  weight: number;
  cards?: string[];
}

export interface ArcanaAxisScore {
  axis: ArcanaAxis;
  /** 1 a 10. */
  score: number;
  /** Nota contínua de 0 a 1 (antes dos cortes). */
  raw: number;
  indicators: ArcanaIndicator[];
}

export interface ArcanaResult {
  engine: ArcanaEngine;
  axes: ArcanaAxisScore[];
  simulation: GoldfishResult;
}

/**
 * Cortes de cada eixo: a nota contínua mínima para 2, 3, …, 10. Ajustados para os decks de
 * referência caírem nas faixas esperadas (pré-construídos ≈ 3 a 5; cEDH 8 a 10 em Velocidade e
 * Consistência).
 */
export const ARCANA_CUTS: Record<ArcanaAxis, readonly number[]> = {
  // 7–9 subiram em 03/12/2026: com os 30 decks médios mais jogados (bracket 3), a maioria caía
  // em 8–9, junto do cEDH.
  speed: [0.06, 0.12, 0.18, 0.24, 0.3, 0.42, 0.5, 0.57, 0.68],
  // Recalibrados em 04/12/2026, com os bloqueadores ligados: o dano de combate caiu em quase todo
  // deck e o topo ficou vazio. Cortes pela mesma distribuição das 50 listas de antes (20 de
  // referência + 30 mais jogadas), suavizados. A Velocidade ficou como estava: com o bloqueio, os
  // casuais caíram ~1 ponto e o cEDH não, que é a separação que se queria.
  power: [0.16, 0.24, 0.32, 0.44, 0.53, 0.63, 0.7, 0.76, 0.84],
  interaction: [0.12, 0.2, 0.28, 0.36, 0.46, 0.56, 0.66, 0.76, 0.86],
  // Recalibrados em 04/12/2026 com a remoção do motor (opção B): mesma distribuição das 50 listas
  // de antes, suavizada nas pontas (poucos decks lá). A Resiliência subiu porque o indicador novo
  // (vitórias que resistem à remoção) fica entre 0,5 e 1 na maioria.
  protection: [0.1, 0.17, 0.25, 0.32, 0.4, 0.51, 0.62, 0.71, 0.82],
  resilience: [0.25, 0.33, 0.45, 0.53, 0.6, 0.67, 0.76, 0.85, 0.93],
  // O 7 subiu (0,58 → 0,63) em 03/12/2026: motor "comandante", mão inicial e correção de cor já
  // davam ~0,62 a qualquer pré-construído; o 7 pede compra e tutores acima disso. O 9 e o 10
  // subiram (0,72 → 0,76 e 0,80 → 0,85) no mesmo dia: com a compra lida melhor pelo texto, decks
  // médios de bracket 3 (Sauron, Kefka, Yuriko) davam 10 junto com o cEDH (0,87).
  consistency: [0.2, 0.27, 0.33, 0.4, 0.5, 0.63, 0.66, 0.76, 0.85],
};

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const ratio = (n: number, cap: number) => clamp01(n / cap);
const round2 = (n: number) => Math.round(n * 100) / 100;

export function toTen(axis: ArcanaAxis, raw: number): number {
  return 1 + ARCANA_CUTS[axis].filter((cut) => raw >= cut).length;
}

/**
 * O combo decide o jogo? Vencer, dano/perda de vida infinitos ou, como o Spellbook descreve os
 * combos de cEDH, qualquer recurso infinito (mana, storm, compra, gatilhos de morte…), que na
 * prática vira vitória com o que o deck tem.
 */
export const WIN_COMBO = /win the game|lose the game|\binfinite\b|near-infinite/i;

/** Turno → nota: turno 3 ou antes = 1; 12 ou depois (ou nunca) = 0. */
/**
 * Turno em nota (0 a 1). Mesa de 4: turno 3 = 1, turno 12 = 0. Duelo (20 de vida): quase todo deck
 * vence entre os turnos 5 e 7 sem oponente, então a escala é mais curta: turno 4 = 1, turno 9 = 0.
 */
const turnScore = (turn: number | null, table: ArcanaTable = 'multiplayer') =>
  turn === null ? 0 : table === 'duel' ? clamp01((8 - turn) / 4) : clamp01((12 - turn) / 9);

interface Analyzed {
  card: SimCardInput;
  f: CardFeatures;
}

const EXPLICIT_WIN = /win the game|lose the game|infinite (damage|lifeloss)/i;

/** Tutores a partir dos quais um combo de 3+ peças vira o motor (o deck consegue achá-las). */
export const COMBO_TUTORS = 4;

/** Combos decisivos, do de menos peças ao de mais (no empate, o que vence explicitamente). */
export const decisiveCombos = (combos: readonly ComboInfo[] | undefined) =>
  (combos ?? [])
    .filter((c) => c.cards.length > 0 && c.produces.some((p) => WIN_COMBO.test(p)))
    .sort(
      (a, b) =>
        a.cards.length - b.cards.length ||
        Number(b.produces.some((p) => EXPLICIT_WIN.test(p))) -
          Number(a.produces.some((p) => EXPLICIT_WIN.test(p))),
    );

/** O motor: o do dono; senão combo que vence; comandante central; rota de vitória principal. */
export function detectEngine(
  input: ArcanaDeckInput,
  cards: readonly Analyzed[],
  { skipCombo = false }: { skipCombo?: boolean } = {},
): ArcanaEngine {
  if (input.engineOverride?.length)
    return { cards: [...input.engineOverride], source: 'owner', mode: 'all', combos: [] };

  // Combo só vira motor quando o deck é de combo: um combo decisivo de 2 cartas, ou tutores para
  // achar as peças. Um combo de 3 cartas que "aparece" num deck de criaturas é rota extra (conta
  // em Força e Resiliência), não o plano.
  const winning = decisiveCombos(input.combos);
  const tutors = cards.filter((c) => c.f.tutor).length;
  const comboDeck = winning.some((c) => c.cards.length <= 2) || tutors >= COMBO_TUTORS;
  if (winning.length && comboDeck && !skipCombo)
    return { cards: [...winning[0]!.cards], source: 'combo', mode: 'all', combos: winning };

  const commanderNames = input.commanders.map((c) => c.name);
  const voltron = cards.filter((c) => /equipment|aura/.test(c.card.typeLine.toLowerCase())).length;
  const central = input.commanders.some((c) => {
    const f = cardFeatures(c);
    const inCombo = (input.combos ?? []).some((combo) => combo.cards.includes(c.name));
    return f.draw || f.ramp || f.tutor || inCombo || f.damage.includes('altWin') || voltron >= 10;
  });
  if (central && commanderNames.length)
    return { cards: commanderNames, source: 'commander', mode: 'all', combos: [] };

  // Rota de vitória: as cartas que fecham o jogo (vitória alternativa, overrun, combate extra,
  // multiplicadores e dano a todos os oponentes); basta uma delas em jogo.
  const route = [
    ...new Set(
      cards
        .filter(({ f }) => f.damage.includes('altWin') || f.overrun || f.extraCombat || f.amplifier)
        .map((c) => c.card.name),
    ),
  ];
  if (route.length) return { cards: route, source: 'route', mode: 'any', combos: [] };
  if (commanderNames.length)
    return { cards: commanderNames, source: 'commander', mode: 'all', combos: [] };
  return { cards: [], source: 'none', mode: 'all', combos: [] };
}

/** Soma ponderada dos indicadores (pesos somam 1). */
const axis = (name: ArcanaAxis, indicators: ArcanaIndicator[]): ArcanaAxisScore => {
  const raw = clamp01(indicators.reduce((n, i) => n + i.score * i.weight, 0));
  return {
    axis: name,
    raw: round2(raw),
    score: toTen(name, raw),
    indicators: indicators.map((i) => ({ ...i, score: round2(i.score) })),
  };
};

const names = (list: readonly Analyzed[]) => [...new Set(list.map((c) => c.card.name))];

/** Alcance de cada tipo de dano: do mais fácil ao mais difícil de bloquear. */
const REACH: Record<string, number> = {
  combat: 0.2,
  evasive: 0.4,
  direct: 0.6,
  drain: 0.7,
  poison: 0.8,
  mill: 0.6,
  altWin: 1,
};

/** As seis notas do deck, com o porquê de cada uma. */
export function scoreArcana(
  input: ArcanaDeckInput,
  options: {
    games?: number;
    seed?: number;
    table?: ArcanaTable;
    blockers?: boolean;
    /** Segunda simulação, com remoção do motor, para a Resiliência e a Proteção (padrão: sim). */
    removal?: boolean;
  } = {},
): ArcanaResult {
  const all: Analyzed[] = [...input.commanders, ...input.library].map((card) => ({
    card,
    f: cardFeatures(card),
  }));
  // Pela face da frente: "Instantânea // Terreno" conta como mágica.
  const nonLand = all.filter(
    (c) => !c.card.typeLine.toLowerCase().split('//')[0]!.includes('land'),
  );
  const simulate = (engine: ArcanaEngine, removal = false) =>
    simulateGoldfish(
      {
        commanders: input.commanders,
        library: input.library,
        engine: engine.cards,
        engineMode: engine.mode,
        // Motor de combo: qualquer combo decisivo completo vale (e vence).
        engineSets: engine.combos.map((c) => c.cards),
        graveyardPieces: engine.combos.flatMap((c) => c.graveyard ?? []),
        colorIdentity: input.colorIdentity,
      },
      {
        // A simulação com remoção só alimenta dois indicadores: metade das partidas basta (a aba
        // ficaria ~70% mais lenta com o mesmo número).
        games: removal
          ? Math.max(200, Math.round((options.games ?? 2000) / 2))
          : (options.games ?? 2000),
        seed: options.seed ?? 1,
        table: options.table,
        // A mesa bloqueia (opção A de docs/arcana/proposta-interacao.md), ligado desde 04/12/2026.
        blockers: options.blockers ?? true,
        removal,
      },
    );
  let engine = detectEngine(input, all);
  let simulation = simulate(engine);
  // Combo que nunca fica pronto nas partidas simuladas não é o plano do deck: aparece na lista
  // (deck médio, uma dupla que "cai" junto), mas o deck não o monta. Então o motor é o comandante
  // ou a rota de vitória; o combo segue contando como rota extra (Força e Resiliência).
  // Com muitos tutores, o deck é montado para o combo; se a simulação não o monta (mana grátis,
  // turbo sem terrenos), o limite é dela, e o motor continua sendo o combo.
  const tutorCount = all.filter((c) => c.f.tutor).length;
  if (engine.source === 'combo' && simulation.engineTurn === null && tutorCount < COMBO_TUTORS) {
    const fallback = detectEngine(input, all, { skipCombo: true });
    if (fallback.source !== 'none') {
      engine = fallback;
      simulation = simulate(engine);
    }
  }
  const winCombos = decisiveCombos(input.combos);
  // Opção B da proposta de interação (ligada em 04/12/2026): as mesmas partidas, com a mesa
  // removendo a peça mais valiosa do motor. Só alimenta a Resiliência e a Proteção.
  const removed = options.removal === false ? null : simulate(engine, true);

  // Velocidade. A simulação não vê tudo do cEDH (rituais, mana grátis, habilidades de mana do
  // comandante): a densidade de ramp e mana extra (pesada pelo custo) completa.
  // Ramp e mana extra (pedras, elfos, rituais, buscar terreno), pesados pelo custo: quanto mais
  // barato, mais adianta (custo 0–1 vale 1; 2 vale 0,6; 3 vale 0,35; mais caro, 0,15).
  const accel = nonLand.filter((c) => {
    const text = (c.card.oracleText ?? '').replace(/\([^)]*\)/g, '').toLowerCase();
    // Mágica com um terreno atrás (Fell the Profane // Fell Mire): o "{T}: Add" é da face de
    // terreno, que é a jogada de terreno do turno, não ramp.
    const landBack = /\/\/.*\bland\b/i.test(c.card.typeLine);
    return c.f.ramp || (!landBack && /\badd \{|\badd (one|two|three) mana/.test(text));
  });
  const accelWeight = (cmc: number) => (cmc <= 1 ? 1 : cmc <= 2 ? 0.6 : cmc <= 3 ? 0.35 : 0.15);
  const accelScore = accel.reduce((n, c) => n + accelWeight(c.card.cmc), 0);
  const cheapAccel = accel.filter((c) => c.card.cmc <= 2);
  const commanderEngine = engine.source === 'commander';
  const speed = axis('speed', [
    {
      key: 'engineTurn',
      value: simulation.engineTurn,
      score: turnScore(simulation.engineTurn, options.table),
      // Motor "comandante": o turno dele é só quando o comandante entra; pesa pouco.
      weight: commanderEngine ? 0.1 : 0.25,
      cards: engine.cards,
    },
    {
      key: 'goldTurn',
      value: simulation.goldTurn,
      score: turnScore(simulation.goldTurn, options.table),
      weight: commanderEngine ? 0.6 : 0.45,
    },
    {
      key: 'ramp',
      value: accel.length,
      score: ratio(accelScore, 14),
      weight: 0.3,
      cards: names(accel),
    },
  ]);

  // Força
  const reachOf = ({ f }: Analyzed) =>
    Math.max(
      0,
      ...f.damage.map((d) => (d === 'combat' && f.evasive ? REACH.evasive! : (REACH[d] ?? 0))),
      // Quem dá evasão ao time ou vira os bloqueadores abre o caminho do ataque.
      f.grantsEvasion || f.tapsBlockers ? REACH.evasive! : 0,
    );
  const reachCards = nonLand.filter((c) => reachOf(c) > 0).sort((a, b) => reachOf(b) - reachOf(a));
  const reachTop = reachCards.slice(0, 12).map(reachOf);
  if (winCombos.length) reachTop.unshift(1);
  const reach = reachTop.slice(0, 12).reduce((n, r) => n + r, 0) / 12;
  // A nota usa o dano em vida equivalente (dano de comandante ≈ 1,9); o número mostrado é o real.
  // Combo decisivo: o golpe é do tamanho do jogo.
  const burst = Math.max(ratio(simulation.peakWeighted, 100), winCombos.length ? 0.85 : 0);
  const power = axis('power', [
    { key: 'burst', value: simulation.peakDamage, score: burst, weight: 0.4 },
    {
      key: 'reach',
      value: round2(reach),
      score: reach,
      weight: 0.3,
      cards: names(reachCards.slice(0, 12)),
    },
    {
      key: 'pressure',
      value: round2(simulation.damagePerTurn),
      score: ratio(simulation.damagePerTurnWeighted, 50),
      weight: 0.3,
    },
  ]);

  // Interação: cinco ameaças, com teto por tipo; instantâneas e baratas pesam mais.
  const THREATS = [
    ['creature', 7],
    ['wide', 3],
    ['artifact', 5],
    ['enchantment', 4],
    ['stack', 8],
  ] as const;
  const answerWeight = (c: Analyzed) => 0.4 + (c.f.instantSpeed ? 0.3 : 0) + (c.f.cheap ? 0.3 : 0);
  /** A contramágica responde a ameaça quando ela é conjurada: meia resposta (04/12/2026). */
  const counterCovers = (c: Analyzed, threat: string) =>
    (c.f.counterScope === 'any' && ['creature', 'artifact', 'enchantment'].includes(threat)) ||
    (c.f.counterScope === 'noncreature' && ['artifact', 'enchantment'].includes(threat)) ||
    (c.f.counterScope === 'creature' && threat === 'creature');
  const coverage = THREATS.map(([threat, cap]) => {
    // Terrenos que respondem (Otawara, Boseiju…) também contam.
    const answers = all.filter((c) => c.f.answers.includes(threat));
    const counters = all.filter((c) => !c.f.answers.includes(threat) && counterCovers(c, threat));
    const direct = answers.reduce((n, c) => n + answerWeight(c), 0);
    const weighted = direct + counters.reduce((n, c) => n + answerWeight(c) / 2, 0);
    return {
      threat,
      cards: names([...answers, ...counters]),
      cover: ratio(weighted, cap),
      // "Tipos cobertos" só com respostas diretas: a contramágica sozinha não cobre um tipo.
      directCover: ratio(direct, cap),
    };
  });
  const covered = coverage.filter((c) => c.directCover >= 0.6).length;
  const interaction = axis('interaction', [
    ...coverage.map((c) => ({
      key: `answers.${c.threat}`,
      value: c.cards.length,
      score: c.cover,
      weight: 0.14,
      cards: c.cards,
    })),
    { key: 'covered', value: covered, score: covered / 5, weight: 0.3 },
  ]);

  // Proteção: do motor (60%) e da vida (40%).
  const guards = nonLand.filter((c) => c.f.protectsEngine);
  const guardWeight = guards.reduce(
    (n, c) => n + 0.5 + (c.f.instantSpeed ? 0.25 : 0) + (c.f.cheap ? 0.25 : 0),
    0,
  );
  const byDefense = (kind: string) =>
    nonLand.filter((c) => c.f.lifeDefense.includes(kind as never));
  const blockers = byDefense('blocker');
  const lifegain = byDefense('lifegain');
  const fogs = byDefense('fog');
  const forts = nonLand.filter(
    (c) => c.f.lifeDefense.includes('pillowfort') || (c.card.arcanaTags ?? []).includes('tax'),
  );
  const life = clamp01(
    ratio(blockers.length, 20) * 0.3 +
      ratio(lifegain.length, 8) * 0.2 +
      ratio(fogs.length, 3) * 0.2 +
      ratio(forts.length, 4) * 0.3,
  );
  // Remoções impedidas pela proteção nas partidas com remoção; sem tentativas (o motor nunca
  // ficou pronto), vale a contagem de protetores.
  const stopped = removed?.removalStopped ?? null;
  const protection = axis('protection', [
    ...(stopped !== null
      ? [{ key: 'removalsStopped', value: round2(stopped), score: stopped, weight: 0.35 }]
      : []),
    {
      key: 'engineGuards',
      value: guards.length,
      score: ratio(guardWeight, 12),
      weight: stopped !== null ? 0.3 : 0.6,
      cards: names(guards),
    },
    {
      key: 'lifeDefense',
      value: blockers.length + lifegain.length + fogs.length + forts.length,
      score: life,
      weight: stopped !== null ? 0.35 : 0.4,
      cards: names([...fogs, ...forts, ...lifegain, ...blockers]).slice(0, 20),
    },
  ]);

  // Resiliência
  const creatures = nonLand.filter((c) => (c.f.power ?? 0) > 0);
  const routes = [
    winCombos.length > 0,
    creatures.length >= 15 || nonLand.some((c) => c.f.overrun || c.f.extraCombat),
    nonLand.filter((c) => c.f.damage.includes('direct') || c.f.damage.includes('drain')).length >=
      4,
    nonLand.some((c) => c.f.damage.includes('altWin')),
  ].filter(Boolean).length;
  const commanderNames = input.commanders.map((c) => c.name);
  const commanderShare = engine.cards.length
    ? engine.cards.filter((n) => commanderNames.includes(n)).length / engine.cards.length
    : 0;
  const recursion = nonLand.filter((c) => c.f.recursion);
  const locks = nonLand.filter((c) => c.f.lock);
  // Quanto o deck ainda vence até o turno 10 com a mesa removendo o motor, em relação a sem
  // remoção (até o 15, quase todo deck acaba vencendo e a razão fica perto de 1). Deck que quase
  // não vence até o 10 sem oponente (controle) fica no meio: a razão seria só ruído.
  const baseWins = simulation.winsByTurn[9] ?? 0;
  const removedWins = removed?.winsByTurn[9] ?? 0;
  const survival = baseWins < 0.05 ? 0.5 : clamp01(removedWins / baseWins);
  const resilience = axis('resilience', [
    ...(removed
      ? [{ key: 'survivesRemoval', value: round2(survival), score: survival, weight: 0.35 }]
      : []),
    { key: 'winRoutes', value: routes, score: ratio(routes, 3), weight: removed ? 0.25 : 0.35 },
    {
      key: 'commanderDependence',
      value: round2(commanderShare),
      score: engine.mode === 'any' ? 1 : 1 - commanderShare,
      weight: removed ? 0.15 : 0.25,
    },
    {
      key: 'redundancy',
      value: recursion.length + Math.max(0, winCombos.length - 1),
      score: clamp01(ratio(recursion.length, 8) * 0.6 + ratio(winCombos.length - 1, 3) * 0.4),
      weight: removed ? 0.15 : 0.25,
      cards: names(recursion),
    },
    {
      key: 'locks',
      value: locks.length,
      score: ratio(locks.length, 3),
      weight: removed ? 0.1 : 0.15,
      cards: names(locks),
    },
  ]);

  // Consistência
  const draws = nonLand.filter((c) => c.f.draw);
  const tutors = nonLand.filter((c) => c.f.tutor);
  // Fontes de mana na mão inicial: terrenos e mana rápida (o cEDH troca terreno por mana rápida).
  const lands = input.library.filter((c) =>
    c.typeLine.toLowerCase().split('//')[0]!.includes('land'),
  ).length;
  const sources = Math.min(input.library.length, lands + cheapAccel.length);
  const size = input.library.length;
  const goodHand = size >= 7 ? atLeast(size, sources, 7, 2) - atLeast(size, sources, 7, 6) : 0;
  // Correção de cor (decks de 2+ cores): terrenos que geram duas ou mais cores, qualquer cor,
  // fetchlands e Urborg/Yavimaya. Monocolor não precisa.
  const fixers = all.filter((c) => c.f.fixer);
  const landTotal = all.filter((c) =>
    c.card.typeLine.toLowerCase().split('//')[0]!.includes('land'),
  ).length;
  const fixing =
    (input.colorIdentity?.length ?? 0) <= 1
      ? 1
      : ratio(fixers.length, Math.max(1, landTotal * 0.4));
  const consistency = axis('consistency', [
    {
      key: 'engineByTurn6',
      value: round2(simulation.engineByTurn6),
      score: simulation.engineByTurn6,
      // Motor "comandante": quase sempre pronto até o 6 (o comandante sempre entra); pesa pouco.
      weight: commanderEngine ? 0.1 : 0.25,
      cards: engine.cards,
    },
    {
      key: 'drawAndTutors',
      value: draws.length + tutors.length,
      score: ratio(draws.length + 3 * tutors.length, 40),
      weight: commanderEngine ? 0.55 : 0.4,
      cards: names([...tutors, ...draws]),
    },
    {
      key: 'openingHand',
      value: round2(goodHand),
      score: clamp01((goodHand - 0.6) / 0.35),
      weight: 0.2,
    },
    {
      key: 'colorFixing',
      value: round2(fixing),
      score: fixing,
      weight: 0.15,
      cards: names(fixers),
    },
  ]);

  return {
    engine,
    axes: [speed, power, interaction, protection, resilience, consistency],
    simulation,
  };
}
