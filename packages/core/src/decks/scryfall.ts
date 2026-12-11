import { z } from 'zod';
import { DomainError } from '../errors';
import type { CardData, DeckEntry, FetchLike } from './types';
import { EXTERNAL_TIMEOUT_MS, withRetry, withTimeout } from '../external';

/** Pedido ao Scryfall: tempo máximo por tentativa e nova tentativa quando ele diz "ocupado". */
const scryfallFetch = (fetchFn: FetchLike): FetchLike =>
  withRetry(withTimeout(fetchFn, EXTERNAL_TIMEOUT_MS.scryfall, 'Scryfall'));

export const SCRYFALL_API = 'https://api.scryfall.com';
/** Limite de identificadores por requisição em /cards/collection. */
export const SCRYFALL_COLLECTION_LIMIT = 75;

const faceSchema = z.object({
  name: z.string().optional(),
  mana_cost: z.string().optional(),
  type_line: z.string().optional(),
  oracle_text: z.string().optional(),
  image_uris: z.object({ normal: z.string() }).partial().optional(),
  power: z.string().optional(),
  toughness: z.string().optional(),
});

const scryfallCardSchema = z.object({
  id: z.string(),
  oracle_id: z.string().optional(),
  name: z.string(),
  mana_cost: z.string().optional(),
  cmc: z.number().default(0),
  type_line: z.string().default(''),
  oracle_text: z.string().optional(),
  colors: z.array(z.string()).optional(),
  color_identity: z.array(z.string()).default([]),
  image_uris: z.object({ normal: z.string() }).partial().optional(),
  card_faces: z.array(faceSchema).optional(),
  prices: z
    .object({
      usd: z.string().nullable().optional(),
      usd_foil: z.string().nullable().optional(),
    })
    .optional(),
  artist: z.string().optional(),
  released_at: z.string().optional(),
  rarity: z.string().optional(),
  produced_mana: z.array(z.string()).optional(),
  game_changer: z.boolean().optional(),
  edhrec_rank: z.number().nullable().optional(),
  set: z.string().optional(),
  set_name: z.string().optional(),
  collector_number: z.string().optional(),
  legalities: z.record(z.string(), z.string()).optional(),
  /** Bracket Arcana: poder/resistência ("*" e "1+*" existem: texto) e palavras-chave. */
  power: z.string().optional(),
  toughness: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  /** Língua da impressão (`en`, `pt`…). */
  lang: z.string().optional(),
});

const collectionSchema = z.object({
  data: z.array(scryfallCardSchema),
  not_found: z.array(z.record(z.string(), z.unknown())).default([]),
});

export type ScryfallCard = z.input<typeof scryfallCardSchema>;

function twoSided(card: z.infer<typeof scryfallCardSchema>) {
  const back = card.card_faces?.[1];
  const backImage = !card.image_uris?.normal ? back?.image_uris?.normal : undefined;
  return backImage
    ? { backImageUri: backImage, backName: back?.name ?? null }
    : { backImageUri: null, backName: null };
}

export function mapScryfallCard(raw: unknown): CardData {
  const card = scryfallCardSchema.parse(raw);
  const front = card.card_faces?.[0];
  const oracleText =
    card.oracle_text ??
    card.card_faces
      ?.map((f) => f.oracle_text)
      .filter(Boolean)
      .join('\n//\n') ??
    null;
  return {
    scryfallId: card.id,
    oracleId: card.oracle_id ?? null,
    name: card.name,
    manaCost: card.mana_cost ?? front?.mana_cost ?? null,
    cmc: card.cmc,
    typeLine: card.type_line || front?.type_line || '',
    oracleText: oracleText || null,
    colors: card.colors ?? [],
    colorIdentity: card.color_identity,
    imageUri: card.image_uris?.normal ?? front?.image_uris?.normal ?? null,
    priceUsd: card.prices?.usd ?? null,
    producedMana: card.produced_mana ?? [],
    gameChanger: card.game_changer ?? false,
    edhrecRank: card.edhrec_rank ?? null,
    setCode: card.set ?? null,
    setName: card.set_name ?? null,
    collectorNumber: card.collector_number ?? null,
    // Duas faces de verdade (cada uma com imagem própria): transformar, MDFC, meld etc.
    // Cartas divididas/aventura têm `card_faces`, mas uma imagem só (`image_uris` no topo).
    ...twoSided(card),
    legalities: card.legalities ?? null,
    artist: card.artist ?? null,
    releasedAt: card.released_at ?? null,
    rarity: card.rarity ?? null,
    priceUsdFoil: card.prices?.usd_foil ?? null,
    power: card.power ?? front?.power ?? null,
    toughness: card.toughness ?? front?.toughness ?? null,
    keywords: card.keywords ?? [],
    lang: card.lang ?? 'en',
    faces:
      card.card_faces && card.card_faces.length > 1
        ? card.card_faces.map((f) => ({
            name: f.name ?? '',
            manaCost: f.mana_cost || null,
            typeLine: f.type_line ?? '',
            oracleText: f.oracle_text ?? null,
            power: f.power ?? null,
            toughness: f.toughness ?? null,
          }))
        : [],
  };
}

