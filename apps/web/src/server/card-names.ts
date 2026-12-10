import 'server-only';
import {
  attachCardData,
  cardNameKey,
  fetchPrintedNamesPage,
  fetchScryfallCollection,
  fetchScryfallPrintedNames,
  fetchScryfallPrintsInLang,
  isRequestedPrint,
  printedNameVariants,
  type CardData,
  type DeckEntry,
  type FetchLike,
} from '@boramarcar/core';
import {
  findCachedCards,
  getCardNamesCursor,
  lookupCardNames,
  saveCardNames,
  saveCardTranslations,
  setCardNamesCursor,
  type Database,
} from '@boramarcar/db';

/** Nomes ainda não achados que procuramos pelo nome impresso no Scryfall, por lista (custo). */
const LEARN_LIMIT = 25;

type Entry = Pick<DeckEntry, 'name' | 'scryfallId' | 'setCode' | 'collectorNumber'>;

/**
 * Resolve as cartas de uma lista, inclusive com nomes em português (LigaMagic, câmera):
 * 1. cache local pelo nome em inglês;
 * 2. dicionário de nomes impressos (`card_names`), sem chamar ninguém;
 * 3. coleção do Scryfall pelo nome (em inglês, já traduzido);
 * 4. o que ainda faltar: busca do nome impresso no Scryfall (até `LEARN_LIMIT`), gravando no
 *    dicionário o que achar — a próxima lista com essa carta já resolve no passo 2.
 * Devolve as entradas com o nome em inglês (o que o app guarda), os dados novos e o que não achou
 * (pelo nome como veio).
 */
export async function resolveListNames<E extends Entry>(
  db: Database,
  entries: readonly E[],
  fetchFn: FetchLike = fetch,
): Promise<{ entries: E[]; cards: CardData[]; notFound: string[] }> {
  const resolved = await resolveEnglishNames(db, entries, fetchFn);
  const printed = await withPortuguesePrints(db, resolved, fetchFn);
  return { ...printed, notFound: resolved.notFound };
}

/** Os passos 1 a 4 de `resolveListNames`; `portuguese` = posições das linhas que vieram em português. */
async function resolveEnglishNames<E extends Entry>(
  db: Database,
  entries: readonly E[],
  fetchFn: FetchLike,
): Promise<{ entries: E[]; cards: CardData[]; notFound: string[]; portuguese: Set<number> }> {
  const portuguese = new Set<number>();
  const missingOf = async (list: readonly E[]) => {
    const cached = await findCachedCards(db, list);
    return attachCardData(list, cached).filter((entry) => !isRequestedPrint(entry, entry.card));
  };
  let list = [...entries];
  let missing = await missingOf(list);
  // 2. Dicionário: só para quem não tem id (o id já diz a carta).
  const unknown = missing.filter((e) => !e.scryfallId).map((e) => e.name);
  if (unknown.length) {
    const translated = await lookupCardNames(db, unknown);
    if (translated.size) {
      list = list.map((e, i) => {
        if (e.scryfallId || !translated.has(e.name)) return e;
        portuguese.add(i);
        return { ...e, name: translated.get(e.name)! };
      });
      missing = await missingOf(list);
    }
  }
  // 3. Coleção do Scryfall.
  const { cards, notFound } = missing.length
    ? await fetchScryfallCollection(missing, { fetch: fetchFn })
    : { cards: [] as CardData[], notFound: [] as string[] };
  if (!notFound.length) return { entries: list, cards, notFound, portuguese };

  // 4. Aprender: o nome impresso no Scryfall (busca em português), conferido pela chave.
  const learned = new Map<string, string>();
  for (const name of notFound.slice(0, LEARN_LIMIT)) {
    const key = cardNameKey(name);
    const found = await fetchScryfallPrintedNames(name, { fetch: fetchFn, limit: 5 }).catch(
      () => [],
    );
    const match = found.find((f) =>
      printedNameVariants(f.printedName).some((p) => cardNameKey(p) === key),
    );
    if (match) learned.set(name, match.name);
  }
  if (!learned.size) return { entries: list, cards, notFound, portuguese };
  await saveCardNames(
    db,
    [...learned].map(([printed, name]) => ({ printed, name })),
  ).catch((error: unknown) => console.warn('[card-names] não gravou o dicionário', error));
  list = list.map((e, i) => {
    if (!learned.has(e.name)) return e;
    portuguese.add(i);
    return { ...e, name: learned.get(e.name)! };
  });
  const retry = (await missingOf(list)).filter((e) => [...learned.values()].includes(e.name));
  const more = retry.length
    ? await fetchScryfallCollection(retry, { fetch: fetchFn })
    : { cards: [] as CardData[], notFound: [] as string[] };
  return {
    entries: list,
    cards: [...cards, ...more.cards],
    notFound: notFound.filter((n) => !learned.has(n)).concat(more.notFound),
    portuguese,
  };
}

