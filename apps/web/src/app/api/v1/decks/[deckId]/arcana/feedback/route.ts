import { z } from 'zod';
import { ARCANA_AXES_FEEDBACK, sendArcanaFeedback } from '@/server/arcana';
import { isAdmin } from '@/server/admin';
import { authed, parseJson } from '@/server/http';
import { rateLimit } from '@/server/limits';

const schema = z.object({
  axis: z.enum(ARCANA_AXES_FEEDBACK),
  direction: z.enum(['higher', 'lower']),
  score: z.number().int().min(1).max(10),
  engine: z.array(z.string().min(1).max(200)).max(20).default([]),
  comment: z.string().trim().max(1000).nullish(),
});

/** "Discordo desta nota" do Bracket Arcana: quem vê o deck (e tem a flag) avisa quem administra. */
export const POST = authed<{ deckId: string }>(
  async ({ req, db, user, params }) => {
    const body = await parseJson(req, schema);
    await rateLimit(db, user.id, 'feedback');
    return {
      feedback: await sendArcanaFeedback(db, user, {
        deckId: params.deckId,
        viewerIsAdmin: isAdmin(user.email),
        ...body,
      }),
    };
  },
  { status: 201 },
);