export interface ScryfallClientOptions {
  fetch: FetchLike;
  userAgent?: string;
  /** Pausa entre requisições (a Scryfall pede 50–100 ms). */
  delayMs?: number;
}

export interface CollectionResult {
  cards: CardData[];
  notFound: string[];
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Busca os dados das cartas na Scryfall usando `/cards/collection` em lotes de 75.
 * Usa o id Scryfall quando disponível; caso contrário, o nome.
 */
/** Primeira face de um nome "Frente // Verso" (ou o nome todo, se tiver uma face só). */
const frontName = (name: string) => name.split(' // ')[0]!.trim();

export async function fetchScryfallCollection(
  entries: readonly Pick<DeckEntry, 'name' | 'scryfallId' | 'setCode' | 'collectorNumber'>[],
  { fetch: fetchFn, userAgent = 'ArcanaKin/0.1', delayMs = 100 }: ScryfallClientOptions,
): Promise<CollectionResult> {
  type Identifier = { id?: string; name?: string; set?: string; collector_number?: string };
  const unique = new Map<string, { identifier: Identifier; name: string }>();
  for (const entry of entries) {
    const [key, identifier]: [string, Identifier] = entry.scryfallId
      ? [`id:${entry.scryfallId}`, { id: entry.scryfallId }]
      : entry.setCode && entry.collectorNumber
        ? [
            `print:${entry.setCode.toLowerCase()}:${entry.collectorNumber}`,
            { set: entry.setCode.toLowerCase(), collector_number: entry.collectorNumber },
          ]
        : // Pelo nome, só a primeira face: a coleção do Scryfall não acha "Frente // Verso"
          // (dividida, aventura, transformar), mas acha pela frente.
          [`name:${entry.name.toLowerCase()}`, { name: frontName(entry.name) }];
    if (!unique.has(key)) unique.set(key, { identifier, name: entry.name });
  }
  const cards: CardData[] = [];
  const notFound: string[] = [];
  const retryByName: { name: string }[] = [];

  const run = async (identifiers: Identifier[], names: string[], allowRetry: boolean) => {
    for (let i = 0; i < identifiers.length; i += SCRYFALL_COLLECTION_LIMIT) {
      if ((i > 0 || !allowRetry) && delayMs > 0) await sleep(delayMs);
      const batch = identifiers.slice(i, i + SCRYFALL_COLLECTION_LIMIT);
      const response = await scryfallFetch(fetchFn)(`${SCRYFALL_API}/cards/collection`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': userAgent,
        },
        body: JSON.stringify({ identifiers: batch }),
      });
      if (!response.ok) {
        throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
      }
      const parsed = collectionSchema.parse(await response.json());
      cards.push(...parsed.data.map(mapScryfallCard));
      for (const missing of parsed.not_found) {
        const set = typeof missing.set === 'string' ? missing.set : null;
        const number =
          typeof missing.collector_number === 'string' ? missing.collector_number : null;
        // Edição/número desconhecidos: tenta de novo pelo nome (uma impressão qualquer).
        const index =
          set && number
            ? identifiers.findIndex((x) => x.set === set && x.collector_number === number)
            : -1;
        if (allowRetry && index >= 0) retryByName.push({ name: names[index]! });
        else {
          // Devolve o nome como veio na lista (com as duas faces), não o que foi pedido.
          const asked = typeof missing.name === 'string' ? missing.name : null;
          const original = asked
            ? names[identifiers.findIndex((x) => x.name === asked)]
            : undefined;
          notFound.push(String(original ?? missing.name ?? missing.id ?? 'desconhecida'));
        }
      }
    }
  };
  const all = [...unique.values()];
  await run(
    all.map((u) => u.identifier),
    all.map((u) => u.name),
    true,
  );
  if (retryByName.length) {
    await run(
      retryByName.map((r) => ({ name: frontName(r.name) })),
      retryByName.map((r) => r.name),
      false,
    );
  }
  return { cards, notFound };
}

