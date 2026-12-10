import 'server-only';
import {
  buildReplacementQuery,
  deckFormatProfile,
  fetchScryfallCollection,
  fetchScryfallSearch,
  type CardData,
  type FetchLike,
} from '@boramarcar/core';
import {
  fetchCommanderPrecons,
  fetchPrecon,
  preconSlug,
  preconUpgradeGuide,
  recentPrecons,
  type PreconSummary,
} from '@boramarcar/core/precons';
import { cachedExternal, type Database } from '@boramarcar/db';

const DAY = 24 * 60 * 60 * 1000;

/** Decks pré-montados de Commander dos últimos 24 meses (lista do MTGJSON, guardada por 1 dia). */
export async function listPreconGuides(db: Database, fetchFn: FetchLike = fetch, now = new Date()) {
  const list = await cachedExternal(db, 'mtgjson:commander-decks:v2', DAY, () =>
    fetchCommanderPrecons(fetchFn),
  );
  return recentPrecons(list, now).map((p) => ({ ...p, slug: preconSlug(p.fileName) }));
}

/**
 * Guia de um deck pré-montado (17.3), calculado uma vez por dia e guardado no banco: a lista do
 * MTGJSON, as cartas do Scryfall, as funções abaixo da meta do Commander e as trocas. `null` se o
 * deck não está entre os recentes.
 */
export async function getPreconGuide(
  db: Database,
  slug: string,
  fetchFn: FetchLike = fetch,
  now = new Date(),
) {
  const summary = (await listPreconGuides(db, fetchFn, now)).find((p) => p.slug === slug);
  if (!summary) return null;
  return cachedExternal(db, `precon-guide:v1:${summary.fileName}`, DAY, () =>
    buildGuide(db, summary, fetchFn),
  );
}

async function buildGuide(db: Database, summary: PreconSummary, fetchFn: FetchLike) {
  const precon = await fetchPrecon(summary, fetchFn);
  const entries = [...precon.commanders, ...precon.cards];
  const { cards } = await fetchScryfallCollection(
    entries.map((e) => ({ name: e.name, scryfallId: e.scryfallId ?? undefined })),
    { fetch: fetchFn },
  );
  const byName = new Map(cards.map((c) => [c.name.toLowerCase(), c]));
  const withCount = (list: typeof precon.cards) =>
    list.flatMap((e) => {
      const card = byName.get(e.name.toLowerCase());
      return card ? [{ ...card, count: e.count }] : [];
    });
  const commanders = withCount(precon.commanders);
  const deckCards = withCount(precon.cards);
  const identity = [...new Set(commanders.flatMap((c) => c.colorIdentity))];
  const targets = deckFormatProfile('commander').roleTargets!;
  const commanderNames = commanders.map((c) => c.name);

  // Primeiro as funções em falta; só elas precisam de busca no Scryfall.
  const { deficits } = preconUpgradeGuide({
    cards: deckCards,
    commanders: commanderNames,
    targets,
    candidates: {},
  });
  const candidates: Partial<Record<(typeof deficits)[number]['role'], CardData[]>> = {};
  for (const d of deficits) {
    const query = buildReplacementQuery(d.role, identity, 3, 'commander');
    candidates[d.role] = await cachedExternal(db, `search:${query}`, DAY, () =>
      fetchScryfallSearch(query, { fetch: fetchFn }),
    );
  }
  const guide = preconUpgradeGuide({
    cards: deckCards,
    commanders: commanderNames,
    targets,
    candidates,
  });
  return {
    ...summary,
    slug: preconSlug(summary.fileName),
    commanders: commanders.map((c) => ({
      name: c.name,
      imageUri: c.imageUri ?? null,
    })),
    colorIdentity: identity,
    cardCount: deckCards.reduce((n, c) => n + c.count, 0) + commanders.length,
    guide,
  };
}
export type PreconGuideView = NonNullable<Awaited<ReturnType<typeof getPreconGuide>>>;
