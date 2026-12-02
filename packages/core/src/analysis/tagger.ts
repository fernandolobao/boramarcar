import { DomainError } from '../errors';
import { SCRYFALL_API } from '../decks/scryfall';
import type { FetchLike } from '../decks/types';
import { EXTERNAL_TIMEOUT_MS, withTimeout } from '../external';

/**
 * Funções de carta pelo Scryfall Tagger (4.5). As quatro primeiras entram na nota do deck;
 * as demais são informativas. Tags conferidas na busca do Scryfall (otag:…).
 */
export const TAGGER_ROLES = [
  'ramp',
  'draw',
  'removal',
  'wipe',
  'tutor',
  'protection',
  'recursion',
  'counterspell',
] as const;
export type TaggerRole = (typeof TAGGER_ROLES)[number];

export const ROLE_OTAG: Record<TaggerRole, string> = {
  ramp: 'ramp',
  draw: 'card-advantage',
  removal: 'removal',
  wipe: 'sweeper',
  tutor: 'tutor',
  protection: 'protection',
  recursion: 'recursion',
  counterspell: 'counterspell',
};

/** Limite do parâmetro `q` da busca do Scryfall. */
const MAX_QUERY = 1000;

const quoted = (name: string) => `!"${name.replace(/"/g, '')}"`;

/** Divide os nomes em buscas `otag:x (!"A" or !"B" …)` que cabem no limite de 1000 caracteres. */
export function buildTagQueries(tag: string, names: readonly string[]): string[] {
  const prefix = `otag:${tag} (`;
  const queries: string[] = [];
  let current: string[] = [];
  const length = (parts: string[]) => prefix.length + parts.join(' or ').length + 1;
  for (const name of [...new Set(names)]) {
    const next = [...current, quoted(name)];
    if (current.length && length(next) > MAX_QUERY) {
      queries.push(`${prefix}${current.join(' or ')})`);
      current = [quoted(name)];
    } else {
      current = next;
    }
  }
  if (current.length) queries.push(`${prefix}${current.join(' or ')})`);
  return queries;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Tags do Tagger usadas pelo Bracket Arcana (eixos de Interação, Força, Proteção, Resiliência e
 * Consistência). O nome é o da tag no Scryfall (`otag:…`); todas conferidas em 03/12/2026.
 */
export const ARCANA_TAGS = [
  // Interação: os cinco tipos de ameaça.
  'creature-removal',
  'artifact-removal',
  'enchantment-removal',
  'planeswalker-removal',
  'sweeper',
  'counterspell',
  'hand-disruption',
  'graveyard-hate',
  // Força: o tipo e o tamanho do dano.
  'burn',
  'evasion',
  'extra-combat',
  'overrun',
  'anthem',
  'combat-trick',
  'win-condition',
  // Resiliência e Consistência.
  'recursion',
  'self-mill',
  'sacrifice-outlet',
  'tutor-creature',
  // Proteção: do motor e da vida.
  'protects-creature',
  'protects-permanent',
  'lifegain',
  'fog',
  'pillowfort',
  'tax',
] as const;
export type ArcanaTag = (typeof ARCANA_TAGS)[number];

/**
 * Consulta o Tagger: uma busca por tag e lote de nomes. Retorna as chaves de cada carta (nome em
 * minúsculas, também a frente de cartas de duas faces). 404 = nenhuma carta do lote tem a tag.
 */
async function fetchOtags<K extends string>(
  names: readonly string[],
  tags: Readonly<Record<K, string>>,
  options: { fetch: FetchLike; delayMs?: number; userAgent?: string },
): Promise<Map<string, K[]>> {
  const found = new Map<string, K[]>(names.map((n) => [n.toLowerCase(), [] as K[]]));
  const delayMs = options.delayMs ?? 100;
  let first = true;
  for (const key of Object.keys(tags) as K[]) {
    for (const q of buildTagQueries(tags[key], names)) {
      if (!first && delayMs > 0) await sleep(delayMs);
      first = false;
      const response = await withTimeout(
        options.fetch,
        EXTERNAL_TIMEOUT_MS.tagger,
        'Scryfall Tagger',
      )(`${SCRYFALL_API}/cards/search?q=${encodeURIComponent(q)}&unique=cards`, {
        headers: {
          Accept: 'application/json',
          'User-Agent': options.userAgent ?? 'ArcanaKin/1.0',
        },
      });
      if (response.status === 404) continue;
      if (!response.ok) {
        throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
      }
      const body = (await response.json()) as { data?: { name: string }[] };
      for (const card of body.data ?? []) {
        for (const name of [card.name.toLowerCase(), card.name.split(' // ')[0]!.toLowerCase()]) {
          const list = found.get(name);
          if (list && !list.includes(key)) list.push(key);
        }
      }
    }
  }
  return found;
}

/**
 * Funções do Tagger para os nomes informados (100 cartas ≈ 8 funções × 2–3 lotes). Retorna as
 * funções de cada carta (nome em minúsculas).
 */
export function fetchCardRoles(
  names: readonly string[],
  options: { fetch: FetchLike; delayMs?: number; userAgent?: string },
): Promise<Map<string, TaggerRole[]>> {
  return fetchOtags(names, ROLE_OTAG, options);
}

/** Tags do Bracket Arcana para os nomes informados (só quando alguém com a flag abre a aba). */
export function fetchArcanaTags(
  names: readonly string[],
  options: { fetch: FetchLike; delayMs?: number; userAgent?: string },
): Promise<Map<string, ArcanaTag[]>> {
  return fetchOtags(
    names,
    Object.fromEntries(ARCANA_TAGS.map((t) => [t, t])) as Record<ArcanaTag, string>,
    options,
  );
}
