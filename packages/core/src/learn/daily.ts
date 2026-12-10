import { CHALLENGES, challengeOptions, type ChallengeSide } from './challenges';
import { DAILY_CHALLENGES } from './challenges-daily';
import { GLOSSARY, type GlossaryEntry } from './glossary';
import type { LearnLocale, LessonId } from './index';
import { addLocalDays } from '../time';

/**
 * Desafio do dia (17.6): uma pergunta por dia, a mesma para todo mundo. Revezamento fixo entre as
 * situações de mesa da trilha (12.4) e perguntas do glossário ("O que faz Atropelar?", com a
 * definição certa e três de outros termos). A resposta é conferida no servidor (o navegador só
 * recebe os textos das respostas).
 */
export type DailyItem = { kind: 'challenge'; id: string } | { kind: 'glossary'; id: string };

/** As situações do revezamento: as da trilha e as que só existem no desafio do dia. */
const ALL_CHALLENGES = [...CHALLENGES, ...DAILY_CHALLENGES];

/** O texto cita o termo (palavra inteira, sem diferenciar maiúsculas). */
function mentions(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, 'iu').test(text);
}

/**
 * Termos do glossário que viram pergunta (e resposta errada): só os cuja explicação não cita o
 * próprio termo, nos dois idiomas. Assim nenhuma resposta entrega o nome nem precisa de lacuna.
 */
const QUIZ_GLOSSARY = GLOSSARY.filter((g) =>
  (['pt-BR', 'en'] as const).every((l) => !mentions(g[l].text, g[l].term)),
);

/** Dia zero do revezamento (data local "AAAA-MM-DD"). */
export const DAILY_EPOCH = '2026-01-01';

/** FNV-1a de 32 bits: semente fixa a partir de um texto. */
function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a mesma semente dá a mesma sequência (servidor, navegador e app). */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  const random = seeded(seedOf(seed));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * A ordem do revezamento: as duas listas embaralhadas (ordem fixa) e intercaladas na proporção,
 * para as situações de mesa ficarem espalhadas entre as perguntas do glossário.
 */
export function dailyPool(): DailyItem[] {
  const challenges = shuffled(ALL_CHALLENGES, 'daily-challenges').map((c): DailyItem => ({
    kind: 'challenge',
    id: c.id,
  }));
  const glossary = shuffled(QUIZ_GLOSSARY, 'daily-glossary').map((g): DailyItem => ({
    kind: 'glossary',
    id: g.id,
  }));
  const total = challenges.length + glossary.length;
  const out: DailyItem[] = [];
  let c = 0;
  let g = 0;
  for (let i = 0; i < total; i++) {
    const wantsChallenge =
      Math.floor(((i + 1) * challenges.length) / total) >
      Math.floor((i * challenges.length) / total);
    out.push(wantsChallenge && c < challenges.length ? challenges[c++]! : glossary[g++]!);
  }
  return out;
}

const POOL = dailyPool();
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Dias desde `DAILY_EPOCH` (pode ser negativo). */
function dayNumber(day: string): number {
  if (!DAY_RE.test(day)) throw new RangeError(`Dia inválido: ${day}`);
  return Math.round(
    (Date.parse(`${day}T12:00:00Z`) - Date.parse(`${DAILY_EPOCH}T12:00:00Z`)) / 86_400_000,
  );
}

/** Id estável do item (o que fica salvo na resposta). */
export const dailyItemId = (item: DailyItem) => `${item.kind}:${item.id}`;

/** O item do dia (data local "AAAA-MM-DD"). */
export function dailyItemFor(day: string): DailyItem {
  const n = dayNumber(day);
  return POOL[((n % POOL.length) + POOL.length) % POOL.length]!;
}

export interface DailyOption {
  text: string;
  correct: boolean;
  why: string;
}

/** A pergunta do dia, completa (com as respostas certas): só no servidor. */
export interface DailyQuestionFull {
  day: string;
  itemId: string;
  kind: DailyItem['kind'];
  title: string;
  question: string;
  /** Só nas situações de mesa. */
  situation?: string;
  you?: ChallengeSide;
  opponent?: ChallengeSide;
  /** Lição da trilha que explica o assunto. */
  lesson?: LessonId;
  options: DailyOption[];
}

