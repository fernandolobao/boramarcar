import {
  analyzeDeck,
  compareCollectionPrints,
  boardOf,
  comparableCards,
  compareWithDecks,
  type AnalyzableCard,
  deckFormatProfile,
  deckListHash,
  estimateBracket,
  parseBracketSignals,
  spellbookDeck,
  type BracketSignals,
  artCropUrl,
  DECK_VISIBILITIES,
  type DeckVisibility,
  isGameFormat,
  isTokenTypeLine,
  attachCardData,
  DomainError,
  mergeDeckLines,
  planDeckSync,
  splitLine,
  validateLine,
  type CardData,
  type DeckBoard,
  type DeckEntry,
  type ImportedDeck,
} from '@boramarcar/core';
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Database } from '../client';
import { logAdminAccess } from './admin-access';
import { syncCollectionFromDecks, takeFromCollection } from './collection';
import { ensureDeckBaseline, recordDeckVersion } from './deck-versions';
import { cards, collectionCards, deckCards, decks, groupMembers, user } from '../schema';

/**
 * Impressões em outra língua (ex.: português) costumam vir do Scryfall sem preço: usam o da
 * edição em inglês da mesma carta (do próprio lote ou do cache), para o valor do deck e da coleção
 * não sumir quando a pessoa tem a carta em português.
 */
async function withEnglishPrices(db: Database, list: CardData[]): Promise<CardData[]> {
  const needs = (c: CardData) =>
    Boolean(c.lang && c.lang !== 'en' && c.oracleId && (!c.priceUsd || !c.priceUsdFoil));
  if (!list.some(needs)) return list;
  const prices = new Map<string, { usd: string | null; foil: string | null }>();
  for (const c of list) {
    if ((c.lang ?? 'en') === 'en' && c.oracleId && (c.priceUsd || c.priceUsdFoil)) {
      prices.set(c.oracleId, { usd: c.priceUsd ?? null, foil: c.priceUsdFoil ?? null });
    }
  }
  const missing = [
    ...new Set(
      list
        .filter(needs)
        .map((c) => c.oracleId!)
        .filter((id) => !prices.has(id)),
    ),
  ];
  if (missing.length) {
    const rows = await db
      .select({ oracleId: cards.oracleId, usd: cards.priceUsd, foil: cards.priceUsdFoil })
      .from(cards)
      .where(
        and(
          inArray(cards.oracleId, missing),
          or(isNull(cards.lang), eq(cards.lang, 'en')),
          isNotNull(cards.priceUsd),
        ),
      );
    for (const r of rows) if (r.oracleId && !prices.has(r.oracleId)) prices.set(r.oracleId, r);
  }
  return list.map((c) => {
    const english = needs(c) ? prices.get(c.oracleId!) : undefined;
    if (!english) return c;
    return {
      ...c,
      priceUsd: c.priceUsd || english.usd,
      priceUsdFoil: c.priceUsdFoil || english.foil,
    };
  });
}

/** Insere ou atualiza o cache de cartas do Scryfall. */
export async function upsertCards(db: Database, data: readonly CardData[]) {
  if (!data.length) return;
  const unique = await withEnglishPrices(db, [
    ...new Map(data.map((c) => [c.scryfallId, c])).values(),
  ]);
  await db
    .insert(cards)
    .values(
      unique.map((c) => ({
        scryfallId: c.scryfallId,
        oracleId: c.oracleId ?? null,
        name: c.name,
        manaCost: c.manaCost ?? null,
        cmc: c.cmc,
        typeLine: c.typeLine,
        oracleText: c.oracleText ?? null,
        colors: c.colors,
        colorIdentity: c.colorIdentity,
        imageUri: c.imageUri ?? null,
        priceUsd: c.priceUsd ?? null,
        producedMana: c.producedMana ?? null,
        gameChanger: c.gameChanger ?? false,
        edhrecRank: c.edhrecRank ?? null,
        setCode: c.setCode ?? null,
        setName: c.setName ?? null,
        collectorNumber: c.collectorNumber ?? null,
        backImageUri: c.backImageUri ?? null,
        backName: c.backName ?? null,
        legalities: c.legalities ?? null,
        artist: c.artist ?? null,
        releasedAt: c.releasedAt ?? null,
        rarity: c.rarity ?? null,
        priceUsdFoil: c.priceUsdFoil ?? null,
        lang: c.lang ?? null,
        power: c.power ?? null,
        toughness: c.toughness ?? null,
        keywords: c.keywords ?? null,
        faces: c.faces ?? null,
      })),
    )
    .onConflictDoUpdate({
      target: cards.scryfallId,
      set: {
        oracleId: sql`excluded.oracle_id`,
        name: sql`excluded.name`,
        manaCost: sql`excluded.mana_cost`,
        cmc: sql`excluded.cmc`,
        typeLine: sql`excluded.type_line`,
        oracleText: sql`excluded.oracle_text`,
        colors: sql`excluded.colors`,
        colorIdentity: sql`excluded.color_identity`,
        imageUri: sql`excluded.image_uri`,
        priceUsd: sql`excluded.price_usd`,
        // Dados novos não apagam os já conhecidos (ex.: carta vinda de um cache antigo).
        producedMana: sql`coalesce(excluded.produced_mana, ${cards.producedMana})`,
        gameChanger: sql`excluded.game_changer`,
        edhrecRank: sql`coalesce(excluded.edhrec_rank, ${cards.edhrecRank})`,
        setCode: sql`coalesce(excluded.set_code, ${cards.setCode})`,
        setName: sql`coalesce(excluded.set_name, ${cards.setName})`,
        collectorNumber: sql`coalesce(excluded.collector_number, ${cards.collectorNumber})`,
        backImageUri: sql`excluded.back_image_uri`,
        backName: sql`excluded.back_name`,
        legalities: sql`coalesce(excluded.legalities, ${cards.legalities})`,
        artist: sql`coalesce(excluded.artist, ${cards.artist})`,
        releasedAt: sql`coalesce(excluded.released_at, ${cards.releasedAt})`,
        rarity: sql`coalesce(excluded.rarity, ${cards.rarity})`,
        // Preço muda: o novo vale mesmo nulo (a versão foil pode ter saído do mercado).
        priceUsdFoil: sql`excluded.price_usd_foil`,
        lang: sql`coalesce(excluded.lang, ${cards.lang})`,
        power: sql`coalesce(excluded.power, ${cards.power})`,
        toughness: sql`coalesce(excluded.toughness, ${cards.toughness})`,
        keywords: sql`coalesce(excluded.keywords, ${cards.keywords})`,
        faces: sql`coalesce(excluded.faces, ${cards.faces})`,
        updatedAt: new Date(),
      },
    });
}

/** Busca no cache local as cartas de uma lista (por id Scryfall ou nome). */
export async function findCachedCards(
  db: Database,
  entries: readonly {
    name: string;
    scryfallId?: string;
    setCode?: string;
    collectorNumber?: string;
  }[],
): Promise<CardData[]> {
  const ids = [...new Set(entries.flatMap((e) => (e.scryfallId ? [e.scryfallId] : [])))];
  const names = [...new Set(entries.map((e) => e.name.toLowerCase()))];
  const prints = entries.flatMap((e) =>
    !e.scryfallId && e.setCode && e.collectorNumber
      ? [
          and(
            eq(cards.setCode, e.setCode.toLowerCase()),
            eq(cards.collectorNumber, e.collectorNumber),
          ),
        ]
      : [],
  );
  if (!ids.length && !names.length) return [];
  const rows = await db
    .select()
    .from(cards)
    .where(
      or(
        ids.length ? inArray(cards.scryfallId, ids) : undefined,
        names.length ? inArray(sql`lower(${cards.name})`, names) : undefined,
        ...prints,
      ),
    );
  return rows.map(toCardData);
}

export function toCardData(card: typeof cards.$inferSelect): CardData {
  return {
    scryfallId: card.scryfallId,
    oracleId: card.oracleId,
    name: card.name,
    manaCost: card.manaCost,
    cmc: card.cmc,
    typeLine: card.typeLine,
    oracleText: card.oracleText,
    colors: card.colors,
    colorIdentity: card.colorIdentity,
    imageUri: card.imageUri,
    priceUsd: card.priceUsd,
    producedMana: card.producedMana,
    gameChanger: card.gameChanger,
    edhrecRank: card.edhrecRank,
    roles: card.roles,
    setCode: card.setCode,
    setName: card.setName,
    collectorNumber: card.collectorNumber,
    backImageUri: card.backImageUri,
    backName: card.backName,
    legalities: card.legalities,
    artist: card.artist,
    releasedAt: card.releasedAt,
    rarity: card.rarity,
    priceUsdFoil: card.priceUsdFoil,
    lang: card.lang ?? 'en',
    power: card.power,
    toughness: card.toughness,
    keywords: card.keywords,
    arcanaTags: card.arcanaTags,
    faces: card.faces,
  };
}

/** Data a partir da qual o cache guarda o verso das cartas de duas faces (migration 0009). */
const TWO_FACED_BACKFILL = new Date('2026-11-07T00:00:00Z');

