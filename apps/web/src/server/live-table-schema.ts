import { z } from 'zod';

/**
 * Estado da mesa que o aparelho manda (o `TableState` do core, sem o desfazer). O servidor só
 * confere o formato, os jogadores e o tamanho; o resto vai como está.
 */
export const liveTableStateSchema = z
  .object({
    format: z.string().min(1).max(40),
    players: z
      .array(z.object({ userId: z.string().min(1), name: z.string().max(200) }).passthrough())
      .min(2)
      .max(8),
  })
  .passthrough()
  .refine((s) => JSON.stringify(s).length <= 64_000, { message: 'Estado grande demais' });

export const liveTableBodySchema = z.object({ state: liveTableStateSchema });
