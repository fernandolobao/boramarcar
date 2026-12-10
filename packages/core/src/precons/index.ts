import { z } from 'zod';
import { cardRoles, isLand, SCORED_ROLES, type ScoredRole } from '../analysis/roles';
import { DomainError } from '../errors';
import { EXTERNAL_TIMEOUT_MS, readJsonLimited, withRetry, withTimeout } from '../external';
import type { CardData, FetchLike } from '../decks/types';

/**
 * Guias para melhorar decks pré-montados (17.3). As listas vêm do MTGJSON (dados abertos dos
 * produtos de Magic); as cartas, do Scryfall. O guia é calculado: as funções abaixo da meta do
 * Commander, o que entra (barato, entre as mais jogadas da função) e o que sai (sem função de
 * ramp, compra, remoção ou varredura, das menos jogadas).
 */

const MTGJSON = 'https://mtgjson.com/api/v5';

/** Preço em dólar da carta; sem preço, `Infinity` (vai para o fim). */
const usd = (c: Pick<CardData, 'priceUsd'>) => {
  const value = c.priceUsd ? Number(c.priceUsd) : NaN;
  return Number.isFinite(value) ? value : Infinity;
};

export interface PreconSummary {
  /** Nome do arquivo no MTGJSON (ex.: `AngelicAscension_FDC`), a chave do deck. */
  fileName: string;
  name: string;
  /** Código da coleção (ex.: `FDC`). */
  code: string;
  releaseDate: string;
}

export interface PreconCard {
  name: string;
  count: number;
  scryfallId: string | null;
}

export interface Precon extends PreconSummary {
  commanders: PreconCard[];
  cards: PreconCard[];
}

const listSchema = z.object({
  data: z.array(
    z
      .object({
        fileName: z.string(),
        name: z.string(),
        code: z.string(),
        releaseDate: z.string().nullish(),
        type: z.string(),
      })
      .loose(),
  ),
});

const cardSchema = z
  .object({
    name: z.string(),
    count: z.number().default(1),
    identifiers: z.object({ scryfallId: z.string().nullish() }).loose().nullish(),
  })
  .loose();
const deckSchema = z.object({
  data: z
    .object({
      name: z.string(),
      code: z.string(),
      releaseDate: z.string().nullish(),
      commander: z.array(cardSchema).default([]),
      mainBoard: z.array(cardSchema).default([]),
    })
    .loose(),
});

const mtgjsonFetch = (fetchFn: FetchLike) =>
  withRetry(withTimeout(fetchFn, EXTERNAL_TIMEOUT_MS.importer, 'MTGJSON'));

/** Endereço amigável do guia: o nome do arquivo em minúsculas (`angelicascension_fdc`). */
export const preconSlug = (fileName: string) => fileName.toLowerCase();

/** Decks pré-montados de Commander do MTGJSON, do mais novo para o mais antigo. */
export async function fetchCommanderPrecons(fetchFn: FetchLike): Promise<PreconSummary[]> {
  const response = await mtgjsonFetch(fetchFn)(`${MTGJSON}/DeckList.json`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new DomainError('upstream_error', `MTGJSON respondeu ${response.status}`);
  const { data } = listSchema.parse(await readJsonLimited(response, { service: 'MTGJSON' }));
  return (
    data
      // A edição de colecionador tem as mesmas cartas do deck comum: um guia só.
      .filter(
        (d) =>
          d.type === 'Commander Deck' &&
          d.releaseDate &&
          !/collector'?s edition/i.test(d.name) &&
          !/CollectorsEdition/i.test(d.fileName),
      )
      .map((d) => ({
        fileName: d.fileName,
        name: d.name,
        code: d.code,
        releaseDate: d.releaseDate!,
      }))
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || a.name.localeCompare(b.name))
  );
}

/** Os lançados nos últimos `months` meses (os guias cobrem os decks que ainda estão nas lojas). */
export function recentPrecons(list: readonly PreconSummary[], now: Date, months = 24) {
  const from = new Date(now);
  from.setUTCMonth(from.getUTCMonth() - months);
  const cutoff = from.toISOString().slice(0, 10);
  const today = now.toISOString().slice(0, 10);
  return list.filter((p) => p.releaseDate >= cutoff && p.releaseDate <= today);
}