/**
 * Carta que veio com o nome em português fica na edição em português (a imagem em português),
 * quando o Scryfall tem: uma busca em lote pelas cartas da lista (`fetchScryfallPrintsInLang`).
 * Só para quem não escolheu a edição (sem id). Se o Scryfall falhar, ficam as de inglês. O preço
 * da edição em português, que o Scryfall não costuma ter, vem da em inglês (`upsertCards`).
 */
async function withPortuguesePrints<E extends Entry>(
  db: Database,
  { entries, cards, portuguese }: { entries: E[]; cards: CardData[]; portuguese: Set<number> },
  fetchFn: FetchLike,
): Promise<{ entries: E[]; cards: CardData[] }> {
  const targets = entries.filter((e, i) => !e.scryfallId && portuguese.has(i));
  if (!targets.length) return { entries, cards };
  const cached = await findCachedCards(db, targets);
  const withCard = attachCardData(targets, [...cards, ...cached]);
  const oracleOf = new Map(
    withCard.flatMap((e) => (e.card?.oracleId ? [[e.name, e.card.oracleId] as const] : [])),
  );
  if (!oracleOf.size) return { entries, cards };
  const prints = await fetchScryfallPrintsInLang([...oracleOf.values()], 'pt', {
    fetch: fetchFn,
  }).catch((error: unknown) => {
    console.warn('[card-names] edições em português indisponíveis', error);
    return new Map<string, CardData>();
  });
  if (!prints.size) return { entries, cards };
  return {
    entries: entries.map((e, i) => {
      const print =
        !e.scryfallId && portuguese.has(i) ? prints.get(oracleOf.get(e.name) ?? '') : undefined;
      return print
        ? {
            ...e,
            scryfallId: print.scryfallId,
            setCode: print.setCode ?? undefined,
            collectorNumber: print.collectorNumber ?? undefined,
          }
        : e;
    }),
    // A em inglês vai junto: o preço da em português vem dela.
    cards: [...cards, ...prints.values()],
  };
}

/** Uma volta inteira do dicionário vale por 30 dias; depois recomeça (coleções novas). */
const REFRESH_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Preenche o dicionário de nomes em português a partir das impressões do Scryfall, em lotes
 * (`maxPages` páginas de 175 por execução, com pausa entre elas): cerca de 220 páginas no total,
 * então a primeira volta leva alguns dias do cron. Guarda onde parou.
 */
export async function syncCardNames(
  db: Database,
  { fetchFn = fetch, maxPages = 30, delayMs = 120, budgetMs = 25_000, now = new Date() } = {},
): Promise<{ pages: number; names: number; completed: boolean; skipped?: boolean }> {
  const cursor = await getCardNamesCursor(db);
  if (cursor.completedAt && now.getTime() - Date.parse(cursor.completedAt) < REFRESH_MS)
    return { pages: 0, names: 0, completed: true, skipped: true };
  let page = cursor.completedAt ? 1 : cursor.page;
  let names = 0;
  let pages = 0;
  const started = Date.now();
  // Dentro do tempo do cron (60 s, com o resto do trabalho): para ao passar do orçamento.
  for (; pages < maxPages && Date.now() - started < budgetMs; pages++) {
    const result = await fetchPrintedNamesPage(page, { fetch: fetchFn });
    names += await saveCardNames(db, result.names);
    // Mesma página, de graça: o texto impresso de cada carta (janela da carta em português).
    await saveCardTranslations(db, result.translations);
    if (!result.hasMore) {
      await setCardNamesCursor(db, { page: 1, completedAt: now.toISOString() });
      return { pages: pages + 1, names, completed: true };
    }
    page++;
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
  }
  await setCardNamesCursor(db, { page, completedAt: null });
  return { pages, names, completed: false };
}