/**
 * A carta associada é a impressão pedida? (Sem id nem edição na entrada, qualquer uma serve.)
 * Usado para decidir o que buscar no Scryfall mesmo havendo a carta no cache.
 */
export function isRequestedPrint(
  entry: Pick<DeckEntry, 'scryfallId' | 'setCode' | 'collectorNumber'>,
  card: CardData | null,
): boolean {
  if (!card) return false;
  if (entry.scryfallId) return card.scryfallId === entry.scryfallId;
  if (entry.setCode && entry.collectorNumber) {
    return (
      card.setCode?.toLowerCase() === entry.setCode.toLowerCase() &&
      card.collectorNumber === entry.collectorNumber
    );
  }
  return true;
}

const printKey = (set: string, number: string) => `${set.toLowerCase()}:${number}`;

/** Associa cada entrada do deck aos dados da carta (por id, edição + número e, por fim, nome). */
export function attachCardData<
  T extends Pick<DeckEntry, 'name' | 'scryfallId'> &
    Partial<Pick<DeckEntry, 'setCode' | 'collectorNumber'>>,
>(entries: readonly T[], cards: readonly CardData[]): (T & { card: CardData | null })[] {
  const byId = new Map(cards.map((c) => [c.scryfallId, c]));
  const byPrint = new Map(
    cards.flatMap((c) =>
      c.setCode && c.collectorNumber ? [[printKey(c.setCode, c.collectorNumber), c] as const] : [],
    ),
  );
  const byName = new Map<string, CardData>();
  for (const card of cards) {
    byName.set(card.name.toLowerCase(), card);
    // Cartas dupla face: "Frente // Verso" também casa com "Frente".
    const front = card.name.split(' // ')[0];
    if (front) byName.set(front.toLowerCase(), card);
  }
  return entries.map((entry) => ({
    ...entry,
    card:
      (entry.scryfallId ? byId.get(entry.scryfallId) : undefined) ??
      (entry.setCode && entry.collectorNumber
        ? byPrint.get(printKey(entry.setCode, entry.collectorNumber))
        : undefined) ??
      byName.get(entry.name.toLowerCase()) ??
      null,
  }));
}

const autocompleteSchema = z.object({ data: z.array(z.string()) });

/** Sugestões de nomes de carta (`/cards/autocomplete`, até 20). Menos de 2 letras: nada. */
export async function fetchScryfallAutocomplete(
  query: string,
  {
    fetch: fetchFn,
    userAgent = 'ArcanaKin/0.1',
  }: Pick<ScryfallClientOptions, 'fetch' | 'userAgent'>,
): Promise<string[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const response = await scryfallFetch(fetchFn)(
    `${SCRYFALL_API}/cards/autocomplete?q=${encodeURIComponent(q)}`,
    {
      headers: { Accept: 'application/json', 'User-Agent': userAgent },
    },
  );
  if (!response.ok) {
    throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
  }
  return autocompleteSchema.parse(await response.json()).data;
}

/**
 * Cartas cujo nome impresso em português contém as palavras digitadas (busca do Scryfall com
 * `lang:pt`), mais jogadas primeiro: devolve o nome em inglês (o que o app guarda) e o impresso.
 * O autocomplete do Scryfall só conhece nomes em inglês; isto cobre "anel solar" → Sol Ring.
 * Só acha cartas que o Scryfall tem impressas em português.
 */
