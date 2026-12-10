import { dailyQuestion } from '@boramarcar/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { createTestDb } from '../testing';
import { seedGroup } from '../test/helpers';
import { answerDaily, getDailyView } from './daily';

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const at = (day: string) => new Date(`${day}T15:00:00Z`);
const rightIndex = (day: string) => dailyQuestion(day, 'pt-BR').options.findIndex((o) => o.correct);

describe('desafio do dia (17.6)', () => {
  it('responde uma vez por dia, conta a sequência e o ranking do mês no grupo', async () => {
    const { owner: ana, players } = await seedGroup(db, 2);
    const bia = players[1]!;

    const before = await getDailyView(db, {
      userId: ana.id,
      locale: 'pt-BR',
      now: at('2026-12-10'),
    });
    expect(before.answer).toBeNull();
    expect(JSON.stringify(before.question)).not.toContain('correct');

    // Ana acerta três dias seguidos; Bia erra um.
    for (const day of ['2026-12-08', '2026-12-09', '2026-12-10'])
      await answerDaily(db, {
        userId: ana.id,
        locale: 'pt-BR',
        choice: rightIndex(day),
        now: at(day),
      });
    const wrong =
      (rightIndex('2026-12-10') + 1) % dailyQuestion('2026-12-10', 'pt-BR').options.length;
    const r = await answerDaily(db, {
      userId: bia.id,
      locale: 'pt-BR',
      choice: wrong,
      now: at('2026-12-10'),
    });
    expect(r.correct).toBe(false);
    // Responder de novo não muda o resultado.
    const again = await answerDaily(db, {
      userId: bia.id,
      locale: 'pt-BR',
      choice: rightIndex('2026-12-10'),
      now: at('2026-12-10'),
    });
    expect(again).toMatchObject({ choice: wrong, correct: false });

    const view = await getDailyView(db, { userId: ana.id, locale: 'pt-BR', now: at('2026-12-10') });
    expect(view.answer?.correct).toBe(true);
    expect(view.streak).toBe(3);
    expect(view.history).toHaveLength(2);
    expect(view.ranking.map((p) => [p.userId, p.correct])).toEqual([
      [ana.id, 3],
      [bia.id, 0],
    ]);

    // No mês seguinte o ranking zera; a sequência quebra com um dia em branco.
    const january = await getDailyView(db, {
      userId: ana.id,
      locale: 'pt-BR',
      now: at('2027-01-02'),
    });
    expect(january.ranking).toEqual([]);
    expect(january.streak).toBe(0);
  });

  it('resposta fora das opções é recusada', async () => {
    const { owner } = await seedGroup(db, 1);
    await expect(
      answerDaily(db, { userId: owner.id, locale: 'en', choice: 99, now: at('2026-12-10') }),
    ).rejects.toThrow();
  });
});
