import 'server-only';
import {
  attachCardData,
  DomainError,
  MAX_COLLECTION_IMPORT_LINES,
  parseCollectionList,
  type FetchLike,
} from '@boramarcar/core';
import { addCollectionCards, findCachedCards, upsertCards, type Database } from '@boramarcar/db';
import { resolveListNames } from './card-names';

/**
 * Importa uma lista (texto ou planilha) para a coleção: lê as linhas, resolve as cartas como na
 * importação de deck (cache local, nomes em português, Scryfall em lote) e soma as cópias.
 * Devolve quantas cópias e linhas entraram e os nomes que não foram achados.
 */
export async function importCollectionList(
  db: Database,
  userId: string,
  text: string,
  fetchFn: FetchLike = fetch,
) {
  const parsed = parseCollectionList(text);
  if (parsed.length === 0) {
    throw new DomainError('invalid_input', 'Nenhuma carta reconhecida na lista');
  }
  if (parsed.length > MAX_COLLECTION_IMPORT_LINES) {
    throw new DomainError(
      'invalid_input',
      `A lista tem ${parsed.length} cartas diferentes; o máximo por vez é ${MAX_COLLECTION_IMPORT_LINES}.`,
    );
  }
  const { entries, cards, notFound } = await resolveListNames(db, parsed, fetchFn);
  if (cards.length) await upsertCards(db, cards);
  const cached = await findCachedCards(db, entries);
  const resolved = attachCardData(entries, [...cards, ...cached]);
  const items = resolved.flatMap((e) =>
    e.card ? [{ card: e.card, quantity: e.quantity, foil: e.foil }] : [],
  );
  const { copies } = await addCollectionCards(db, { userId, items });
  return { copies, lines: items.length, notFound };
}