/** Funções do Tagger valem por 30 dias. */
export const ROLES_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Cartas de um deck que precisam de dados novos (mana produzida ou funções do Tagger). */
export async function deckCardsForEnrichment(db: Database, deckId: string) {
  const rows = await db
    .selectDistinct({
      scryfallId: cards.scryfallId,
      name: cards.name,
      producedMana: cards.producedMana,
      setCode: cards.setCode,
      backImageUri: cards.backImageUri,
      legalities: cards.legalities,
      cardUpdatedAt: cards.updatedAt,
      rolesCheckedAt: cards.rolesCheckedAt,
      typeLine: cards.typeLine,
      keywords: cards.keywords,
      faces: cards.faces,
    })
    .from(deckCards)
    .innerJoin(cards, eq(cards.scryfallId, deckCards.scryfallId))
    .where(eq(deckCards.deckId, deckId));
  const cutoff = Date.now() - ROLES_TTL_MS;
  return {
    // Cache antigo: sem mana produzida ou sem a edição — relê a carta no Scryfall.
    missingMana: rows
      .filter(
        (r) =>
          r.producedMana === null ||
          r.setCode === null ||
          r.legalities === null ||
          // Cache anterior ao Bracket Arcana (sem palavras-chave nem poder): relê uma vez.
          r.keywords === null ||
          // Cache anterior às faces (custo e texto de cada uma: aventuras): relê uma vez.
          (r.name.includes(' // ') && r.faces === null) ||
          // Cache anterior ao verso das cartas de duas faces: relê uma vez.
          (r.name.includes(' // ') &&
            r.backImageUri === null &&
            r.cardUpdatedAt < TWO_FACED_BACKFILL),
      )
      .map((r) => r.scryfallId),
    staleRoles: rows
      .filter((r) => !r.rolesCheckedAt || r.rolesCheckedAt.getTime() < cutoff)
      .map((r) => ({ scryfallId: r.scryfallId, name: r.name })),
  };
}

/** Grava as funções do Tagger (lista vazia = consultada e sem funções). */
export async function saveCardRoles(
  db: Database,
  items: readonly { scryfallId: string; roles: readonly string[] }[],
) {
  const now = new Date();
  for (const item of items) {
    await db
      .update(cards)
      .set({ roles: [...item.roles], rolesCheckedAt: now })
      .where(eq(cards.scryfallId, item.scryfallId));
  }
}

/** Guarda as tags do Bracket Arcana de cada carta (consultadas no Tagger). */
export async function saveArcanaTags(
  db: Database,
  items: readonly { scryfallId: string; tags: readonly string[] }[],
) {
  const now = new Date();
  for (const item of items) {
    await db
      .update(cards)
      .set({ arcanaTags: [...item.tags], arcanaTagsCheckedAt: now })
      .where(eq(cards.scryfallId, item.scryfallId));
  }
}

/** Cartas do deck sem as tags do Bracket Arcana (ou com mais de 30 dias). */
export async function deckCardsMissingArcanaTags(db: Database, deckId: string) {
  const rows = await db
    .selectDistinct({
      scryfallId: cards.scryfallId,
      name: cards.name,
      checkedAt: cards.arcanaTagsCheckedAt,
    })
    .from(deckCards)
    .innerJoin(cards, eq(cards.scryfallId, deckCards.scryfallId))
    .where(eq(deckCards.deckId, deckId));
  const cutoff = Date.now() - ROLES_TTL_MS;
  return rows
    .filter((r) => !r.checkedAt || r.checkedAt.getTime() < cutoff)
    .map((r) => ({ scryfallId: r.scryfallId, name: r.name }));
}

/** Guarda os sinais do Commander Spellbook para a lista atual do deck. */
export async function saveBracketSignals(
  db: Database,
  input: { deckId: string; hash: string; signals: BracketSignals },
) {
  await db
    .update(decks)
    // Mantém `updated_at`: é um cache, não uma edição do dono.
    .set({
      bracketSignals: input.signals,
      bracketHash: input.hash,
      updatedAt: sql`${decks.updatedAt}`,
    })
    .where(eq(decks.id, input.deckId));
}

/** Salva um deck importado junto com o cache das cartas encontradas no Scryfall. */
async function saveImportedDeckUntracked(
  db: Database,
  input: {
    ownerId: string;
    deck: ImportedDeck;
    cards: readonly CardData[];
    format?: string;
    /** Rascunho (11.2): as cartas não entram na coleção até publicar. */
    draft?: boolean;
  },
) {
  const format = input.format ?? 'commander';
  if (!isGameFormat(format)) throw new DomainError('invalid_input', 'Formato inválido');
  // Nome vindo de fora (lista colada, Archidekt, Moxfield): espaços juntados e até 120 caracteres.
  const name = input.deck.name.replace(/\s+/g, ' ').trim().slice(0, 120).trim();
  if (!name) throw new DomainError('invalid_input', 'Informe o nome do deck');
  if (!input.deck.entries.length) throw new DomainError('invalid_input', 'O deck está vazio');

  await upsertCards(db, input.cards);
  const known = [...input.cards, ...(await findCachedCards(db, input.deck.entries))];
  const linked = attachCardData(input.deck.entries, known);
  const result = await db.transaction(async (tx) => {
    const [deck] = await tx
      .insert(decks)
      .values({
        ownerId: input.ownerId,
        name,
        format,
        source: input.deck.source,
        sourceId: input.deck.sourceId ?? null,
        sourceUrl: input.deck.sourceUrl ?? null,
        status: input.draft ? 'draft' : 'published',
        // Rascunho é sempre privado; a visibilidade é escolhida ao publicar.
        ...(input.draft ? { visibility: 'private' } : {}),
      })
      .returning();
    // Entradas diferentes podem cair na mesma impressão (ex.: edição não encontrada → padrão).
    const rows = new Map<string, typeof deckCards.$inferInsert>();
    for (const entry of linked) {
      const row = {
        deckId: deck!.id,
        cardName: entry.card?.name ?? entry.name,
        scryfallId: entry.card?.scryfallId ?? null,
        quantity: entry.quantity,
        // Token e emblema vão para "tokens", de qualquer origem (Archidekt põe em "talvez").
        board: boardOf(entry.board, entry.card?.typeLine),
        isProxy: entry.isProxy ?? false,
        isFoil: entry.isFoil ?? false,
      };
      const key = `${row.board}|${row.cardName.toLowerCase()}|${row.scryfallId}|${row.isProxy}|${row.isFoil}`;
      const existing = rows.get(key);
      if (existing) existing.quantity = (existing.quantity ?? 0) + row.quantity;
      else rows.set(key, row);
    }
    await tx.insert(deckCards).values([...rows.values()]);
    return deck!;
  });
  // A coleção acompanha os decks (só acrescenta; ver collection.ts).
  await syncCollectionFromDecks(db, input.ownerId);
  return result;
}

/**
 * Deck do zero (11.1): nome, formato e, se quiser, o comandante; as outras cartas entram pelo
 * editor. `draft` (padrão no site): rascunho, fora da coleção até publicar (11.2).
 */
async function createDeckUntracked(
  db: Database,
  input: {
    ownerId: string;
    name: string;
    format: string;
    commander?: CardData | null;
    draft: boolean;
  },
) {
  const name = input.name.replace(/\s+/g, ' ').trim().slice(0, 120).trim();
  if (!name) throw new DomainError('invalid_input', 'Informe o nome do deck');
  if (!isGameFormat(input.format)) throw new DomainError('invalid_input', 'Formato inválido');
  if (input.commander) await upsertCards(db, [input.commander]);
  const deck = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(decks)
      .values({
        ownerId: input.ownerId,
        name,
        format: input.format,
        source: 'manual',
        status: input.draft ? 'draft' : 'published',
        // Rascunho é sempre privado; a visibilidade é escolhida ao publicar.
        ...(input.draft ? { visibility: 'private' } : {}),
      })
      .returning();
    if (input.commander) {
      await tx.insert(deckCards).values({
        deckId: row!.id,
        cardName: input.commander.name,
        scryfallId: input.commander.scryfallId,
        board: 'commander',
        quantity: 1,
      });
    }
    return row!;
  });
  if (!input.draft) await syncCollectionFromDecks(db, input.ownerId);
  return deck;
}

/** Publica o rascunho (11.2): o deck vira de verdade e as cartas entram na coleção. */
/** Uma edição da coleção com cópias livres (sem uso em outro deck publicado). */
export interface CollectionOption {
  scryfallId: string | null;
  foil: boolean;
  free: number;
  setCode: string | null;
  setName: string | null;
  collectorNumber: string | null;
  imageUri: string | null;
}

/**
 * Rascunho (11.2): cartas do deck que você já tem livres na coleção, em qualquer edição. Livre =
 * cópias na coleção daquela edição e acabamento menos as usadas em **outros decks publicados**.
 * Só cartas reais do deck (sem proxies, "talvez" e tokens).
 */
