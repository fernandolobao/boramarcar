import { z } from 'zod';
import { authed, parseJson } from '@/server/http';
import { rateLimit } from '@/server/limits';
import { track } from '@/server/activity';
import { importCollectionList } from '@/server/collection-import';

const schema = z.object({ text: z.string().min(1).max(300_000) });

/**
 * Importa uma lista para a coleção: texto ("2 Sol Ring (CMM) 400 *F*") ou planilha CSV com
 * cabeçalho (quantidade, nome, edição, número, foil, id do Scryfall; em português ou inglês).
 * Soma as cópias e devolve quantas entraram e os nomes não achados.
 */
export const POST = authed(
  async ({ req, db, user }) => {
    const { text } = await parseJson(req, schema);
    // Uma lista longa vai ao Scryfall em lote: mesmo limite da importação de deck.
    await rateLimit(db, user.id, 'import');
    const result = await importCollectionList(db, user.id, text);
    if (result.copies > 0)
      track({ userId: user.id, kind: 'collection_added', count: result.copies });
    return result;
  },
  { status: 201 },
);