/** A lista de um deck pré-montado (comandantes e as 99). */
export async function fetchPrecon(summary: PreconSummary, fetchFn: FetchLike): Promise<Precon> {
  if (!/^[\w-]+$/.test(summary.fileName))
    throw new DomainError('invalid_input', 'Deck pré-montado inválido');
  const response = await mtgjsonFetch(fetchFn)(`${MTGJSON}/decks/${summary.fileName}.json`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new DomainError('upstream_error', `MTGJSON respondeu ${response.status}`);
  const { data } = deckSchema.parse(await readJsonLimited(response, { service: 'MTGJSON' }));
  const card = (c: z.infer<typeof cardSchema>): PreconCard => ({
    name: c.name,
    count: c.count,
    scryfallId: c.identifiers?.scryfallId ?? null,
  });
  return {
    ...summary,
    commanders: data.commander.map(card),
    cards: data.mainBoard.map(card),
  };
}

export interface GuideSwap {
  role: ScoredRole;
  in: Pick<CardData, 'name' | 'manaCost' | 'imageUri' | 'priceUsd' | 'cmc'>;
  out: Pick<CardData, 'name' | 'manaCost' | 'cmc'>;
}

export interface PreconGuide {
  /** Funções abaixo da meta: quantas o deck tem e a meta. */
  deficits: { role: ScoredRole; have: number; target: number }[];
  swaps: GuideSwap[];
  /** Soma dos preços do que entra (US$), sem as cartas sem preço. */
  totalUsd: number;
}

/**
 * O guia de um deck pré-montado (17.3): para cada função abaixo da meta, até `perRole` cartas
 * baratas entre as `pool` mais jogadas da função (`candidates`, na ordem de popularidade), no
 * lugar das cartas do deck sem função de ramp, compra, remoção ou varredura, das menos jogadas
 * (e mais caras de mana) para as mais. Terrenos e comandantes nunca saem.
 */
export function preconUpgradeGuide(input: {
  cards: readonly (CardData & { count: number })[];
  commanders: readonly string[];
  targets: Record<ScoredRole, number>;
  candidates: Partial<Record<ScoredRole, readonly CardData[]>>;
  perRole?: number;
  pool?: number;
  maxSwaps?: number;
}): PreconGuide {
  const { perRole = 3, pool = 30, maxSwaps = 10 } = input;
  const commanders = new Set(input.commanders.map((n) => n.toLowerCase()));
  const inDeck = new Set(input.cards.map((c) => c.name.toLowerCase()));
  const have = Object.fromEntries(SCORED_ROLES.map((r) => [r, 0])) as Record<ScoredRole, number>;
  for (const c of input.cards) {
    if (isLand(c) || commanders.has(c.name.toLowerCase())) continue;
    for (const role of cardRoles(c).roles)
      if ((SCORED_ROLES as readonly string[]).includes(role)) have[role as ScoredRole] += c.count;
  }
  const deficits = SCORED_ROLES.filter((r) => have[r] < input.targets[r])
    .map((role) => ({ role, have: have[role], target: input.targets[role] }))
    // A maior falta (proporcional) primeiro.
    .sort((a, b) => a.have / a.target - b.have / b.target);

  const outPool = input.cards
    .filter(
      (c) =>
        !isLand(c) &&
        !commanders.has(c.name.toLowerCase()) &&
        ![...cardRoles(c).roles].some((r) => (SCORED_ROLES as readonly string[]).includes(r)),
    )
    .sort(
      (a, b) =>
        (b.edhrecRank ?? Infinity) - (a.edhrecRank ?? Infinity) ||
        b.cmc - a.cmc ||
        a.name.localeCompare(b.name),
    );

  const swaps: GuideSwap[] = [];
  const taken = new Set<string>();
  for (const d of deficits) {
    const options = (input.candidates[d.role] ?? [])
      .filter((c) => !inDeck.has(c.name.toLowerCase()) && !isLand(c))
      .slice(0, pool)
      .filter((c) => Number.isFinite(usd(c)))
      .sort((a, b) => usd(a) - usd(b));
    const need = Math.min(perRole, d.target - d.have);
    for (const card of options) {
      if (swaps.length >= maxSwaps || swaps.filter((s) => s.role === d.role).length >= need) break;
      if (taken.has(card.name.toLowerCase())) continue;
      const out = outPool.shift();
      if (!out) break;
      taken.add(card.name.toLowerCase());
      swaps.push({
        role: d.role,
        in: {
          name: card.name,
          manaCost: card.manaCost,
          imageUri: card.imageUri,
          priceUsd: card.priceUsd,
          cmc: card.cmc,
        },
        out: { name: out.name, manaCost: out.manaCost, cmc: out.cmc },
      });
    }
  }
  const totalUsd = swaps.reduce((sum, s) => sum + (Number(s.in.priceUsd) || 0), 0);
  return { deficits, swaps, totalUsd: Math.round(totalUsd * 100) / 100 };
}