export async function draftCollectionMatches(
  db: Database,
  input: { deckId: string; userId: string },
) {
  await requireOwnedDeck(db, input.deckId, input.userId);
  const lines = await db
    .select({ name: deckCards.cardName })
    .from(deckCards)
    .where(
      and(
        eq(deckCards.deckId, input.deckId),
        eq(deckCards.isProxy, false),
        notInArray(deckCards.board, ['maybeboard', 'tokens']),
      ),
    );
  const wanted = [...new Set(lines.map((l) => l.name.toLowerCase()))];
  if (!wanted.length) return [];
  const [owned, used] = await Promise.all([
    db
      .select({
        name: collectionCards.cardName,
        scryfallId: collectionCards.scryfallId,
        foil: collectionCards.isFoil,
        quantity: collectionCards.quantity,
        setCode: cards.setCode,
        setName: cards.setName,
        collectorNumber: cards.collectorNumber,
        imageUri: cards.imageUri,
      })
      .from(collectionCards)
      .leftJoin(cards, eq(cards.scryfallId, collectionCards.scryfallId))
      .where(
        and(
          eq(collectionCards.userId, input.userId),
          inArray(sql`lower(${collectionCards.cardName})`, wanted),
        ),
      ),
    db
      .select({
        name: sql<string>`lower(${deckCards.cardName})`,
        scryfallId: deckCards.scryfallId,
        foil: deckCards.isFoil,
        quantity: sql<number>`sum(${deckCards.quantity})`.mapWith(Number),
      })
      .from(deckCards)
      .innerJoin(decks, eq(decks.id, deckCards.deckId))
      .where(
        and(
          eq(decks.ownerId, input.userId),
          eq(decks.status, 'published'),
          ne(decks.id, input.deckId),
          eq(deckCards.isProxy, false),
          notInArray(deckCards.board, ['maybeboard', 'tokens']),
          inArray(sql`lower(${deckCards.cardName})`, wanted),
        ),
      )
      .groupBy(sql`lower(${deckCards.cardName})`, deckCards.scryfallId, deckCards.isFoil),
  ]);
  const usedOf = (name: string, scryfallId: string | null, foil: boolean) =>
    used
      .filter(
        (u) => u.name === name.toLowerCase() && u.scryfallId === scryfallId && u.foil === foil,
      )
      .reduce((sum, u) => sum + u.quantity, 0);
  const byName = new Map<string, { name: string; free: number; options: CollectionOption[] }>();
  for (const row of owned) {
    const free = row.quantity - usedOf(row.name, row.scryfallId, row.foil);
    if (free <= 0) continue;
    const key = row.name.toLowerCase();
    const entry = byName.get(key) ?? { name: row.name, free: 0, options: [] };
    entry.free += free;
    entry.options.push({
      scryfallId: row.scryfallId,
      foil: row.foil,
      free,
      setCode: row.setCode ?? null,
      setName: row.setName ?? null,
      collectorNumber: row.collectorNumber ?? null,
      imageUri: row.imageUri ?? null,
    });
    byName.set(key, entry);
  }
  return (
    [...byName.values()]
      // Edições em ordem alfabética (código e número), para achar a sua na lista.
      .map((e) => ({ ...e, options: e.options.sort(compareCollectionPrints) }))
      .sort((a, b) => a.name.localeCompare(b.name))
  );
}
export type DraftCollectionMatch = Awaited<ReturnType<typeof draftCollectionMatches>>[number];

/** Escolha ao publicar, por carta: usar uma cópia livre da coleção (`use`) ou entrar como nova. */
export interface PublishChoice {
  name: string;
  board: DeckBoard;
  /** Edição da linha no deck. */
  fromScryfallId: string | null;
  /** Edição e acabamento da coleção a usar; `null` = adicionar como nova. */
  use: { scryfallId: string | null; foil: boolean } | null;
}

/**
 * Publica o rascunho (11.2): o deck vira de verdade e as cartas entram na coleção. Para cada carta
 * em que você escolheu "usar a da coleção", as cópias reais passam para a edição e o acabamento que
 * você já tem (até o que está livre) — ainda em rascunho, sem mexer na coleção — e a sincronização
 * depois não soma nada para elas.
 */
export async function publishDeck(
  db: Database,
  input: {
    deckId: string;
    userId: string;
    choices?: readonly PublishChoice[];
    /** Quem vê o deck publicado; sem escolha, o grupo (o padrão dos decks). */
    visibility?: DeckVisibility;
  },
) {
  const deck = await requireOwnedDeck(db, input.deckId, input.userId);
  const visibility: DeckVisibility =
    deck.status === 'draft' ? (input.visibility ?? 'group') : (deck.visibility as DeckVisibility);
  const uses = (input.choices ?? []).filter((c) => c.use);
  if (deck.status === 'draft' && uses.length) {
    const matches = await draftCollectionMatches(db, input);
    // 1º confere todas as escolhas (nada muda se uma delas não vale); depois aplica.
    const plan: { choice: PublishChoice; option: CollectionOption; copies: number }[] = [];
    for (const choice of uses) {
      const option = matches
        .find((m) => m.name.toLowerCase() === choice.name.toLowerCase())
        ?.options.find(
          (o) => o.scryfallId === choice.use!.scryfallId && o.foil === choice.use!.foil,
        );
      const from = await lineState(db, { ...input, ...choice, scryfallId: choice.fromScryfallId });
      const copies = option ? Math.min(from.real, option.free) : 0;
      if (!option || copies <= 0) {
        throw new DomainError(
          'invalid_input',
          `Não há ${choice.name} livre nessa edição da coleção`,
        );
      }
      // A mesma cópia livre não serve duas linhas (o rascunho não conta como uso).
      option.free -= copies;
      plan.push({ choice, option, copies });
    }
    for (const step of plan)
      await useCollectionCopies(db, input, step.choice, step.option, step.copies);
  }
  if (deck.status !== 'published') {
    await db
      .update(decks)
      .set({ status: 'published', visibility, updatedAt: new Date() })
      .where(eq(decks.id, deck.id));
  }
  await syncCollectionFromDecks(db, input.userId);
  return { ...deck, status: 'published', visibility };
}

/** Linha do deck numa edição: cópias reais, proxies e quantas reais são foil. */
async function lineState(
  db: Database,
  input: { deckId: string; board: DeckBoard; name: string; scryfallId: string | null },
) {
  const rows = await db
    .select({ quantity: deckCards.quantity, isProxy: deckCards.isProxy, isFoil: deckCards.isFoil })
    .from(deckCards)
    .where(
      and(
        eq(deckCards.deckId, input.deckId),
        eq(deckCards.board, input.board),
        sql`lower(${deckCards.cardName}) = ${input.name.toLowerCase()}`,
        input.scryfallId === null
          ? isNull(deckCards.scryfallId)
          : eq(deckCards.scryfallId, input.scryfallId),
      ),
    );
  const sum = (f: (r: (typeof rows)[number]) => boolean) =>
    rows.filter(f).reduce((n, r) => n + r.quantity, 0);
  return {
    real: sum((r) => !r.isProxy),
    proxies: sum((r) => r.isProxy),
    foils: sum((r) => !r.isProxy && r.isFoil),
  };
}

async function useCollectionCopies(
  db: Database,
  input: { deckId: string; userId: string },
  choice: PublishChoice,
  option: CollectionOption,
  copies: number,
) {
  if (!option.scryfallId) return;
  const [target] = await db
    .select()
    .from(cards)
    .where(eq(cards.scryfallId, option.scryfallId))
    .limit(1);
  if (!target) return;
  if (option.scryfallId !== choice.fromScryfallId) {
    await moveLinePrint(db, {
      deckId: input.deckId,
      userId: input.userId,
      board: choice.board,
      name: choice.name,
      fromScryfallId: choice.fromScryfallId,
      card: toCardData(target),
      quantity: copies,
    });
  }
  // Acabamento igual ao da cópia da coleção (senão a sincronização somaria a outra versão).
  const at = await lineState(db, { ...input, ...choice, scryfallId: option.scryfallId });
  const foils = option.foil
    ? Math.min(at.real, at.foils + copies)
    : Math.min(at.foils, at.real - copies);
  if (foils !== at.foils) {
    await setDeckLine(db, {
      deckId: input.deckId,
      userId: input.userId,
      board: choice.board,
      name: choice.name,
      quantity: at.real + at.proxies,
      proxies: at.proxies,
      card: toCardData(target),
      scryfallId: option.scryfallId,
      foils: Math.max(0, foils),
    });
  }
}

export async function listDecks(db: Database, ownerId: string) {
  return db
    .select({
      id: decks.id,
      name: decks.name,
      format: decks.format,
      visibility: decks.visibility,
      status: decks.status,
      source: decks.source,
      sourceUrl: decks.sourceUrl,
      updatedAt: decks.updatedAt,
      // Só as cartas do deck: "talvez" e tokens ficam de fora do total.
      cardCount:
        sql<number>`coalesce(sum(case when ${deckCards.board} in ('maybeboard', 'tokens') then 0 else ${deckCards.quantity} end), 0)`.mapWith(
          Number,
        ),
      proxyCount:
        sql<number>`coalesce(sum(case when ${deckCards.isProxy} then ${deckCards.quantity} else 0 end), 0)`.mapWith(
          Number,
        ),
      lines: count(deckCards.id),
    })
    .from(decks)
    .leftJoin(deckCards, eq(deckCards.deckId, decks.id))
    .where(eq(decks.ownerId, ownerId))
    .groupBy(decks.id)
    .orderBy(desc(decks.updatedAt));
}

