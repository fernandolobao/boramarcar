import { and, inArray, isNotNull, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { cards } from '../schema';

/**
 * Dados para a janela da carta pelo nome (uma impressão em inglês com imagem, a mais recente), já
 * no cache. Para páginas públicas: lá a janela não pode buscar a carta (a rota pede login), então a
 * página entrega os dados prontos. Nomes que não estão no cache ficam de fora.
 */
export async function cardsForDialog(db: Database, names: readonly string[]) {
  const wanted = [...new Set(names.map((n) => n.toLowerCase()))];
  if (!wanted.length) return [];
  const rows = await db
    .select({
      name: cards.name,
      typeLine: cards.typeLine,
      manaCost: cards.manaCost,
      imageUri: cards.imageUri,
      backImageUri: cards.backImageUri,
      backName: cards.backName,
      setCode: cards.setCode,
      setName: cards.setName,
      collectorNumber: cards.collectorNumber,
      priceUsd: cards.priceUsd,
      oracleId: cards.oracleId,
      oracleText: cards.oracleText,
      power: cards.power,
      toughness: cards.toughness,
      faces: cards.faces,
      lang: cards.lang,
      releasedAt: cards.releasedAt,
    })
    .from(cards)
    .where(and(inArray(sql`lower(${cards.name})`, wanted), isNotNull(cards.imageUri)));
  const best = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const key = row.name.toLowerCase();
    const current = best.get(key);
    const score = (r: (typeof rows)[number]) =>
      `${r.lang === 'en' || !r.lang ? 1 : 0}${r.releasedAt ?? ''}`;
    if (!current || score(row) > score(current)) best.set(key, row);
  }
  return [...best.values()].map(({ lang: _lang, releasedAt: _released, ...card }) => ({
    name: card.name,
    card,
  }));
}
