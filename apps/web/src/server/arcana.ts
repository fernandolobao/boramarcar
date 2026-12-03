import 'server-only';
import { deckFormatProfile, DomainError } from '@boramarcar/core';
import { scoreArcana, type ArcanaResult, type SimCardInput } from '@boramarcar/core/arcana';
import { getDeckArcanaData, type Database } from '@boramarcar/db';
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

/**
 * Bracket Arcana do deck: garante as tags do Tagger das cartas (só as que faltam), monta o deck
 * e calcula as seis notas. Só Commander (os indicadores e a calibração são do formato).
 */
export async function getArcanaView(
  db: Database,
  input: { deckId: string; viewerId: string; viewerIsAdmin?: boolean },
): Promise<ArcanaView> {
  // Primeiro o acesso (quem pode ver o deck); só depois as consultas externas.
  let data = await getDeckArcanaData(db, input);
  if (!deckFormatProfile(data.deck.format).brackets)
    throw new DomainError('invalid_input', 'O Bracket Arcana é só para Commander');
  // Cartas de cache antigo (sem poder/palavras-chave) e tags que faltam: se o Scryfall falhar,
  // segue com o que há.
  const details = await ensureCardDetails(db, data.deck.id).catch((error: unknown) => {
    console.warn('[arcana] dados das cartas', error);
    return 0;
  });
  const fetched = await ensureArcanaTags(db, data.deck.id).catch((error: unknown) => {
    console.warn('[arcana] tags do Tagger', error);
    return 0;
  });
  if (details || fetched) data = await getDeckArcanaData(db, input);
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
  const result = scoreArcana({ commanders, library, combos, colorIdentity, engineOverride });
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
