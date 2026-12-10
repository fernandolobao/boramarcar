import 'server-only';
import {
  buildReplacementQuery,
  cheapestFirst,
  collectionUpgrades,
  DomainError,
  SCORED_ROLES,
  isDomainError,
  deckFormatProfile,
  deckListHash,
  fetchArcanaTags,
  fetchCardRoles,
  fetchScryfallCollection,
  fetchScryfallSearch,
  fetchSpellbookSignals,
  spellbookDeck,
  type CardRole,
  type FetchLike,
} from '@boramarcar/core';
import {
  cachedExternal,
  collectionCandidates,
  deckCardsForEnrichment,
  deckCardsMissingArcanaTags,
  getDeck,
  saveArcanaTags,
  saveBracketSignals,
  saveCardRoles,
  upsertCards,
  type Database,
} from '@boramarcar/db';

/**
 * Bracket Arcana: garante as tags do Tagger de cada carta do deck (só as que faltam ou têm mais
 * de 30 dias; ficam no cache e servem a qualquer deck). Chamada quando alguém com a flag abre a
 * aba, nunca na análise de todo mundo. Retorna quantas cartas foram consultadas.
 */
export async function ensureArcanaTags(db: Database, deckId: string, fetchFn: FetchLike = fetch) {
  const missing = await deckCardsMissingArcanaTags(db, deckId);
  if (!missing.length) return 0;
  const tags = await fetchArcanaTags(
    missing.map((c) => c.name),
    { fetch: fetchFn },
  );
  await saveArcanaTags(
    db,
    missing.map((c) => ({ scryfallId: c.scryfallId, tags: tags.get(c.name.toLowerCase()) ?? [] })),
  );
  return missing.length;
}

/**
 * Bracket Arcana: completa no cache as cartas do deck salvas antes de o cache ter poder,
 * resistência e palavras-chave (relê no Scryfall só essas). Sem isso, as criaturas ficam sem
 * poder e as notas de Força e Resiliência caem. Retorna quantas cartas foram relidas.
 */
export async function ensureCardDetails(db: Database, deckId: string, fetchFn: FetchLike = fetch) {
  const { missingMana } = await deckCardsForEnrichment(db, deckId);
  if (!missingMana.length) return 0;
  const { cards } = await fetchScryfallCollection(
    missingMana.map((id) => ({ name: id, scryfallId: id })),
    { fetch: fetchFn },
  );
  await upsertCards(db, cards);
  return cards.length;
}

/** Decks sendo atualizados nesta instância (evita consultas repetidas em paralelo). */
const running = new Set<string>();

export interface RefreshResult {
  mana: number;
  roles: number;
  bracket: boolean;
  errors: string[];
}

/**
 * Completa a análise do deck com dados externos (4.5–4.8): mana produzida das cartas de cache
 * antigo, funções do Scryfall Tagger e combos/sinais de bracket do Commander Spellbook. Cada
 * etapa falha sozinha (o resto continua) e o erro vai para o log.
 */
export async function refreshDeckAnalysis(
  db: Database,
  input: { deckId: string; viewerId: string },
  fetchFn: FetchLike = fetch,
): Promise<RefreshResult> {
  const result: RefreshResult = { mana: 0, roles: 0, bracket: false, errors: [] };
  if (running.has(input.deckId)) return result;
  running.add(input.deckId);
  try {
    const deck = await getDeck(db, input);
    const pending = await deckCardsForEnrichment(db, deck.id);
    const step = async (name: string, task: () => Promise<void>) => {
      try {
        await task();
      } catch (error) {
        console.warn(`[deck-analysis] ${name} falhou`, error);
        result.errors.push(name);
      }
    };

    if (pending.missingMana.length) {
      await step('scryfall', async () => {
        const { cards } = await fetchScryfallCollection(
          pending.missingMana.map((id) => ({ name: id, scryfallId: id })),
          { fetch: fetchFn },
        );
        await upsertCards(db, cards);
        result.mana = cards.length;
      });
    }

    if (pending.staleRoles.length) {
      await step('tagger', async () => {
        const roles = await fetchCardRoles(
          pending.staleRoles.map((c) => c.name),
          { fetch: fetchFn },
        );
        await saveCardRoles(
          db,
          pending.staleRoles.map((c) => ({
            scryfallId: c.scryfallId,
            roles: roles.get(c.name.toLowerCase()) ?? [],
          })),
        );
        result.roles = pending.staleRoles.length;
      });
    }

    if (deck.bracket?.source === 'local') {
      await step('spellbook', async () => {
        const list = spellbookDeck(deck.entries);
        const signals = await fetchSpellbookSignals(list, fetchFn);
        await saveBracketSignals(db, { deckId: deck.id, hash: deckListHash(list), signals });
        result.bracket = true;
      });
    }
    return result;
  } finally {
    running.delete(input.deckId);
  }
}

