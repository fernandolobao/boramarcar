import {
  DomainError,
  deckVersionChanges,
  sameDeckLines,
  shouldMergeVersion,
  type DeckVersionKind,
} from '@boramarcar/core';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { Database } from '../client';
import { deckCards, decks, deckVersions } from '../schema';
import { syncCollectionFromDecks } from './collection';
import { deckSnapshot, requireOwnedDeck } from './decks';

const lastVersion = async (db: Database, deckId: string) =>
  (
    await db
      .select()
      .from(deckVersions)
      .where(eq(deckVersions.deckId, deckId))
      .orderBy(desc(deckVersions.createdAt))
      .limit(1)
  )[0] ?? null;

/**
 * Antes da primeira mudança de um deck que ainda não tem histórico (decks de antes do
 * histórico existir): guarda como estava, para dar para voltar a esse ponto.
 */
export async function ensureDeckBaseline(db: Database, deckId: string, now = new Date()) {
  if (await lastVersion(db, deckId)) return;
  const snap = await deckSnapshot(db, deckId);
  if (!snap.lines.length) return;
  await db.insert(deckVersions).values({
    deckId,
    kind: 'start',
    lines: snap.lines,
    metrics: snap.metrics,
    createdAt: now,
    updatedAt: now,
  });
}

/**
 * Registra a versão do deck depois de uma mudança. Edições à mão seguidas (até 15 min) atualizam
 * a mesma versão; lista igual à última não vira versão nova. Nunca derruba a edição: se falhar,
 * só registra o erro (o deck já foi salvo).
 */
export async function recordDeckVersion(
  db: Database,
  deckId: string,
  kind: DeckVersionKind,
  options: { restoredFrom?: string; now?: Date } = {},
) {
  try {
    const now = options.now ?? new Date();
    const [last, snap] = await Promise.all([lastVersion(db, deckId), deckSnapshot(db, deckId)]);
    if (last && kind !== 'restore' && sameDeckLines(last.lines, snap.lines)) return;
    if (!last && !snap.lines.length) return;
    if (shouldMergeVersion(last, kind, now)) {
      await db
        .update(deckVersions)
        .set({ lines: snap.lines, metrics: snap.metrics, updatedAt: now })
        .where(eq(deckVersions.id, last!.id));
      return;
    }
    await db.insert(deckVersions).values({
      deckId,
      kind,
      restoredFrom: options.restoredFrom ?? null,
      lines: snap.lines,
      metrics: snap.metrics,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    console.error('[deck-history] não foi possível registrar a versão', deckId, error);
  }
}

/**
 * Histórico do deck (só o dono): versões da mais nova para a mais antiga, cada uma com o que
 * mudou em relação à anterior e os números do momento.
 */
export async function listDeckVersions(db: Database, input: { deckId: string; userId: string }) {
  await requireOwnedDeck(db, input.deckId, input.userId);
  const rows = await db
    .select()
    .from(deckVersions)
    .where(eq(deckVersions.deckId, input.deckId))
    .orderBy(asc(deckVersions.createdAt))
    .limit(500);
  return rows
    .map((v, i) => ({
      id: v.id,
      kind: v.kind as DeckVersionKind | 'start',
      restoredFrom: v.restoredFrom,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
      metrics: v.metrics,
      previousMetrics: i > 0 ? rows[i - 1]!.metrics : null,
      changes: deckVersionChanges(i > 0 ? rows[i - 1]!.lines : null, v.lines),
      current: i === rows.length - 1,
    }))
    .reverse();
}

/**
 * Volta o deck a uma versão (só o dono): a lista fica igual à daquela versão e vira uma versão
 * nova ("restaurada"), então dá para desfazer. A coleção acompanha como numa edição à mão (só
 * acrescenta cartas, nunca tira).
 */
export async function restoreDeckVersion(
  db: Database,
  input: { deckId: string; versionId: string; userId: string },
) {
  await requireOwnedDeck(db, input.deckId, input.userId);
  const [version] = await db
    .select()
    .from(deckVersions)
    .where(and(eq(deckVersions.id, input.versionId), eq(deckVersions.deckId, input.deckId)))
    .limit(1);
  if (!version) throw new DomainError('not_found', 'Versão não encontrada');
  await db.transaction(async (tx) => {
    await tx.delete(deckCards).where(eq(deckCards.deckId, input.deckId));
    if (version.lines.length) {
      await tx.insert(deckCards).values(
        version.lines.map((l) => ({
          deckId: input.deckId,
          cardName: l.name,
          scryfallId: l.scryfallId,
          quantity: l.quantity,
          board: l.board as (typeof deckCards.$inferInsert)['board'],
          isProxy: l.proxy,
          isFoil: l.foil,
        })),
      );
    }
    // Voltar a uma versão muda a lista aqui: o deck deixa de seguir a origem.
    await tx
      .update(decks)
      .set({ updatedAt: new Date(), sourceUrl: null, sourceId: null })
      .where(eq(decks.id, input.deckId));
  });
  await syncCollectionFromDecks(db, input.userId);
  await recordDeckVersion(db, input.deckId, 'restore', { restoredFrom: version.id });
  return { restored: true };
}
