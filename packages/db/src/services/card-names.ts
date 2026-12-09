import { cardNameKey } from '@boramarcar/core';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { cardNames, externalCache } from '../schema';

/**
 * Nome em inglês de cada nome impresso, pelo dicionário (`card_names`). Devolve só os achados,
 * pelo nome como veio (a busca é pela chave normalizada: sem acentos, minúsculas).
 */
export async function lookupCardNames(
  db: Database,
  names: readonly string[],
  lang = 'pt',
): Promise<Map<string, string>> {
  const byKey = new Map<string, string[]>();
  for (const name of names) {
    const key = cardNameKey(name);
    if (key) byKey.set(key, [...(byKey.get(key) ?? []), name]);
  }
  if (!byKey.size) return new Map();
  const rows = await db
    .select({ nameKey: cardNames.nameKey, nameEn: cardNames.nameEn })
    .from(cardNames)
    .where(and(eq(cardNames.lang, lang), inArray(cardNames.nameKey, [...byKey.keys()])));
  const out = new Map<string, string>();
  for (const row of rows)
    for (const name of byKey.get(row.nameKey) ?? []) out.set(name, row.nameEn);
  return out;
}

/** Grava nomes impressos no dicionário (o mais recente vale, se a tradução mudou). */
export async function saveCardNames(
  db: Database,
  entries: readonly { printed: string; name: string }[],
  lang = 'pt',
): Promise<number> {
  const rows = new Map<string, string>();
  for (const e of entries) {
    const key = cardNameKey(e.printed);
    // Um nome impresso igual ao inglês não precisa de tradução.
    if (key && key !== cardNameKey(e.name)) rows.set(key, e.name);
  }
  if (!rows.size) return 0;
  const values = [...rows].map(([nameKey, nameEn]) => ({ lang, nameKey, nameEn }));
  for (let i = 0; i < values.length; i += 500)
    await db
      .insert(cardNames)
      .values(values.slice(i, i + 500))
      .onConflictDoUpdate({
        target: [cardNames.lang, cardNames.nameKey],
        set: { nameEn: sql`excluded.name_en`, updatedAt: new Date() },
      });
  return values.length;
}

/** Onde parou o preenchimento do dicionário (página do Scryfall) e quando terminou a última volta. */
export interface CardNamesCursor {
  page: number;
  completedAt: string | null;
}

const cursorKey = (lang: string) => `card-names:${lang}:cursor`;
/** O cursor fica no cache externo sem vencer na prática (a limpeza só apaga os vencidos). */
const FAR_FUTURE = new Date('2100-01-01T00:00:00Z');

export async function getCardNamesCursor(db: Database, lang = 'pt'): Promise<CardNamesCursor> {
  const [row] = await db
    .select({ value: externalCache.value })
    .from(externalCache)
    .where(eq(externalCache.key, cursorKey(lang)))
    .limit(1);
  return (row?.value as CardNamesCursor | undefined) ?? { page: 1, completedAt: null };
}

export async function setCardNamesCursor(
  db: Database,
  cursor: CardNamesCursor,
  lang = 'pt',
): Promise<void> {
  await db
    .insert(externalCache)
    .values({ key: cursorKey(lang), value: cursor, expiresAt: FAR_FUTURE })
    .onConflictDoUpdate({
      target: externalCache.key,
      set: { value: cursor, expiresAt: FAR_FUTURE, updatedAt: new Date() },
    });
}