export async function fetchScryfallPrintedNames(
  query: string,
  {
    fetch: fetchFn,
    userAgent = 'ArcanaKin/0.1',
    lang = 'pt',
    limit = 10,
  }: Pick<ScryfallClientOptions, 'fetch' | 'userAgent'> & { lang?: string; limit?: number },
): Promise<{ name: string; printedName: string }[]> {
  // Só palavras: nada da sintaxe de busca do Scryfall (aspas, parênteses, operadores).
  const words = query
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !w.startsWith('-'));
  if (words.join('').length < 3) return [];
  const q = `lang:${lang} ${words.join(' ')}`;
  const response = await scryfallFetch(fetchFn)(
    `${SCRYFALL_API}/cards/search?q=${encodeURIComponent(q)}&include_multilingual=true&unique=cards&order=edhrec`,
    { headers: { Accept: 'application/json', 'User-Agent': userAgent } },
  );
  if (response.status === 404) return [];
  if (!response.ok) {
    throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
  }
  const body = z
    .object({
      data: z.array(
        z
          .object({
            name: z.string(),
            printed_name: z.string().optional(),
            card_faces: z
              .array(z.object({ printed_name: z.string().optional() }).loose())
              .optional(),
          })
          .loose(),
      ),
    })
    .parse(await response.json());
  const seen = new Set<string>();
  const out: { name: string; printedName: string }[] = [];
  for (const card of body.data) {
    // Cartas de duas faces (transformar, adventure, MDFC…) só têm o nome impresso em cada face.
    const faces = (card.card_faces ?? []).map((f) => f.printed_name);
    const printedName =
      card.printed_name ??
      (faces.length > 0 && faces.every(Boolean) ? faces.join(' // ') : undefined);
    if (!printedName || seen.has(card.name)) continue;
    seen.add(card.name);
    out.push({ name: card.name, printedName });
    if (out.length >= limit) break;
  }
  return out;
}

/** Filtro de identidade de cor do Scryfall: `id<=wu`; comandante incolor, `id:c`. */
export function identityQuery(identity: readonly string[]): string {
  const colors = identity
    .map((c) => c.toLowerCase())
    .filter((c) => 'wubrg'.includes(c))
    .join('');
  return colors ? `id<=${colors}` : 'id:c';
}

/**
 * Nomes de carta dentro da identidade de cor do comandante (11.5), para o "Adicionar carta" com
 * o filtro ligado: o autocomplete do Scryfall não filtra, então usa a busca (`/cards/search`),
 * mais jogadas primeiro. Só palavras do que foi digitado, nada da sintaxe de busca.
 */
export async function fetchScryfallNamesInIdentity(
  query: string,
  identity: readonly string[],
  {
    fetch: fetchFn,
    userAgent = 'ArcanaKin/0.1',
    limit = 10,
  }: Pick<ScryfallClientOptions, 'fetch' | 'userAgent'> & { limit?: number },
): Promise<string[]> {
  const words = query
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !w.startsWith('-'));
  if (words.join('').length < 2) return [];
  const q = `${words.join(' ')} ${identityQuery(identity)}`;
  const response = await scryfallFetch(fetchFn)(
    `${SCRYFALL_API}/cards/search?q=${encodeURIComponent(q)}&unique=cards&order=edhrec`,
    {
      headers: { Accept: 'application/json', 'User-Agent': userAgent },
    },
  );
  if (response.status === 404) return [];
  if (!response.ok) {
    throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
  }
  const body = z
    .object({ data: z.array(z.object({ name: z.string() }).loose()) })
    .parse(await response.json());
  return body.data.slice(0, limit).map((c) => c.name);
}

const searchSchema = z.object({
  data: z.array(z.unknown()),
  has_more: z.boolean().optional(),
  next_page: z.string().optional(),
});

/** Páginas lidas no máximo ao listar impressões (175 por página: até 2.100 impressões). */
export const MAX_PRINT_PAGES = 12;

/** Primeira página de uma busca do Scryfall (`/cards/search`); sem resultados = lista vazia. */
export async function fetchScryfallSearch(
  q: string,
  {
    fetch: fetchFn,
    userAgent = 'ArcanaKin/0.1',
    order = 'edhrec',
  }: Pick<ScryfallClientOptions, 'fetch' | 'userAgent'> & { order?: string },
): Promise<CardData[]> {
  const response = await scryfallFetch(fetchFn)(
    `${SCRYFALL_API}/cards/search?q=${encodeURIComponent(q)}&order=${order}&unique=cards`,
    {
      headers: { Accept: 'application/json', 'User-Agent': userAgent },
    },
  );
  if (response.status === 404) return [];
  if (!response.ok) {
    throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
  }
  return searchSchema.parse(await response.json()).data.map(mapScryfallCard);
}

