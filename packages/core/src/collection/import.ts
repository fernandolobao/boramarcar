import { parseDeckText } from '../decks/importers/text';

/** Uma linha a importar para a coleção (carta, edição opcional, cópias e acabamento). */
export interface CollectionImportEntry {
  name: string;
  quantity: number;
  foil: boolean;
  setCode?: string;
  collectorNumber?: string;
  scryfallId?: string;
}

/** Linhas diferentes no máximo por importação (cada uma pode ir ao Scryfall). */
export const MAX_COLLECTION_IMPORT_LINES = 1000;

/** Nomes de coluna reconhecidos (comparados em minúsculas, sem acento, espaço nem "_"). */
const COLUMNS = {
  quantity: ['quantity', 'count', 'qty', 'amount', 'quantidade', 'qtd', 'copies', 'copias'],
  name: ['name', 'cardname', 'card', 'nome', 'carta'],
  setCode: ['setcode', 'set', 'edition', 'editioncode', 'edicao', 'colecao', 'expansion'],
  collectorNumber: ['collectornumber', 'cardnumber', 'number', 'numero', 'no', 'cn'],
  foil: ['foil', 'finish', 'printing', 'isfoil', 'acabamento'],
  scryfallId: ['scryfallid', 'scryfalluuid', 'id'],
} as const;
type Column = keyof typeof COLUMNS;

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s_\-.#]/g, '');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SET_RE = /^[a-z0-9]{2,6}$/i;
const FOIL_VALUES = new Set(['foil', 'true', 'yes', 'sim', '1', 'y', 's', 'etched', 'x']);

/** Divide uma linha de CSV respeitando aspas ("Borrowing 100,000 Arrows"). */
function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

/** O separador da planilha (vírgula, ponto e vírgula ou tab), pelo cabeçalho. */
function detectSeparator(header: string): string | null {
  const counts = [',', ';', '\t'].map((sep) => [sep, splitCsvLine(header, sep).length] as const);
  const [sep, n] = counts.sort((a, b) => b[1] - a[1])[0]!;
  return n > 1 ? sep : null;
}

/** Posição de cada coluna conhecida no cabeçalho; sem coluna de nome, não é uma planilha. */
function mapColumns(cells: string[]): Partial<Record<Column, number>> | null {
  const found: Partial<Record<Column, number>> = {};
  cells.forEach((cell, i) => {
    const key = normalize(cell);
    for (const [column, aliases] of Object.entries(COLUMNS) as [Column, readonly string[]][]) {
      if (found[column] === undefined && aliases.includes(key)) found[column] = i;
    }
  });
  return found.name === undefined ? null : found;
}

function parseCsv(lines: string[]): CollectionImportEntry[] | null {
  const sep = detectSeparator(lines[0]!);
  if (!sep) return null;
  const columns = mapColumns(splitCsvLine(lines[0]!, sep));
  if (!columns) return null;
  const entries: CollectionImportEntry[] = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line, sep);
    const cell = (c: Column) => (columns[c] === undefined ? '' : (cells[columns[c]!] ?? ''));
    const name = cell('name');
    if (!name) continue;
    const rawQty = cell('quantity');
    const quantity = rawQty ? Number(rawQty) : 1;
    if (!Number.isInteger(quantity) || quantity <= 0) continue;
    const entry: CollectionImportEntry = {
      name,
      quantity,
      foil: FOIL_VALUES.has(normalize(cell('foil'))),
    };
    const set = cell('setCode');
    if (SET_RE.test(set)) entry.setCode = set.toLowerCase();
    const number = cell('collectorNumber');
    if (entry.setCode && number) entry.collectorNumber = number;
    const id = cell('scryfallId');
    if (UUID_RE.test(id)) entry.scryfallId = id.toLowerCase();
    entries.push(entry);
  }
  return entries;
}

/** Soma linhas repetidas (mesma carta, edição e acabamento). */
function merge(entries: CollectionImportEntry[]): CollectionImportEntry[] {
  const byKey = new Map<string, CollectionImportEntry>();
  for (const e of entries) {
    const key = [
      e.name.toLowerCase(),
      e.scryfallId ?? '',
      e.setCode ?? '',
      e.collectorNumber ?? '',
      e.foil,
    ].join('|');
    const prev = byKey.get(key);
    if (prev) prev.quantity += e.quantity;
    else byKey.set(key, { ...e });
  }
  return [...byKey.values()];
}

/**
 * Lê uma lista para a coleção: planilha (CSV com cabeçalho; as colunas são reconhecidas pelo nome,
 * em português ou inglês) ou lista em texto, como na importação de deck ("2 Sol Ring (CMM) 400
 * *F*"). Proxies ficam de fora (a coleção é só do que a pessoa tem). Linhas repetidas somam.
 */
export function parseCollectionList(text: string): CollectionImportEntry[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const csv = parseCsv(lines);
  if (csv) return merge(csv);
  return merge(
    parseDeckText(text)
      .filter((e) => !e.isProxy && e.board !== 'tokens')
      .map((e) => ({
        name: e.name,
        quantity: e.quantity,
        foil: Boolean(e.isFoil),
        ...(e.setCode ? { setCode: e.setCode } : {}),
        ...(e.collectorNumber ? { collectorNumber: e.collectorNumber } : {}),
      })),
  );
}