/** Nomes dos comandantes de cada deck (o modo mesa separa o dano de parceiros). */
export async function deckCommanderNames(db: Database, deckIds: readonly string[]) {
  const ids = [...new Set(deckIds)];
  const names = new Map<string, string[]>();
  if (!ids.length) return names;
  const rows = await db
    .select({ deckId: deckCards.deckId, name: deckCards.cardName })
    .from(deckCards)
    .where(and(inArray(deckCards.deckId, ids), eq(deckCards.board, 'commander')))
    .orderBy(asc(deckCards.cardName));
  for (const r of rows) {
    const list = names.get(r.deckId) ?? [];
    if (!list.includes(r.name)) list.push(r.name);
    names.set(r.deckId, list);
  }
  return names;
}

/**
 * Decks (resumo) de vários jogadores — usado ao registrar partidas. Rascunho (11.2) só entra em
 * partida de Draft (`acceptsDraftDecks`): vem marcado (`draft`) e só para o dono (é privado).
 */
export async function listDecksForUsers(
  db: Database,
  userIds: readonly string[],
  viewerId: string,
) {
  if (!userIds.length) return [];
  const rows = await db
    .select({
      id: decks.id,
      name: decks.name,
      ownerId: decks.ownerId,
      format: decks.format,
      status: decks.status,
    })
    .from(decks)
    .where(
      and(
        inArray(decks.ownerId, [...userIds]),
        // Deck privado só aparece para o dono (3.12).
        or(ne(decks.visibility, 'private'), eq(decks.ownerId, viewerId)),
        // Rascunho: só o do próprio dono.
        or(eq(decks.status, 'published'), eq(decks.ownerId, viewerId)),
      ),
    )
    .orderBy(asc(decks.name));
  return rows.map(({ status, ...d }) => ({ ...d, draft: status === 'draft' }));
}

/**
 * Decks privados (3.12) que quem vê não pode ver: os de outras pessoas (`viewerId` nulo = página
 * pública, todos os privados).
 */
export async function hiddenDeckIds(
  db: Database,
  deckIds: readonly string[],
  viewerId: string | null,
): Promise<Set<string>> {
  const ids = [...new Set(deckIds)];
  if (!ids.length) return new Set();
  const rows = await db
    .select({ id: decks.id })
    .from(decks)
    .where(
      and(
        inArray(decks.id, ids),
        or(eq(decks.visibility, 'private'), eq(decks.status, 'draft')),
        viewerId ? ne(decks.ownerId, viewerId) : undefined,
      ),
    );
  return new Set(rows.map((r) => r.id));
}

/** Tira das linhas de partida o deck que quem vê não pode ver (fica como "sem deck"). */
export async function withoutHiddenDecks<
  T extends { deckId: string | null; deckName?: string | null },
>(db: Database, rows: T[], viewerId: string | null): Promise<T[]> {
  const hide = await hiddenDeckIds(
    db,
    rows.flatMap((r) => (r.deckId ? [r.deckId] : [])),
    viewerId,
  );
  if (!hide.size) return rows;
  return rows.map((r) =>
    r.deckId && hide.has(r.deckId)
      ? { ...r, deckId: null, ...('deckName' in r ? { deckName: null } : {}) }
      : r,
  );
}

/** Os dois usuários participam de algum grupo em comum? */
export async function sharesGroup(db: Database, a: string, b: string) {
  if (a === b) return true;
  const ga = alias(groupMembers, 'a_membership');
  const gb = alias(groupMembers, 'b_membership');
  const [shared] = await db
    .select({ groupId: ga.groupId })
    .from(ga)
    .innerJoin(gb, eq(ga.groupId, gb.groupId))
    .where(and(eq(ga.userId, a), eq(gb.userId, b)))
    .limit(1);
  return Boolean(shared);
}

/**
 * Visibilidade do deck (3.12): o dono sempre vê; `public` = qualquer pessoa com conta;
 * `group` = quem divide grupo com o dono; `private` = só o dono.
 */
async function canView(
  db: Database,
  deck: { ownerId: string; visibility: string; status?: string },
  viewerId: string,
) {
  if (deck.ownerId === viewerId) return true;
  // Rascunho (11.2) é só do dono, qualquer que seja a visibilidade escolhida.
  if (deck.status === 'draft') return false;
  if (deck.visibility === 'public') return true;
  if (deck.visibility === 'private') return false;
  return sharesGroup(db, deck.ownerId, viewerId);
}

/**
 * Bracket do deck (só formatos com brackets): usa os sinais do Commander Spellbook guardados
 * quando foram gerados por esta mesma lista; senão, só os Game Changers (estimativa local).
 */
function deckBracket(
  deck: { format: string; bracketSignals: unknown; bracketHash: string | null },
  entries: Parameters<typeof spellbookDeck>[0],
  analysis: ReturnType<typeof analyzeDeck>,
) {
  const hash = deckListHash(spellbookDeck(entries));
  const stored = deck.bracketHash === hash ? parseBracketSignals(deck.bracketSignals) : null;
  const bracket = deckFormatProfile(deck.format).brackets
    ? {
        ...estimateBracket(
          stored ?? {
            gameChangers: analysis.gameChangers,
            massLandDenial: [],
            extraTurns: [],
            combos: [],
          },
        ),
        /** `spellbook` = combos e cartas conferidos; `local` = só os Game Changers. */
        source: stored ? ('spellbook' as const) : ('local' as const),
      }
    : null;
  return { bracket, stored };
}

/**
 * Nota (0–100, ou null quando o formato não tem nota) e bracket mínimo de vários decks, para as
 * listas de decks. Mesma conta da página do deck.
 */
export async function getDeckRatings(db: Database, deckIds: readonly string[]) {
  const ratings = new Map<string, { score: number | null; bracket: 2 | 3 | 4 | null }>();
  const ids = [...new Set(deckIds)];
  if (!ids.length) return ratings;
  const [list, rows] = await Promise.all([
    db
      .select({
        id: decks.id,
        format: decks.format,
        bracketSignals: decks.bracketSignals,
        bracketHash: decks.bracketHash,
      })
      .from(decks)
      .where(inArray(decks.id, ids)),
    db
      .select({ entry: deckCards, card: cards })
      .from(deckCards)
      .leftJoin(cards, eq(cards.scryfallId, deckCards.scryfallId))
      .where(inArray(deckCards.deckId, ids)),
  ]);
  for (const deck of list) {
    const entries = rows
      .filter((r) => r.entry.deckId === deck.id)
      .map(({ entry, card }) => ({
        name: entry.cardName,
        quantity: entry.quantity,
        board: boardOf(entry.board, card?.typeLine),
        isProxy: entry.isProxy,
        card: card ? toCardData(card) : null,
      }));
    const analysis = analyzeDeck(entries, deck.format);
    const { bracket } = deckBracket(deck, entries, analysis);
    ratings.set(deck.id, { score: analysis.score, bracket: bracket?.minimum ?? null });
  }
  return ratings;
}

/**
 * Foto do deck para o histórico: as linhas como estão (carta, edição, proxy, foil, categoria) e
 * os números do momento, com a mesma conta da página do deck (nota, bracket, curva, funções).
 */
export async function deckSnapshot(db: Database, deckId: string) {
  const [deck] = await db
    .select({
      id: decks.id,
      format: decks.format,
      bracketSignals: decks.bracketSignals,
      bracketHash: decks.bracketHash,
    })
    .from(decks)
    .where(eq(decks.id, deckId))
    .limit(1);
  if (!deck) throw new DomainError('not_found', 'Deck não encontrado');
  const rows = await db
    .select({ entry: deckCards, card: cards })
    .from(deckCards)
    .leftJoin(cards, eq(cards.scryfallId, deckCards.scryfallId))
    .where(eq(deckCards.deckId, deckId));
  const entries = rows.map(({ entry, card }) => ({
    name: entry.cardName,
    quantity: entry.quantity,
    board: boardOf(entry.board, card?.typeLine),
    isProxy: entry.isProxy,
    card: card ? toCardData(card) : null,
  }));
  const analysis = analyzeDeck(entries, deck.format);
  const { bracket } = deckBracket(deck, entries, analysis);
  return {
    lines: rows.map(({ entry }) => ({
      name: entry.cardName,
      board: entry.board,
      scryfallId: entry.scryfallId,
      quantity: entry.quantity,
      proxy: entry.isProxy,
      foil: entry.isFoil,
    })),
    metrics: {
      score: analysis.score,
      bracket: bracket?.minimum ?? null,
      totalCards: analysis.totalCards,
      lands: analysis.lands,
      averageCmc: Math.round(analysis.averageCmc * 100) / 100,
      manaCurve: { ...analysis.manaCurve },
      roles: { ...analysis.roles },
    },
  };
}