/**
 * Alternativas para uma função (4.6): cartas com a tag do Tagger, na identidade de cor e no
 * formato do deck, ordenadas por popularidade no EDHREC, sem as que já estão no deck.
 */
export async function findAlternatives(
  db: Database,
  input: {
    deckId: string;
    viewerId: string;
    role: CardRole;
    maxCmc: number;
    /** `price`: as mais baratas primeiro (17.2); senão, as mais jogadas. */
    sort?: 'popular' | 'price';
  },
  fetchFn: FetchLike = fetch,
) {
  const deck = await getDeck(db, { deckId: input.deckId, viewerId: input.viewerId });
  const profile = deckFormatProfile(deck.format);
  const query = buildReplacementQuery(
    input.role,
    deck.analysis.colorIdentity,
    input.maxCmc,
    profile.scryfallFormat,
  );
  const inDeck = new Set(deck.entries.map((e) => e.name.toLowerCase()));
  // A mesma busca (função, cores, custo, formato) vale para todos: cache compartilhado de 1 dia.
  const found = await cachedExternal(db, `search:${query}`, 24 * 60 * 60 * 1000, () =>
    fetchScryfallSearch(query, { fetch: fetchFn }),
  ).catch((error: unknown) => {
    // Falha de rede vira "serviço externo" (502), não erro interno.
    if (isDomainError(error)) throw error;
    console.warn('[alternatives] Scryfall indisponível', error);
    throw new DomainError('upstream_error', 'Scryfall indisponível');
  });
  const fresh = found.filter((c) => !inDeck.has(c.name.toLowerCase()));
  const cards = (input.sort === 'price' ? cheapestFirst(fresh) : fresh).slice(0, 12);
  await upsertCards(db, cards);
  return {
    query,
    cards: cards.map((c) => ({
      name: c.name,
      manaCost: c.manaCost,
      typeLine: c.typeLine,
      imageUri: c.imageUri,
      priceUsd: c.priceUsd,
      gameChanger: c.gameChanger ?? false,
    })),
  };
}

/**
 * "Melhore com o que você já tem" (17.2): para cada função da nota abaixo da meta do formato, as
 * cartas da coleção do dono que fazem essa função e podem entrar no deck (com cópia livre
 * primeiro). Formatos sem metas por função (fora do Commander e afins) não têm sugestões. Só o dono.
 */
export async function deckUpgrades(db: Database, input: { deckId: string; userId: string }) {
  const candidates = await collectionCandidates(db, input);
  const deck = await getDeck(db, { deckId: input.deckId, viewerId: input.userId });
  const profile = deckFormatProfile(deck.format);
  if (!profile.roleTargets) return { roles: [] };
  const targets = profile.roleTargets;
  const inDeck = new Set(deck.entries.map((e) => e.name.toLowerCase()));
  return {
    roles: SCORED_ROLES.filter((role) => (deck.analysis.roles[role] ?? 0) < targets[role]).map(
      (role) => ({
        role,
        have: deck.analysis.roles[role] ?? 0,
        target: targets[role],
        cards: collectionUpgrades(candidates, {
          role,
          identity: deck.analysis.colorIdentity,
          format: profile.scryfallFormat,
          inDeck,
        }).map((c) => ({
          name: c.name,
          manaCost: c.manaCost ?? null,
          typeLine: c.typeLine,
          imageUri: c.imageUri ?? null,
          free: c.free,
          owned: c.owned,
        })),
      }),
    ),
  };
}