const GLOSSARY_TEXT = {
  'pt-BR': {
    title: (term: string) => `O que faz “${term}”?`,
    question: (term: string) => `Qual destas frases explica “${term}”?`,
    right: (term: string, text: string) => `Isso: ${term}. ${text}`,
    wrong: (term: string) => `Essa é a explicação de “${term}”.`,
  },
  en: {
    title: (term: string) => `What does “${term}” do?`,
    question: (term: string) => `Which of these explains “${term}”?`,
    right: (term: string, text: string) => `Right: ${term}. ${text}`,
    wrong: (term: string) => `That one explains “${term}”.`,
  },
} as const;

function glossaryQuestion(entry: GlossaryEntry, day: string, locale: LearnLocale) {
  const t = GLOSSARY_TEXT[locale];
  const own = entry[locale];
  // Três distrações do mesmo tipo (palavra-chave ou termo do jogo), fixas para o dia, sem as que
  // citam o termo perguntado (entregariam a resposta errada como "parecida").
  const others = shuffled(
    QUIZ_GLOSSARY.filter(
      (g) =>
        g.id !== entry.id &&
        g.kind === entry.kind &&
        // Nos dois idiomas, para as respostas serem as mesmas (e na mesma ordem) em qualquer um.
        (['pt-BR', 'en'] as const).every((l) => !mentions(g[l].text, entry[l].term)),
    ),
    `daily-${day}-${entry.id}`,
  ).slice(0, 3);
  const options: DailyOption[] = [
    { text: own.text, correct: true, why: t.right(own.term, own.text) },
    ...others.map((g) => ({
      text: g[locale].text,
      correct: false,
      why: t.wrong(g[locale].term),
    })),
  ];
  return {
    title: t.title(own.term),
    question: t.question(own.term),
    lesson: entry.lesson,
    options: shuffled(options, `daily-order-${day}`),
  };
}

/** A pergunta de um dia no idioma pedido, com as respostas certas (para conferir no servidor). */
export function dailyQuestion(day: string, locale: LearnLocale): DailyQuestionFull {
  const item = dailyItemFor(day);
  const base = { day, itemId: dailyItemId(item), kind: item.kind };
  if (item.kind === 'challenge') {
    const challenge = ALL_CHALLENGES.find((c) => c.id === item.id)!;
    const text = challenge[locale];
    return {
      ...base,
      title: text.title,
      question: text.question,
      situation: text.situation,
      you: text.you,
      opponent: text.opponent,
      lesson: challenge.lesson,
      options: challengeOptions(challenge, locale),
    };
  }
  const entry = GLOSSARY.find((g) => g.id === item.id)!;
  return { ...base, ...glossaryQuestion(entry, day, locale) };
}

/** Título de um item salvo (para o histórico), ou null se ele não existe mais. */
export function dailyItemTitle(itemId: string, locale: LearnLocale): string | null {
  const [kind, id] = itemId.split(':');
  if (kind === 'challenge') return ALL_CHALLENGES.find((c) => c.id === id)?.[locale].title ?? null;
  if (kind === 'glossary') {
    const entry = GLOSSARY.find((g) => g.id === id);
    return entry ? GLOSSARY_TEXT[locale].title(entry[locale].term) : null;
  }
  return null;
}

/** Sem as respostas: o que vai para o navegador e o app antes de responder. */
export function publicDailyQuestion(q: DailyQuestionFull) {
  const { options, ...rest } = q;
  return { ...rest, options: options.map((o) => o.text) };
}

/**
 * Sequência: dias seguidos com resposta (certa ou errada) até hoje. Se hoje ainda não respondeu,
 * conta até ontem (a sequência só quebra quando um dia passa em branco).
 */
export function dailyStreak(answeredDays: readonly string[], today: string): number {
  const days = new Set(answeredDays);
  let cursor = days.has(today) ? today : addLocalDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = addLocalDays(cursor, -1);
  }
  return streak;
}