export async function getDeck(
  db: Database,
  input: {
    deckId: string;
    viewerId: string;
    /** Admin da plataforma: vê qualquer deck (o acesso a deck fechado fica registrado). */
    viewerIsAdmin?: boolean;
  },
) {
  const [deck] = await db.select().from(decks).where(eq(decks.id, input.deckId)).limit(1);
  if (!deck) throw new DomainError('not_found', 'Deck não encontrado');
  let viewedAsAdmin = false;
  if (!(await canView(db, deck, input.viewerId))) {
    if (!input.viewerIsAdmin) throw new DomainError('forbidden', 'Você não pode ver este deck');
    viewedAsAdmin = true;
    await logAdminAccess(db, {
      adminId: input.viewerId,
      targetUserId: deck.ownerId,
      resource: 'deck',
      resourceId: deck.id,
    });
  }
  const rows = await db
    .select({ entry: deckCards, card: cards })
    .from(deckCards)
    .leftJoin(cards, eq(cards.scryfallId, deckCards.scryfallId))
    .where(eq(deckCards.deckId, deck.id))
    .orderBy(asc(deckCards.board), asc(deckCards.cardName));

  // Tokens e emblemas guardados em outra categoria (decks importados antes de "tokens" existir)
  // passam de vez para "tokens", para o editor achar a linha onde ela aparece.
  const misplaced = rows.filter(
    ({ entry, card }) => entry.board !== 'tokens' && isTokenTypeLine(card?.typeLine),
  );
  if (misplaced.length) {
    await db
      .update(deckCards)
      .set({ board: 'tokens' })
      .where(
        inArray(
          deckCards.id,
          misplaced.map((m) => m.entry.id),
        ),
      )
      .catch(() => undefined);
  }
  const entries = rows.map(({ entry, card }) => ({
    id: entry.id,
    name: entry.cardName,
    scryfallId: entry.scryfallId,
    quantity: entry.quantity,
    board: boardOf(entry.board, card?.typeLine),
    isProxy: entry.isProxy,
    isFoil: entry.isFoil,
    card: card ? toCardData(card) : null,
  }));

  const [owner] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, deck.ownerId))
    .limit(1);
  const analysis = analyzeDeck(entries, deck.format);
  const profile = deckFormatProfile(deck.format);
  const { bracket, stored } = deckBracket(deck, entries, analysis);
  const roleCutoff = Date.now() - ROLES_TTL_MS;
  const analysisStale =
    rows.some(
      ({ card }) =>
        card &&
        (card.producedMana === null ||
          card.setCode === null ||
          card.legalities === null ||
          (card.name.includes(' // ') &&
            card.backImageUri === null &&
            card.updatedAt < TWO_FACED_BACKFILL) ||
          !card.rolesCheckedAt ||
          card.rolesCheckedAt.getTime() < roleCutoff),
    ) ||
    (profile.brackets && !stored);
  const { bracketSignals: _signals, bracketHash: _hash, ...deckFields } = deck;
  return {
    ...deckFields,
    ownerName: owner?.name ?? '',
    /** Aberto por um admin da plataforma sem ser visível para ele (aviso na página). */
    viewedAsAdmin,
    isOwner: deck.ownerId === input.viewerId,
    entries,
    /** Uma linha por carta/board, com total e quantas cópias são proxy (3.6). */
    lines: mergeDeckLines(entries),
    analysis,
    bracket,
    analysisStale,
  };
}

/**
 * Marca/desmarca uma linha do deck como proxy. Se já existir a mesma carta com o
 * status de destino, as quantidades são unidas.
 */
async function setDeckCardProxyUntracked(
  db: Database,
  input: { deckId: string; deckCardId: string; userId: string; isProxy: boolean },
) {
  const [row] = await db
    .select({ entry: deckCards, ownerId: decks.ownerId })
    .from(deckCards)
    .innerJoin(decks, eq(decks.id, deckCards.deckId))
    .where(and(eq(deckCards.id, input.deckCardId), eq(deckCards.deckId, input.deckId)))
    .limit(1);
  if (!row) throw new DomainError('not_found', 'Carta não encontrada no deck');
  if (row.ownerId !== input.userId)
    throw new DomainError('forbidden', 'Apenas o dono edita o deck');
  if (row.entry.isProxy === input.isProxy) return row.entry;

  const result = await db.transaction(async (tx) => {
    const [twin] = await tx
      .select()
      .from(deckCards)
      .where(
        and(
          eq(deckCards.deckId, input.deckId),
          eq(deckCards.board, row.entry.board),
          eq(deckCards.cardName, row.entry.cardName),
          samePrint(row.entry.scryfallId),
          eq(deckCards.isProxy, input.isProxy),
          eq(deckCards.isFoil, row.entry.isFoil),
        ),
      )
      .limit(1);
    if (twin) {
      const [merged] = await tx
        .update(deckCards)
        .set({ quantity: twin.quantity + row.entry.quantity })
        .where(eq(deckCards.id, twin.id))
        .returning();
      await tx.delete(deckCards).where(eq(deckCards.id, row.entry.id));
      await tx.update(decks).set({ updatedAt: new Date() }).where(eq(decks.id, input.deckId));
      return merged!;
    }
    const [updated] = await tx
      .update(deckCards)
      .set({ isProxy: input.isProxy })
      .where(eq(deckCards.id, row.entry.id))
      .returning();
    await tx.update(decks).set({ updatedAt: new Date() }).where(eq(decks.id, input.deckId));
    return updated!;
  });
  // A coleção acompanha os decks (só acrescenta; ver collection.ts).
  await syncCollectionFromDecks(db, input.userId);
  return result;
}

export async function deleteDeck(db: Database, input: { deckId: string; userId: string }) {
  const [deck] = await db.select().from(decks).where(eq(decks.id, input.deckId)).limit(1);
  if (!deck) throw new DomainError('not_found', 'Deck não encontrado');
  if (deck.ownerId !== input.userId)
    throw new DomainError('forbidden', 'Apenas o dono remove o deck');
  await db.delete(decks).where(eq(decks.id, deck.id));
}

export interface DeckCover {
  /** Comandante(s) — ou a carta de capa quando o deck não tem comandante. */
  cards: { name: string; imageUri: string | null; artUri: string | null }[];
  /** Arte recortada da primeira carta, para miniaturas. */
  artUri: string | null;
  colorIdentity: string[];
}

/**
 * Capa de cada deck: o(s) comandante(s); sem comandante, a primeira lendária com imagem
 * ou, por fim, a primeira carta com imagem.
 */
export async function getDeckCovers(
  db: Database,
  deckIds: readonly string[],
  /**
   * Quem vê (página do encontro, estatísticas, resumo público com `null`): deck privado de outra
   * pessoa fica sem capa. Sem esta opção, só para as telas do próprio dono.
   */
  options?: { viewerId: string | null },
) {
  const covers = new Map<string, DeckCover>();
  let ids = [...new Set(deckIds)];
  if (options) {
    const hide = await hiddenDeckIds(db, ids, options.viewerId);
    ids = ids.filter((id) => !hide.has(id));
  }
  if (!ids.length) return covers;
  const rows = await db
    .select({
      deckId: deckCards.deckId,
      board: deckCards.board,
      name: deckCards.cardName,
      imageUri: cards.imageUri,
      typeLine: cards.typeLine,
      colorIdentity: cards.colorIdentity,
    })
    .from(deckCards)
    .leftJoin(cards, eq(cards.scryfallId, deckCards.scryfallId))
    .where(
      and(
        inArray(deckCards.deckId, ids),
        or(eq(deckCards.board, 'commander'), eq(deckCards.board, 'mainboard')),
      ),
    )
    .orderBy(asc(deckCards.cardName));

  for (const id of ids) {
    const own = rows.filter((r) => r.deckId === id);
    const commanders = own.filter((r) => r.board === 'commander');
    const picked = commanders.length
      ? commanders
      : [
          own.find(
            (r) =>
              r.imageUri && r.typeLine?.includes('Legendary') && r.typeLine.includes('Creature'),
          ) ?? own.find((r) => r.imageUri),
        ].filter((r): r is (typeof own)[number] => Boolean(r));
    // Identidade: a do comandante; sem comandante, a união das cartas do deck.
    const identity = new Set(
      (commanders.length ? commanders : own).flatMap((c) => c.colorIdentity ?? []),
    );
    const list = picked.map((r) => ({
      name: r.name,
      imageUri: r.imageUri,
      artUri: artCropUrl(r.imageUri),
    }));
    covers.set(id, {
      cards: list,
      artUri: list.find((c) => c.artUri)?.artUri ?? null,
      colorIdentity: ['W', 'U', 'B', 'R', 'G'].filter((c) => identity.has(c)),
    });
  }
  return covers;
}