/** Uma impressão da carta, para escolher a edição no editor. */
export interface CardPrint {
  scryfallId: string;
  name: string;
  setCode: string;
  setName: string;
  collectorNumber: string;
  imageUri: string | null;
  priceUsd: string | null;
  /** Preço da versão foil (US$), quando o Scryfall tem. */
  priceUsdFoil?: string | null;
  /** Ilustrador: cartas antigas não trazem código nem número, então é por ele que se acha. */
  artist: string | null;
  /** Língua da impressão: as em português aparecem junto das em inglês. */
  lang?: string;
}

/**
 * Remove impressões repetidas (mesmo `scryfallId`), mantendo a primeira. A fronteira entre páginas
 * do Scryfall pode se mover entre um pedido e outro, e a mesma carta vem no fim de uma página e no
 * começo da seguinte.
 */
export function dedupePrints<T extends { scryfallId: string }>(prints: readonly T[]): T[] {
  const seen = new Set<string>();
  return prints.filter((p) => !seen.has(p.scryfallId) && Boolean(seen.add(p.scryfallId)));
}

/**
 * Todas as impressões em papel de uma carta (mais novas primeiro). O Scryfall devolve 175 por
 * página; terrenos básicos têm mais de mil impressões, então segue as próximas páginas (até
 * `MAX_PRINT_PAGES`, com uma pausa entre elas, como o Scryfall pede).
 */
