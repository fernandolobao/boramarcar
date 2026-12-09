import { canBeCommander, DECK_BOARDS, DomainError } from '@boramarcar/core';
import { getDeck, setDeckCommander } from '@boramarcar/db';
import { z } from 'zod';
import { authed, parseJson } from '@/server/http';
import { track } from '@/server/activity';

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  from: z.enum(DECK_BOARDS).exclude(['commander']),
  /** `replace` troca o comandante (o atual volta ao deck principal); `add` forma um par. */
  mode: z.enum(['replace', 'add']),
});

/** "Tornar comandante": só o dono, e só carta que pode ser comandante no formato do deck. */
export const POST = authed<{ deckId: string }>(async ({ req, db, user, params }) => {
  const body = await parseJson(req, schema);
  const deck = await getDeck(db, { deckId: params.deckId, viewerId: user.id });
  if (!deck.isOwner) throw new DomainError('forbidden', 'Só o dono do deck altera a lista');
  const key = body.name.toLowerCase();
  const line = deck.lines.find((l) => l.board === body.from && l.name.toLowerCase() === key);
  if (!line) throw new DomainError('not_found', 'A carta não está nesse board');
  if (!line.card || !canBeCommander(line.card, deck.format)) {
    throw new DomainError('invalid_input', 'Esta carta não pode ser comandante neste formato');
  }
  const result = await setDeckCommander(db, {
    ...body,
    name: line.name,
    deckId: deck.id,
    userId: user.id,
  });
  track({ userId: user.id, kind: 'deck_updated', targetId: deck.id, label: deck.name });
  return result;
});