/** Renomeia o deck, muda o tipo de jogo ou a visibilidade (só o dono). */
export async function updateDeck(
  db: Database,
  input: { deckId: string; userId: string; name?: string; format?: string; visibility?: string },
) {
  const [deck] = await db.select().from(decks).where(eq(decks.id, input.deckId)).limit(1);
  if (!deck) throw new DomainError('not_found', 'Deck não encontrado');
  if (deck.ownerId !== input.userId) {
    throw new DomainError('forbidden', 'Só o dono pode alterar o deck');
  }
  const changes: Partial<typeof decks.$inferInsert> = {};
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (name.length < 1 || name.length > 120) {
      throw new DomainError('invalid_input', 'O nome do deck precisa de 1 a 120 caracteres');
    }
    changes.name = name;
  }
  if (input.format !== undefined) {
    if (!isGameFormat(input.format))
      throw new DomainError('invalid_input', 'Tipo de jogo inválido');
    changes.format = input.format;
  }
  if (input.visibility !== undefined && input.visibility !== deck.visibility) {
    if (!(DECK_VISIBILITIES as readonly string[]).includes(input.visibility)) {
      throw new DomainError('invalid_input', 'Visibilidade inválida');
    }
    if (deck.status === 'draft') {
      throw new DomainError(
        'invalid_input',
        'Rascunho é sempre privado: escolha quem vê o deck ao publicar',
      );
    }
    changes.visibility = input.visibility;
  }
  if (!Object.keys(changes).length) return deck;
  const [updated] = await db.update(decks).set(changes).where(eq(decks.id, deck.id)).returning();
  return updated!;
}

/** Filtro "mesma impressão" (id do Scryfall ou linha sem dados). */
const samePrint = (scryfallId: string | null | undefined) =>
  scryfallId ? eq(deckCards.scryfallId, scryfallId) : isNull(deckCards.scryfallId);

export async function requireOwnedDeck(db: Database, deckId: string, userId: string) {
  const [deck] = await db.select().from(decks).where(eq(decks.id, deckId)).limit(1);
  if (!deck) throw new DomainError('not_found', 'Deck não encontrado');
  if (deck.ownerId !== userId) throw new DomainError('forbidden', 'Apenas o dono edita o deck');
  return deck;
}

/**
 * Editor de deck (3.6/3.7): define quantas cópias de uma carta há num board e quantas são
 * proxy. Quantidade 0 remove a carta. `card` vem do Scryfall/cache (pode faltar: fica sem dados).
 */
async function setDeckLineUntracked(
  db: Database,
  input: {
    deckId: string;
    userId: string;
    board: DeckBoard;
    name: string;
    quantity: number;
    proxies: number;
    card?: CardData | null;
    /** Impressão da linha a alterar; sem valor, a linha da carta pela impressão de `card`. */
    scryfallId?: string | null;
    /** Quantas cópias reais são foil. Sem valor: mantém as que já eram (limitadas às reais). */
    foils?: number;
    /** Atalho antigo: todas as cópias reais foil (`true`) ou nenhuma (`false`). */
    foil?: boolean;
  },
) {
  const name = input.card?.name ?? input.name.trim();
  const print =
    input.scryfallId !== undefined ? input.scryfallId : (input.card?.scryfallId ?? null);
  // Sem impressão nem carta (ex.: remover pelo nome): vale para todas as edições da carta.
  const anyPrint = input.scryfallId === undefined && !input.card;
  if (!name) throw new DomainError('invalid_input', 'Informe a carta');
  validateLine(input.quantity, input.proxies);
  const real = input.quantity - input.proxies;
  const owned = await requireOwnedDeck(db, input.deckId, input.userId);
  if (input.card) await upsertCards(db, [input.card]);

  let foils = 0;
  await db.transaction(async (tx) => {
    const sameLine = and(
      eq(deckCards.deckId, input.deckId),
      eq(deckCards.board, input.board),
      sql`lower(${deckCards.cardName}) = ${name.toLowerCase()}`,
      anyPrint ? undefined : samePrint(print),
    );
    const current = await tx
      .select({
        isFoil: deckCards.isFoil,
        isProxy: deckCards.isProxy,
        quantity: deckCards.quantity,
      })
      .from(deckCards)
      .where(sameLine);
    const sum = (rows: typeof current, foil: boolean) =>
      rows.filter((r) => !r.isProxy && r.isFoil === foil).reduce((n, r) => n + r.quantity, 0);
    const foilsBefore = sum(current, true);
    const plainBefore = sum(current, false);
    foils =
      input.foils !== undefined
        ? input.foils
        : input.foil !== undefined
          ? input.foil
            ? real
            : 0
          : Math.min(foilsBefore, real);
    const plainAfter = real - foils;
    // Cópias reais que trocaram de acabamento (foil ↔ comum) mudam de versão na coleção:
    // saem da versão antiga (a nova entra pela sincronia com os decks).
    // Rascunho (11.2): as cartas não estão na coleção, então nada sai dela.
    if (!anyPrint && owned.status === 'published') {
      const toPlain = Math.min(foilsBefore - foils, plainAfter - plainBefore);
      const toFoil = Math.min(plainBefore - plainAfter, foils - foilsBefore);
      for (const [foil, quantity] of [
        [true, toPlain],
        [false, toFoil],
      ] as const) {
        if (quantity > 0) {
          await takeFromCollection(tx, {
            userId: input.userId,
            name,
            scryfallId: print,
            foil,
            quantity,
          });
        }
      }
    }
    const parts = splitLine(input.quantity, input.proxies, foils);
    await tx.delete(deckCards).where(sameLine);
    if (parts.length) {
      await tx.insert(deckCards).values(
        parts.map((p) => ({
          deckId: input.deckId,
          cardName: name,
          scryfallId: print,
          board: input.board,
          quantity: p.quantity,
          isProxy: p.isProxy,
          isFoil: p.isFoil,
        })),
      );
    }
    await tx.update(decks).set({ updatedAt: new Date() }).where(eq(decks.id, input.deckId));
  });
  await syncCollectionFromDecks(db, input.userId);
  return {
    name,
    board: input.board,
    scryfallId: print,
    quantity: input.quantity,
    proxies: input.proxies,
    foils,
    foil: real > 0 && foils === real,
  };
}

/**
 * Move todas as cópias de uma carta de um board para outro (ex.: fora da identidade de cor →
 * "talvez", 11.5), juntando com as linhas iguais (edição, proxy e foil) que já estiverem lá.
 * `to: null` remove a carta do board. Só o dono.
 */
async function moveDeckCardUntracked(
  db: Database,
  input: { deckId: string; userId: string; name: string; from: DeckBoard; to: DeckBoard | null },
) {
  await requireOwnedDeck(db, input.deckId, input.userId);
  const sameCard = (board: DeckBoard) =>
    and(
      eq(deckCards.deckId, input.deckId),
      eq(deckCards.board, board),
      sql`lower(${deckCards.cardName}) = ${input.name.trim().toLowerCase()}`,
    );
  const rows = await db.select().from(deckCards).where(sameCard(input.from));
  if (!rows.length) throw new DomainError('not_found', 'A carta não está nesse board');
  if (input.to === input.from) return { moved: 0 };
  await db.transaction(async (tx) => {
    for (const row of rows) {
      if (input.to === null) {
        await tx.delete(deckCards).where(eq(deckCards.id, row.id));
        continue;
      }
      const [target] = await tx
        .select({ id: deckCards.id, quantity: deckCards.quantity })
        .from(deckCards)
        .where(
          and(
            sameCard(input.to),
            row.scryfallId === null
              ? isNull(deckCards.scryfallId)
              : eq(deckCards.scryfallId, row.scryfallId),
            eq(deckCards.isProxy, row.isProxy),
            eq(deckCards.isFoil, row.isFoil),
          ),
        )
        .limit(1);
      if (target) {
        await tx
          .update(deckCards)
          .set({ quantity: target.quantity + row.quantity })
          .where(eq(deckCards.id, target.id));
        await tx.delete(deckCards).where(eq(deckCards.id, row.id));
      } else {
        await tx.update(deckCards).set({ board: input.to }).where(eq(deckCards.id, row.id));
      }
    }
    await tx.update(decks).set({ updatedAt: new Date() }).where(eq(decks.id, input.deckId));
  });
  await syncCollectionFromDecks(db, input.userId);
  return { moved: rows.reduce((n, r) => n + r.quantity, 0) };
}

/**
 * Adicionar cópias de uma carta (formulário "Adicionar carta"): as cópias novas entram na
 * impressão de `card` (a padrão do Scryfall para o nome) e só somam com uma linha da mesma
 * impressão. Nunca entram numa edição que a pessoa escolheu para outras cópias — senão as
 * cópias novas ficariam presas na mesma pilha e não daria para trocar a edição só delas.
 */