export async function fetchScryfallPrints(
  name: string,
  {
    fetch: fetchFn,
    userAgent = 'ArcanaKin/0.1',
    delayMs = 100,
  }: Pick<ScryfallClientOptions, 'fetch' | 'userAgent' | 'delayMs'>,
): Promise<CardPrint[]> {
  // Inglês e português: quem tem a carta impressa em português escolhe essa edição (e a imagem).
  const q = `!"${name.replace(/"/g, '')}" game:paper (lang:en or lang:pt)`;
  let url: string | undefined =
    `${SCRYFALL_API}/cards/search?q=${encodeURIComponent(q)}&unique=prints&order=released&dir=desc&include_multilingual=true`;
  const prints: CardPrint[] = [];
  for (let page = 0; url && page < MAX_PRINT_PAGES; page++) {
    if (page > 0 && delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
    const response = await scryfallFetch(fetchFn)(url, {
      headers: { Accept: 'application/json', 'User-Agent': userAgent },
    });
    if (response.status === 404) break;
    if (!response.ok) {
      // Já temos páginas: melhor mostrar o que veio do que nada.
      if (prints.length) break;
      throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
    }
    const body = searchSchema.parse(await response.json());
    for (const c of body.data.map(mapScryfallCard)) {
      prints.push({
        scryfallId: c.scryfallId,
        name: c.name,
        setCode: c.setCode ?? '',
        setName: c.setName ?? '',
        collectorNumber: c.collectorNumber ?? '',
        imageUri: c.imageUri ?? null,
        priceUsd: c.priceUsd ?? null,
        priceUsdFoil: c.priceUsdFoil ?? null,
        artist: c.artist ?? null,
        lang: c.lang ?? 'en',
      });
    }
    url = body.has_more ? body.next_page : undefined;
  }
  return dedupePrints(prints);
}

/** Quantos `oracle_id` por busca de impressões numa língua (a busca tem limite de tamanho). */
const LANG_PRINTS_CHUNK = 15;

/**
 * Uma impressão em outra língua (ex.: português) de cada carta, pelo `oracle_id`: buscas em lote
 * (`lang:pt (oracleid:… or …)`, uma impressão por carta). Cartas sem impressão nessa língua não
 * vêm. Devolve por `oracle_id`.
 */
export async function fetchScryfallPrintsInLang(
  oracleIds: readonly string[],
  lang: string,
  {
    fetch: fetchFn,
    userAgent = 'ArcanaKin/0.1',
    delayMs = 100,
  }: Pick<ScryfallClientOptions, 'fetch' | 'userAgent' | 'delayMs'>,
): Promise<Map<string, CardData>> {
  const found = new Map<string, CardData>();
  const ids = [...new Set(oracleIds)];
  for (let i = 0; i < ids.length; i += LANG_PRINTS_CHUNK) {
    if (i > 0 && delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
    const chunk = ids.slice(i, i + LANG_PRINTS_CHUNK);
    const q = `lang:${lang} game:paper (${chunk.map((id) => `oracleid:${id}`).join(' or ')})`;
    const response = await scryfallFetch(fetchFn)(
      `${SCRYFALL_API}/cards/search?q=${encodeURIComponent(q)}&unique=cards&include_multilingual=true`,
      { headers: { Accept: 'application/json', 'User-Agent': userAgent } },
    );
    if (response.status === 404) continue;
    if (!response.ok)
      throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
    for (const card of searchSchema.parse(await response.json()).data.map(mapScryfallCard)) {
      if (card.oracleId && card.lang === lang && !found.has(card.oracleId))
        found.set(card.oracleId, card);
    }
  }
  return found;
}

/** Uma carta pelo id do Scryfall; `null` se não existir. */
export async function fetchScryfallCard(
  id: string,
  {
    fetch: fetchFn,
    userAgent = 'ArcanaKin/0.1',
  }: Pick<ScryfallClientOptions, 'fetch' | 'userAgent'>,
): Promise<CardData | null> {
  const response = await scryfallFetch(fetchFn)(`${SCRYFALL_API}/cards/${encodeURIComponent(id)}`, {
    headers: { Accept: 'application/json', 'User-Agent': userAgent },
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
  }
  return mapScryfallCard(await response.json());
}

const rulingsSchema = z.object({
  data: z.array(z.object({ source: z.string(), published_at: z.string(), comment: z.string() })),
});

/** Uma decisão oficial de regras (em inglês, como a Wizards publica). */
export interface CardRuling {
  /** "wotc" (Wizards of the Coast) ou "scryfall". */
  source: string;
  date: string;
  text: string;
}

/**
 * Decisões de regras da carta (`/cards/:id/rulings`): as da Wizards e as notas do Scryfall, da mais
 * antiga à mais recente. Lista vazia quando a carta não tem nenhuma.
 */
export async function fetchScryfallRulings(
  id: string,
  {
    fetch: fetchFn,
    userAgent = 'ArcanaKin/0.1',
  }: Pick<ScryfallClientOptions, 'fetch' | 'userAgent'>,
): Promise<CardRuling[]> {
  const response = await scryfallFetch(fetchFn)(
    `${SCRYFALL_API}/cards/${encodeURIComponent(id)}/rulings`,
    { headers: { Accept: 'application/json', 'User-Agent': userAgent } },
  );
  if (response.status === 404) return [];
  if (!response.ok) {
    throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
  }
  return rulingsSchema
    .parse(await response.json())
    .data.map((r) => ({ source: r.source, date: r.published_at, text: r.comment }));
}

/**
 * Carta pelo nome aproximado (`/cards/named?fuzzy=`), para a leitura pela câmera: tolera letras
 * trocadas. `null` quando o Scryfall não acha (ou acha várias e não decide).
 */
export async function fetchScryfallFuzzy(
  name: string,
  {
    fetch: fetchFn,
    userAgent = 'ArcanaKin/0.1',
  }: Pick<ScryfallClientOptions, 'fetch' | 'userAgent'>,
): Promise<CardData | null> {
  const response = await scryfallFetch(fetchFn)(
    `${SCRYFALL_API}/cards/named?fuzzy=${encodeURIComponent(name)}`,
    {
      headers: { Accept: 'application/json', 'User-Agent': userAgent },
    },
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
  }
  return mapScryfallCard(await response.json());
}

/**
 * Impressão exata pela edição e número de colecionador, na língua impressa quando houver
 * (`/cards/{set}/{número}/{língua}`, com a de inglês de reserva). Traz também o nome impresso
 * (ex.: "Infantaria dos Mil Luas") para conferir com o que foi lido.
 */
export async function fetchScryfallBySetNumber(
  input: { set: string; number: string; lang?: string },
  {
    fetch: fetchFn,
    userAgent = 'ArcanaKin/0.1',
  }: Pick<ScryfallClientOptions, 'fetch' | 'userAgent'>,
): Promise<{ card: CardData; printedName: string | null } | null> {
  const base = `${SCRYFALL_API}/cards/${encodeURIComponent(input.set.toLowerCase())}/${encodeURIComponent(input.number)}`;
  const urls = input.lang && input.lang !== 'en' ? [`${base}/${input.lang}`, base] : [base];
  for (const url of urls) {
    const response = await scryfallFetch(fetchFn)(url, {
      headers: { Accept: 'application/json', 'User-Agent': userAgent },
    });
    if (response.status === 404) continue;
    if (!response.ok) {
      throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
    }
    const raw = (await response.json()) as { printed_name?: string };
    return { card: mapScryfallCard(raw), printedName: raw.printed_name ?? null };
  }
  return null;
}
