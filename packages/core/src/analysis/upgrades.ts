import type { CardData } from '../decks/types';
import { cardRoles, isLand, type ScoredRole } from './roles';

/** Uma carta da coleção que pode entrar no deck, com as cópias livres (fora de outros decks). */
export interface CollectionCandidate extends Pick<
  CardData,
  | 'name'
  | 'typeLine'
  | 'oracleText'
  | 'roles'
  | 'colorIdentity'
  | 'legalities'
  | 'cmc'
  | 'manaCost'
  | 'imageUri'
  | 'edhrecRank'
> {
  /** Cópias que não estão em outros decks publicados. */
  free: number;
  owned: number;
}

/**
 * "Melhore com o que você já tem" (17.2): as cartas da coleção que fazem a função `role` e podem
 * entrar no deck — dentro da identidade de cor, legais no formato (quando se sabe), fora do deck
 * e sem terrenos. Primeiro as com cópia livre; depois as mais jogadas (EDHREC) e as mais baratas
 * de mana. Uma por nome.
 */
export function collectionUpgrades(
  candidates: readonly CollectionCandidate[],
  input: {
    role: ScoredRole;
    identity: readonly string[];
    /** Formato do Scryfall para a legalidade (`commander`, `modern`…); `null` = não confere. */
    format: string | null;
    inDeck: ReadonlySet<string>;
    limit?: number;
  },
): CollectionCandidate[] {
  const allowed = new Set(input.identity.map((c) => c.toUpperCase()));
  const seen = new Set<string>();
  return candidates
    .filter((c) => {
      const key = c.name.toLowerCase();
      if (input.inDeck.has(key) || seen.has(key)) return false;
      if (isLand(c)) return false;
      if (!c.colorIdentity.every((color) => allowed.has(color.toUpperCase()))) return false;
      const legality = input.format ? c.legalities?.[input.format] : undefined;
      if (legality && legality !== 'legal') return false;
      if (!cardRoles(c).roles.has(input.role)) return false;
      seen.add(key);
      return true;
    })
    .sort(
      (a, b) =>
        Number(b.free > 0) - Number(a.free > 0) ||
        (a.edhrecRank ?? Infinity) - (b.edhrecRank ?? Infinity) ||
        a.cmc - b.cmc ||
        a.name.localeCompare(b.name),
    )
    .slice(0, input.limit ?? 8);
}

/** Ordena as alternativas pelo preço (as sem preço no fim), da mais barata para a mais cara. */
export function cheapestFirst<T extends { priceUsd?: string | null }>(cards: readonly T[]): T[] {
  const price = (c: T) => {
    const value = c.priceUsd ? Number(c.priceUsd) : NaN;
    return Number.isFinite(value) ? value : Infinity;
  };
  return [...cards].sort((a, b) => price(a) - price(b));
}
