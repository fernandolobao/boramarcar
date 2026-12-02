import { saveTableLive } from '@boramarcar/db';
import { z } from 'zod';
import { authed, parseJson } from '@/server/http';
import { rateLimit } from '@/server/limits';

const schema = z.object({
  seats: z
    .array(
      z.object({
        entrantId: z.string().min(1).max(64),
        life: z.number().int().min(-999).max(999),
        poison: z.number().int().min(0).max(99),
        commanderDamage: z.number().int().min(0).max(999),
        commanders: z.array(z.string().min(1).max(200)).max(2),
        out: z.enum(['conceded', 'defeated']).nullable(),
      }),
    )
    .max(8),
});

/**
 * Mesa ao vivo (telão, 9.6): o modo mesa da mesa do torneio manda vida, veneno, dano de
 * comandante, comandantes e quem saiu. Só quem está na mesa ou organiza.
 */
export const PUT = authed<{ tournamentId: string; tableId: string }>(
  async ({ req, db, user, params }) => {
    await rateLimit(db, user.id, 'tableLive');
    const { seats } = await parseJson(req, schema);
    return saveTableLive(db, {
      tournamentId: params.tournamentId,
      tableId: params.tableId,
      userId: user.id,
      seats,
    });
  },
);