export async function addDeckCopies(
  db: Database,
  input: {
    deckId: string;
    userId: string;
    board: DeckBoard;
    name: string;
    /** Cópias a acrescentar e quantas delas são proxy. */
    quantity: number;
    proxies: number;
    card?: CardData | null;
  },
) {
  const name = input.card?.name ?? input.name.trim();
  if (!name) throw new DomainError('invalid_input', 'Informe a carta');
  if (!Number.isInteger(input.quantity) || input.quantity < 1) {
    throw new DomainError('invalid_input', 'Informe quantas cópias adicionar');
  }
  validateLine(input.quantity, input.proxies);
  await requireOwnedDeck(db, input.deckId, input.userId);
  const print = input.card?.scryfallId ?? null;
  const current = await db
    .select({ quantity: deckCards.quantity, isProxy: deckCards.isProxy })
    .from(deckCards)
    .where(
      and(
        eq(deckCards.deckId, input.deckId),
        eq(deckCards.board, input.board),
        sql`lower(${deckCards.cardName}) = ${name.toLowerCase()}`,
        samePrint(print),
      ),
    );
  const quantity = current.reduce((n, r) => n + r.quantity, 0);
  const proxies = current.filter((r) => r.isProxy).reduce((n, r) => n + r.quantity, 0);
  return setDeckLine(db, {
    deckId: input.deckId,
    userId: input.userId,
    board: input.board,
    name,
    quantity: quantity + input.quantity,
    proxies: proxies + input.proxies,
    card: input.card ?? null,
    scryfallId: print,
  });
}

/**
 * Troca a edição (impressão) de `quantity` cópias de uma linha. Cópias reais vão primeiro; se
 * faltar, entram as proxy (que continuam proxy). Junta com a linha da nova edição se já existir.
 */
async function moveLinePrintUntracked(
  db: Database,
  input: {
    deckId: string;
    userId: string;
    board: DeckBoard;
    name: string;
    fromScryfallId: string | null;
    card: CardData;
    quantity: number;
    /** Só as cópias foil (`true`) ou só as comuns (`false`); sem valor, qualquer uma. */
    foil?: boolean;
  },
) {
  const owned = await requireOwnedDeck(db, input.deckId, input.userId);
  if (input.card.name.toLowerCase() !== input.name.trim().toLowerCase()) {
    throw new DomainError('invalid_input', 'A edição escolhida é de outra carta');
  }
  if (!Number.isInteger(input.quantity) || input.quantity < 1) {
    throw new DomainError('invalid_input', 'Informe quantas cópias mudam de edição');
  }
  if (input.fromScryfallId === input.card.scryfallId) return { moved: 0 };
  await upsertCards(db, [input.card]);
  const result = await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(deckCards)
      .where(
        and(
          eq(deckCards.deckId, input.deckId),
          eq(deckCards.board, input.board),
          sql`lower(${deckCards.cardName}) = ${input.name.trim().toLowerCase()}`,
          samePrint(input.fromScryfallId),
          input.foil === undefined ? undefined : eq(deckCards.isFoil, input.foil),
        ),
      );
    const total = rows.reduce((sum, r) => sum + r.quantity, 0);
    if (!total) throw new DomainError('not_found', 'Carta não encontrada no deck');
    if (input.quantity > total) {
      throw new DomainError('invalid_input', `O deck tem só ${total} cópias desta edição`);
    }
    let left = input.quantity;
    const realMoved = new Map<boolean, number>();
    // Reais primeiro, depois proxies.
    for (const row of [...rows].sort((a, b) => Number(a.isProxy) - Number(b.isProxy))) {
      if (!left) break;
      const take = Math.min(left, row.quantity);
      left -= take;
      if (!row.isProxy) realMoved.set(row.isFoil, (realMoved.get(row.isFoil) ?? 0) + take);
      if (take === row.quantity) await tx.delete(deckCards).where(eq(deckCards.id, row.id));
      else
        await tx
          .update(deckCards)
          .set({ quantity: row.quantity - take })
          .where(eq(deckCards.id, row.id));
      const [twin] = await tx
        .select()
        .from(deckCards)
        .where(
          and(
            eq(deckCards.deckId, input.deckId),
            eq(deckCards.board, input.board),
            eq(deckCards.cardName, input.card.name),
            eq(deckCards.scryfallId, input.card.scryfallId),
            eq(deckCards.isProxy, row.isProxy),
            eq(deckCards.isFoil, row.isFoil),
          ),
        )
        .limit(1);
      if (twin) {
        await tx
          .update(deckCards)
          .set({ quantity: twin.quantity + take })
          .where(eq(deckCards.id, twin.id));
      } else {
        await tx.insert(deckCards).values({
          deckId: input.deckId,
          cardName: input.card.name,
          scryfallId: input.card.scryfallId,
          board: input.board,
          quantity: take,
          isProxy: row.isProxy,
          isFoil: row.isFoil,
        });
      }
    }
    await tx.update(decks).set({ updatedAt: new Date() }).where(eq(decks.id, input.deckId));
    // Cópias reais que mudaram de edição saem da versão antiga na coleção (rascunho não tem).
    for (const [foil, quantity] of owned.status === 'published' ? realMoved : []) {
      await takeFromCollection(tx, {
        userId: input.userId,
        name: input.card.name,
        scryfallId: input.fromScryfallId,
        foil,
        quantity,
      });
    }
    return { moved: input.quantity };
  });
  // A nova edição entra na coleção pela sincronia com os decks.
  await syncCollectionFromDecks(db, input.userId);
  return result;
}

/**
 * Sincroniza o deck com a lista nova da origem (3.8): quantidades da origem, proxies mantidos.
 * Retorna o que entrou, saiu e mudou.
 */
async function syncDeckCardsUntracked(
  db: Database,
  input: { deckId: string; userId: string; entries: DeckEntry[]; cards: readonly CardData[] },
) {
  await requireOwnedDeck(db, input.deckId, input.userId);
  const current = await db.select().from(deckCards).where(eq(deckCards.deckId, input.deckId));
  await upsertCards(db, input.cards);
  const known = [...input.cards, ...(await findCachedCards(db, input.entries))];
  // Associa antes de planejar: a impressão (scryfallId) faz parte da chave da linha.
  const incoming = attachCardData(input.entries, known).map(({ card, ...entry }) => ({
    ...entry,
    name: card?.name ?? entry.name,
    ...(card ? { scryfallId: card.scryfallId } : {}),
  }));
  const plan = planDeckSync(
    mergeDeckLines(
      current.map((r) => ({
        id: r.id,
        name: r.cardName,
        board: r.board,
        quantity: r.quantity,
        isProxy: r.isProxy,
        scryfallId: r.scryfallId,
        card: null,
      })),
    ),
    incoming,
  );
  await db.transaction(async (tx) => {
    await tx.delete(deckCards).where(eq(deckCards.deckId, input.deckId));
    if (plan.rows.length) {
      await tx.insert(deckCards).values(
        plan.rows.map((r) => ({
          deckId: input.deckId,
          cardName: r.name,
          scryfallId: r.entry.scryfallId ?? null,
          board: r.board,
          quantity: r.quantity,
          isProxy: r.isProxy,
          isFoil: r.isFoil,
        })),
      );
    }
    await tx.update(decks).set({ updatedAt: new Date() }).where(eq(decks.id, input.deckId));
  });
  await syncCollectionFromDecks(db, input.userId);
  return { added: plan.added, removed: plan.removed, changed: plan.changed };
}

/** Busca no cache uma carta pelo nome exato (sem diferenciar maiúsculas). */
export async function findCachedCardByName(db: Database, name: string) {
  const [row] = await db
    .select()
    .from(cards)
    .where(sql`lower(${cards.name}) = ${name.trim().toLowerCase()}`)
    .limit(1);
  return row ? toCardData(row) : null;
}

/** Decks de um jogador que quem está vendo pode ver (perfil do jogador). */
export async function listDecksVisibleTo(
  db: Database,
  input: {
    ownerId: string;
    viewerId: string;
    /** Admin da plataforma: vê todos (o acesso aos decks fechados fica registrado). */
    viewerIsAdmin?: boolean;
  },
) {
  const all = await listDecks(db, input.ownerId);
  if (input.ownerId === input.viewerId) return all;
  const shared = await sharesGroup(db, input.ownerId, input.viewerId);
  const visible = all.filter(
    (d) =>
      d.status !== 'draft' && (d.visibility === 'public' || (d.visibility === 'group' && shared)),
  );
  if (!input.viewerIsAdmin || visible.length === all.length) return visible;
  await logAdminAccess(db, {
    adminId: input.viewerId,
    targetUserId: input.ownerId,
    resource: 'profile_decks',
  });
  return all;
}

/** Cartas usadas em algum deck com cache mais antigo que `olderThan` (mais antigas primeiro). */
export async function staleDeckCards(db: Database, input: { olderThan: Date; limit: number }) {
  return db
    .select({ scryfallId: cards.scryfallId, name: cards.name })
    .from(cards)
    .where(
      and(
        sql`${cards.updatedAt} < ${input.olderThan}`,
        // Cartas em algum deck ou em alguma coleção.
        sql`(exists (select 1 from ${deckCards} where ${deckCards.scryfallId} = ${cards.scryfallId})
          or exists (select 1 from ${collectionCards} where ${collectionCards.scryfallId} = ${cards.scryfallId}))`,
      ),
    )
    .orderBy(asc(cards.updatedAt))
    .limit(input.limit);
}

/** Marca cartas como verificadas agora (sem mudar os dados). */
export async function touchCards(db: Database, ids: readonly string[]) {
  if (!ids.length) return;
  await db
    .update(cards)
    .set({ updatedAt: new Date() })
    .where(inArray(cards.scryfallId, [...ids]));
}

