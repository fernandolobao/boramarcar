import { DECK_BOARDS } from './types';

/**
 * Histórico do deck: cada versão guarda a lista inteira (uma linha por carta, edição, proxy e
 * foil em cada categoria, como `deck_cards`) e os números do momento (nota, bracket, curva…).
 * O "o que mudou" é calculado comparando duas versões.
 */
export interface DeckVersionLine {
  name: string;
  board: string;
  scryfallId: string | null;
  quantity: number;
  proxy: boolean;
  foil: boolean;
}

/** Os números do deck naquela versão (para comparar com a anterior). */
export interface DeckVersionMetrics {
  score: number | null;
  bracket: number | null;
  totalCards: number;
  lands: number;
  averageCmc: number;
  manaCurve: Record<string, number>;
  roles: Record<string, number>;
}

/** Por que a versão existe. */
/** `start`: como o deck estava quando o histórico começou (decks de antes do histórico). */
export type DeckVersionKind = 'start' | 'create' | 'edit' | 'import' | 'sync' | 'restore';

export interface DeckVersionChange {
  kind: 'added' | 'removed' | 'quantity' | 'print' | 'foil' | 'proxy';
  name: string;
  board: string;
  /** Cópias antes e depois (`foil`/`proxy`: só as foil ou só as proxies). */
  from: number;
  to: number;
}

/** Edições seguidas dentro deste intervalo viram uma versão só. */
export const VERSION_MERGE_MINUTES = 15;

interface Totals {
  quantity: number;
  foils: number;
  proxies: number;
  prints: string;
}

function totals(lines: readonly DeckVersionLine[]) {
  const map = new Map<string, Totals & { name: string; board: string }>();
  for (const l of lines) {
    const key = `${l.board}\u0000${l.name.toLowerCase()}`;
    const t = map.get(key) ?? {
      name: l.name,
      board: l.board,
      quantity: 0,
      foils: 0,
      proxies: 0,
      prints: '',
    };
    t.quantity += l.quantity;
    if (l.foil) t.foils += l.quantity;
    if (l.proxy) t.proxies += l.quantity;
    map.set(key, t);
  }
  // Edições de cada carta (ordenadas), para notar troca de edição com a mesma quantidade.
  for (const [key, t] of map) {
    t.prints = [
      ...new Set(
        lines
          .filter((l) => `${l.board}\u0000${l.name.toLowerCase()}` === key)
          .map((l) => l.scryfallId ?? ''),
      ),
    ]
      .sort()
      .join(',');
  }
  return map;
}

const boardIndex = (board: string) => {
  const i = (DECK_BOARDS as readonly string[]).indexOf(board);
  return i < 0 ? DECK_BOARDS.length : i;
};

/** O que mudou de uma versão para a outra (`null`: primeira versão, tudo entrou). */
export function deckVersionChanges(
  before: readonly DeckVersionLine[] | null,
  after: readonly DeckVersionLine[],
): DeckVersionChange[] {
  const a = totals(before ?? []);
  const b = totals(after);
  const changes: DeckVersionChange[] = [];
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(key);
    const y = b.get(key);
    const ref = (y ?? x)!;
    const base = { name: ref.name, board: ref.board };
    if (!x) changes.push({ kind: 'added', ...base, from: 0, to: y!.quantity });
    else if (!y) changes.push({ kind: 'removed', ...base, from: x.quantity, to: 0 });
    else if (x.quantity !== y.quantity)
      changes.push({ kind: 'quantity', ...base, from: x.quantity, to: y.quantity });
    else if (x.prints !== y.prints)
      changes.push({ kind: 'print', ...base, from: x.quantity, to: y.quantity });
    else if (x.foils !== y.foils)
      changes.push({ kind: 'foil', ...base, from: x.foils, to: y.foils });
    else if (x.proxies !== y.proxies)
      changes.push({ kind: 'proxy', ...base, from: x.proxies, to: y.proxies });
  }
  return changes.sort(
    (p, q) => boardIndex(p.board) - boardIndex(q.board) || p.name.localeCompare(q.name, 'en'),
  );
}

/** Mesma lista (em qualquer ordem)? */
export function sameDeckLines(a: readonly DeckVersionLine[], b: readonly DeckVersionLine[]) {
  const key = (l: DeckVersionLine) =>
    JSON.stringify([l.board, l.name.toLowerCase(), l.scryfallId, l.quantity, l.proxy, l.foil]);
  const sorted = (x: readonly DeckVersionLine[]) => x.map(key).sort().join('\n');
  return sorted(a) === sorted(b);
}

/**
 * Juntar esta mudança à última versão? Só edições à mão, até 15 minutos depois da última edição.
 * Criar, importar, sincronizar e voltar a uma versão sempre abrem uma versão nova.
 */
export function shouldMergeVersion(
  last: { kind: string; updatedAt: Date } | null,
  kind: DeckVersionKind,
  now: Date,
) {
  return (
    !!last &&
    kind === 'edit' &&
    last.kind === 'edit' &&
    now.getTime() - last.updatedAt.getTime() <= VERSION_MERGE_MINUTES * 60_000
  );
}
