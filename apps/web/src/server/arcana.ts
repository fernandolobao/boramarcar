import 'server-only';
import { deckFormatProfile, DomainError, type FetchLike } from '@boramarcar/core';
import { runAfterResponse } from './background';
import { scoreArcana, type ArcanaResult, type SimCardInput } from '@boramarcar/core/arcana';
import { createFeedback, getDeckArcanaData, type Database } from '@boramarcar/db';
import ptBR from '../../messages/pt-BR.json';
import { emailFeedback } from './feedback-email';
import { ensureArcanaTags, ensureCardDetails } from './deck-analysis';
import { canSeeArcana } from './features';

export interface ArcanaView {
  result: ArcanaResult;
  /** O motor é o escolhido pelo dono (e não o automático). */
  ownerEngine: boolean;
  isOwner: boolean;
  /** Cartas do deck que podem ser peças do motor (para o "ajustar"). */
  candidates: string[];
}

/** Só quem tem a flag `arcana-bracket` (por e-mail) vê o Bracket Arcana; a API confere também. */
export async function requireArcana(user: { email: string }) {
  if (!(await canSeeArcana(user))) throw new DomainError('not_found', 'Recurso indisponível');
}

export const ARCANA_AXES_FEEDBACK = [
  'speed',
  'power',
  'interaction',
  'protection',
  'resilience',
  'consistency',
] as const;

/**
 * "Discordo desta nota": quem vê o deck (e tem a flag) diz que um eixo deveria ser mais alto ou
 * mais baixo. Vira um feedback do tipo `arcana` (aba Feedback do /admin e e-mail para quem
 * administra), com o deck, a nota vista e o motor: cada discordância é um candidato a caso de
 * calibração (docs/arcana/metodo.md).
 */
export async function sendArcanaFeedback(
  db: Database,
  user: { id: string; name: string; email: string },
  input: {
    deckId: string;
    viewerIsAdmin?: boolean;
    axis: (typeof ARCANA_AXES_FEEDBACK)[number];
    direction: 'higher' | 'lower';
    score: number;
    engine: string[];
    comment?: string | null;
  },
) {
  await requireArcana(user);
  // Acesso ao deck (quem não pode ver o deck recebe 404, sem os dados).
  const { deck } = await getDeckArcanaData(db, {
    deckId: input.deckId,
    viewerId: user.id,
    viewerIsAdmin: input.viewerIsAdmin,
  });
  const axisName = ptBR.decks.arcana.axes[input.axis].name;
  const lines = [
    `Bracket Arcana — deck "${deck.name}"`,
    `${axisName}: nota ${input.score}/10, deveria ser ${input.direction === 'higher' ? 'mais alta' : 'mais baixa'}.`,
    input.engine.length ? `Motor: ${input.engine.join(' + ')}` : 'Motor: (nenhum)',
    ...(input.comment?.trim() ? ['', input.comment.trim()] : []),
  ];
  const saved = await createFeedback(db, {
    userId: user.id,
    kind: 'arcana',
    message: lines.join('\n'),
    page: `/decks/${deck.id}`,
    platform: 'web',
  });
  runAfterResponse(() =>
    emailFeedback({
      kind: 'arcana',
      message: saved.message,
      page: saved.page,
      platform: saved.platform,
      from: { name: user.name, email: user.email },
    }),
  );
  return { id: saved.id };
}

/**
 * Bracket Arcana do deck: garante as tags do Tagger das cartas (só as que faltam), monta o deck
 * e calcula as seis notas. Só Commander (os indicadores e a calibração são do formato).
 */
/** Quanto a aba espera o Scryfall completar os dados antes de calcular com o que já tem. */
export const ARCANA_ENRICH_BUDGET_MS = 4_000;

export async function getArcanaView(
  db: Database,
  input: { deckId: string; viewerId: string; viewerIsAdmin?: boolean },
  {
    fetchFn = fetch,
    budgetMs = ARCANA_ENRICH_BUDGET_MS,
  }: { fetchFn?: FetchLike; budgetMs?: number } = {},
): Promise<ArcanaView> {
  // Primeiro o acesso (quem pode ver o deck); só depois as consultas externas.
  let data = await getDeckArcanaData(db, input);
  // Commander (mesa de 4) e Duel Commander (duelo, 20 de vida).
  const table = deckFormatProfile(data.deck.format).arcana;
  if (!table)
    throw new DomainError('invalid_input', 'O Bracket Arcana é só para Commander e Duel Commander');
  // Cartas de cache antigo (sem poder/palavras-chave) e tags que faltam, com um orçamento de
  // tempo: se o Scryfall estiver lento ou fora do ar, a aba calcula com o que há e a busca
  // termina em segundo plano (vale na próxima visita). Falha do Scryfall não derruba a aba.
  const deckId = data.deck.id;
  const enrich = (async () => {
    const details = await ensureCardDetails(db, deckId, fetchFn).catch((error: unknown) => {
      console.warn('[arcana] dados das cartas', error);
      return 0;
    });
    const fetched = await ensureArcanaTags(db, deckId, fetchFn).catch((error: unknown) => {
      console.warn('[arcana] tags do Tagger', error);
      return 0;
    });
    return details + fetched;
  })();
  const done = await Promise.race([
    enrich.then((n) => ({ n })),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), budgetMs)),
  ]);
  if (done === null) runAfterResponse(() => enrich);
  else if (done.n) data = await getDeckArcanaData(db, input);
  const { deck, combos, engineOverride } = data;
  const cardOf = (e: (typeof deck.entries)[number]): SimCardInput | null =>
    e.card ? { ...e.card, name: e.name } : null;
  const commanders = deck.entries
    .filter((e) => e.board === 'commander')
    .map(cardOf)
    .filter((c): c is SimCardInput => c !== null);
  const library = deck.entries
    .filter((e) => e.board === 'mainboard')
    .flatMap((e) => {
      const card = cardOf(e);
      return card ? Array.from({ length: e.quantity }, () => card) : [];
    });
  const colorIdentity = [
    ...new Set(
      deck.entries
        .filter((e) => e.board === 'commander')
        .flatMap((e) => e.card?.colorIdentity ?? []),
    ),
  ];
  const result = scoreArcana(
    { commanders, library, combos, colorIdentity, engineOverride },
    { table },
  );
  const candidates = [
    ...new Set(
      deck.entries
        .filter(
          (e) =>
            (e.board === 'commander' || e.board === 'mainboard') &&
            !(e.card?.typeLine ?? '').toLowerCase().split('//')[0]!.includes('land'),
        )
        .map((e) => e.name),
    ),
  ].sort((a, b) => a.localeCompare(b));
  return { result, ownerEngine: engineOverride !== null, isOwner: deck.isOwner, candidates };
}
