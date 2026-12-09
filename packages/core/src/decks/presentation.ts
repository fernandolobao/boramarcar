/** Agrupamento e totais de cartas para exibir o deck (visual e lista). */

export const CARD_TYPE_GROUPS = [
  'creature',
  'planeswalker',
  'battle',
  'instant',
  'sorcery',
  'artifact',
  'enchantment',
  'land',
  'other',
] as const;
export type CardTypeGroup = (typeof CARD_TYPE_GROUPS)[number];

/**
 * Grupo de tipo da carta, na ordem usada por Moxfield/Archidekt: criatura vence os demais
 * (Artifact Creature é criatura), depois planeswalker, batalha, mágica instantânea, feitiço,
 * artefato, encantamento e terreno. Só a face da frente conta em cartas de duas faces.
 */
export function cardTypeGroup(typeLine: string | null | undefined): CardTypeGroup {
  const front = (typeLine ?? '').split('//')[0]!.split('—')[0]!;
  if (/\bCreature\b/.test(front)) return 'creature';
  if (/\bPlaneswalker\b/.test(front)) return 'planeswalker';
  if (/\bBattle\b/.test(front)) return 'battle';
  if (/\bInstant\b/.test(front)) return 'instant';
  if (/\bSorcery\b/.test(front)) return 'sorcery';
  if (/\bLand\b/.test(front)) return 'land';
  if (/\bArtifact\b/.test(front)) return 'artifact';
  if (/\bEnchantment\b/.test(front)) return 'enchantment';
  return 'other';
}

export interface PresentableEntry {
  quantity: number;
  isProxy: boolean;
  /** Linha foil: o preço é o foil (`priceUsdFoil`), se houver. */
  isFoil?: boolean;
  card: {
    typeLine: string;
    cmc: number;
    priceUsd?: string | null;
    priceUsdFoil?: string | null;
  } | null;
}

/** Preço de uma cópia em USD: foil usa o preço foil (ou o comum, se não houver). */
export function linePriceUsd(entry: Pick<PresentableEntry, 'isFoil' | 'card'>): number | null {
  const parse = (v: string | null | undefined) => (v == null || v === '' ? NaN : Number(v));
  const regular = parse(entry.card?.priceUsd);
  const foil = entry.isFoil ? parse(entry.card?.priceUsdFoil) : NaN;
  const price = Number.isFinite(foil) ? foil : regular;
  return Number.isFinite(price) ? price : null;
}

/** Agrupa por tipo (ordem fixa, grupos vazios omitidos); dentro do grupo, por custo e nome. */
export function groupEntriesByType<T extends PresentableEntry & { name: string }>(
  entries: readonly T[],
) {
  const groups = new Map<CardTypeGroup, T[]>();
  for (const entry of entries) {
    const key = cardTypeGroup(entry.card?.typeLine);
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return CARD_TYPE_GROUPS.filter((g) => groups.has(g)).map((group) => {
    const items = groups
      .get(group)!
      .sort((a, b) => (a.card?.cmc ?? 0) - (b.card?.cmc ?? 0) || a.name.localeCompare(b.name));
    return { group, entries: items, count: items.reduce((sum, e) => sum + e.quantity, 0) };
  });
}

/**
 * Preço estimado do deck em dólares (Scryfall), separando o que é proxy. Linhas foil usam o
 * preço foil.
 * Cartas sem preço não entram e são contadas em `missing`.
 */
export function deckPrice(entries: readonly PresentableEntry[]) {
  let owned = 0;
  let proxies = 0;
  let missing = 0;
  for (const entry of entries) {
    const price = linePriceUsd(entry);
    if (price === null) {
      missing += entry.quantity;
      continue;
    }
    if (entry.isProxy) proxies += price * entry.quantity;
    else owned += price * entry.quantity;
  }
  const round = (v: number) => Math.round(v * 100) / 100;
  return { owned: round(owned), proxies: round(proxies), total: round(owned + proxies), missing };
}

/** Ordem das cartas na página do deck e no carrossel da carta; padrão: número de coleção. */
export const CARD_ORDERS = ['number', 'name', 'mana'] as const;
export type CardOrder = (typeof CARD_ORDERS)[number];

/** Número de coleção para ordenar ("12a" → 12; sem número fica no fim). */
const collectorOf = (collectorNumber: string | null | undefined) => {
  const n = Number.parseInt(collectorNumber ?? '', 10);
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
};

/**
 * Ordena as cartas de um grupo: número de coleção (padrão), nome ou valor de mana; empate pelo
 * nome. Mesma ordem no site e no app.
 */
export function sortDeckLines<
  T extends {
    name: string;
    card?: { collectorNumber?: string | null; cmc?: number | null } | null;
  },
>(lines: readonly T[], order: CardOrder): T[] {
  const key = (line: T) =>
    order === 'number'
      ? collectorOf(line.card?.collectorNumber)
      : order === 'mana'
        ? (line.card?.cmc ?? 0)
        : 0;
  return [...lines].sort((a, b) => key(a) - key(b) || a.name.localeCompare(b.name));
}