/** Ids de quem divide algum grupo com a pessoa (incluindo ela mesma). */
async function groupMatesOf(db: Database, userId: string) {
  const mine = alias(groupMembers, 'mine');
  const rows = await db
    .selectDistinct({ userId: groupMembers.userId })
    .from(groupMembers)
    .innerJoin(mine, eq(mine.groupId, groupMembers.groupId))
    .where(eq(mine.userId, userId));
  return new Set([userId, ...rows.map((r) => r.userId)]);
}

/** Máximo de decks na média, para a consulta continuar leve. */
export const COMPARISON_MAX_DECKS = 50;

/**
 * Comparação (4.10) com outros decks do **mesmo comandante** (mesmo conjunto de comandantes)
 * cadastrados no app que a pessoa pode ver: os próprios, os públicos e os de grupo de quem divide
 * grupo com ela. O EDHREC não permite consultas automáticas, então a base é a do próprio app.
 */
export async function compareWithCommanderDecks(
  db: Database,
  input: {
    deckId: string;
    viewerId: string;
    format: string;
    commanders: readonly string[];
    entries: readonly AnalyzableCard[];
  },
) {
  const wanted = [...new Set(input.commanders.map((c) => c.toLowerCase()))].sort();
  if (!wanted.length) return null;
  const candidates = await db
    .select({ deckId: deckCards.deckId, name: deckCards.cardName })
    .from(deckCards)
    .where(
      and(
        eq(deckCards.board, 'commander'),
        inArray(
          deckCards.deckId,
          db
            .select({ id: deckCards.deckId })
            .from(deckCards)
            .where(
              and(
                eq(deckCards.board, 'commander'),
                sql`lower(${deckCards.cardName}) = ${wanted[0]}`,
              ),
            ),
        ),
      ),
    );
  const byDeck = new Map<string, Set<string>>();
  for (const c of candidates) {
    if (c.deckId === input.deckId) continue;
    const set = byDeck.get(c.deckId) ?? new Set<string>();
    set.add(c.name.toLowerCase());
    byDeck.set(c.deckId, set);
  }
  const sameCommanders = [...byDeck]
    .filter(([, names]) => [...names].sort().join('|') === wanted.join('|'))
    .map(([id]) => id);

  const mates = await groupMatesOf(db, input.viewerId);
  const visible = sameCommanders.length
    ? (
        await db
          .select({
            id: decks.id,
            ownerId: decks.ownerId,
            visibility: decks.visibility,
            status: decks.status,
            format: decks.format,
          })
          .from(decks)
          .where(inArray(decks.id, sameCommanders))
          .orderBy(desc(decks.updatedAt))
      )
        .filter(
          (d) =>
            d.ownerId === input.viewerId ||
            (d.status !== 'draft' &&
              (d.visibility === 'public' || (d.visibility === 'group' && mates.has(d.ownerId)))),
        )
        .slice(0, COMPARISON_MAX_DECKS)
    : [];

  const rows = visible.length
    ? await db
        .select({ entry: deckCards, card: cards })
        .from(deckCards)
        .leftJoin(cards, eq(cards.scryfallId, deckCards.scryfallId))
        .where(
          inArray(
            deckCards.deckId,
            visible.map((d) => d.id),
          ),
        )
    : [];
  const others = visible.map((d) => {
    const entries: AnalyzableCard[] = rows
      .filter((r) => r.entry.deckId === d.id)
      .map(({ entry, card }) => ({
        name: entry.cardName,
        quantity: entry.quantity,
        board: boardOf(entry.board, card?.typeLine),
        isProxy: entry.isProxy,
        card: card ? toCardData(card) : null,
      }));
    return { analysis: analyzeDeck(entries, d.format), cards: comparableCards(entries) };
  });
  const target = {
    analysis: analyzeDeck(input.entries, input.format),
    cards: comparableCards(input.entries),
  };
  return compareWithDecks(target, others);
}

/**
 * Prévia de compartilhamento de um deck **público** (nome, formato, comandantes e arte), para
 * quem ainda não entrou: decks "do grupo" ou privados devolvem `null` e não aparecem na prévia.
 */
export async function getPublicDeckPreview(db: Database, deckId: string) {
  const [deck] = await db
    .select({
      id: decks.id,
      name: decks.name,
      format: decks.format,
      visibility: decks.visibility,
      status: decks.status,
    })
    .from(decks)
    .where(eq(decks.id, deckId))
    .limit(1);
  if (!deck || deck.visibility !== 'public' || deck.status === 'draft') return null;
  const cover = (await getDeckCovers(db, [deck.id])).get(deck.id);
  return {
    id: deck.id,
    name: deck.name,
    format: deck.format,
    commanders: cover?.cards.map((c) => c.name) ?? [],
    artUri: cover?.artUri ?? null,
  };
}

/* ---------- Histórico (as mudanças de cartas viram versões) ---------- */

/**
 * Envolve uma mudança nas cartas do deck: confere o dono, guarda o "antes" se o deck ainda não
 * tem histórico, faz a mudança e registra a versão (edições seguidas viram uma versão só).
 */
function tracked<I extends { deckId: string; userId: string }, R>(
  change: (db: Database, input: I) => Promise<R>,
  kind: 'edit' | 'sync',
  options: { unlinks?: boolean } = {},
) {
  return async (db: Database, input: I): Promise<R> => {
    await requireOwnedDeck(db, input.deckId, input.userId);
    await ensureDeckBaseline(db, input.deckId);
    const result = await change(db, input);
    // Lista alterada aqui: o deck deixa de seguir a origem (Moxfield/Archidekt).
    if (options.unlinks) await unlinkDeckSource(db, input.deckId);
    await recordDeckVersion(db, input.deckId, kind);
    return result;
  };
}

/**
 * Desvincula o deck da origem (link do Moxfield/Archidekt): depois de alterar a lista no
 * ArcanaKin, sincronizar com a origem desfaria as mudanças, então o link sai (pedido do dono,
 * 03/12/2026). A lista colada continua valendo para atualizar. Retorna se havia vínculo.
 */
export async function unlinkDeckSource(db: Database, deckId: string): Promise<boolean> {
  const rows = await db
    .update(decks)
    .set({ sourceUrl: null, sourceId: null })
    .where(and(eq(decks.id, deckId), sql`${decks.sourceUrl} is not null`))
    .returning({ id: decks.id });
  return rows.length > 0;
}

// Proxy não muda a lista (a sincronização mantém os proxies): não desvincula.
export const setDeckCardProxy = tracked(setDeckCardProxyUntracked, 'edit');
export const setDeckLine = tracked(setDeckLineUntracked, 'edit', { unlinks: true });
export const moveDeckCard = tracked(moveDeckCardUntracked, 'edit', { unlinks: true });

/**
 * "Tornar comandante" (dono do deck): a carta vai para a zona de comando. `replace` devolve o(s)
 * comandante(s) atual(is) ao deck principal (trocar de comandante); `add` mantém o atual (par
 * com Partner, Background etc.). A carta nova entra primeiro: se algo falhar no meio, o deck fica
 * com dois comandantes, nunca sem nenhum. Quem pode ser comandante no formato é decidido antes
 * (`canBeCommander`, na interface e na rota).
 */
async function setDeckCommanderUntracked(
  db: Database,
  input: { deckId: string; userId: string; name: string; from: DeckBoard; mode: 'replace' | 'add' },
) {
  if (input.from === 'commander') throw new DomainError('invalid_input', 'A carta já é comandante');
  const current = await db
    .selectDistinct({ name: deckCards.cardName })
    .from(deckCards)
    .where(and(eq(deckCards.deckId, input.deckId), eq(deckCards.board, 'commander')));
  await moveDeckCardUntracked(db, { ...input, to: 'commander' });
  if (input.mode === 'replace') {
    const key = input.name.trim().toLowerCase();
    for (const { name } of current) {
      if (name.toLowerCase() === key) continue;
      await moveDeckCardUntracked(db, { ...input, name, from: 'commander', to: 'mainboard' });
    }
  }
  return {
    commander: input.name,
    replaced: input.mode === 'replace' ? current.map((c) => c.name) : [],
  };
}
export const setDeckCommander = tracked(setDeckCommanderUntracked, 'edit', { unlinks: true });
export const moveLinePrint = tracked(moveLinePrintUntracked, 'edit', { unlinks: true });
export const syncDeckCards = tracked(syncDeckCardsUntracked, 'sync');

/** Deck novo (à mão): a primeira versão do histórico. */
export async function createDeck(
  db: Database,
  input: Parameters<typeof createDeckUntracked>[1],
): ReturnType<typeof createDeckUntracked> {
  const deck = await createDeckUntracked(db, input);
  await recordDeckVersion(db, deck.id, 'create');
  return deck;
}

/** Deck importado (URL ou texto): a primeira versão do histórico. */
export async function saveImportedDeck(
  db: Database,
  input: Parameters<typeof saveImportedDeckUntracked>[1],
): ReturnType<typeof saveImportedDeckUntracked> {
  const deck = await saveImportedDeckUntracked(db, input);
  await recordDeckVersion(db, deck.id, 'import');
  return deck;
}
