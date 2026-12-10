import { DomainError } from '@boramarcar/core';
import { addWant, getWantsView } from '@boramarcar/db';
import { z } from 'zod';
import { resolveCardByName } from '@/server/deck-import';
import { authed, parseJson } from '@/server/http';
import { rateLimit } from '@/server/limits';

/**
 * Procuro / Tenho (17.5): o que a pessoa procura (com quem dos grupos dela tem cópia livre, entre
 * quem compartilha), o que o grupo procura e ela tem, e se ela compartilha.
 */
export const GET = authed(async ({ db, user }) => getWantsView(db, user.id));

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  quantity: z.number().int().min(1).max(99).optional(),
});

/** Marca uma carta como procurada (o nome é conferido no Scryfall). */
export const POST = authed(
  async ({ req, db, user }) => {
    const body = await parseJson(req, schema);
    await rateLimit(db, user.id, 'search');
    const card = await resolveCardByName(db, body.name);
    if (!card) throw new DomainError('not_found', 'Carta não encontrada no Scryfall');
    return {
      want: await addWant(db, { userId: user.id, name: card.name, quantity: body.quantity }),
    };
  },
  { status: 201 },
);
