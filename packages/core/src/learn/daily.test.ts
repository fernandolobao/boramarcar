import { describe, expect, it } from 'vitest';
import { localDateIn } from '../time';
import { CHALLENGES } from './challenges';
import {
  dailyItemFor,
  dailyItemTitle,
  dailyPool,
  dailyQuestion,
  dailyStreak,
  publicDailyQuestion,
} from './daily';
import { GLOSSARY } from './glossary';
import { DAILY_CHALLENGES } from './challenges-daily';

describe('desafio do dia (17.6)', () => {
  it('o revezamento passa por todas as situações e termos, sem repetir', () => {
    const pool = dailyPool();
    expect(pool.filter((i) => i.kind === 'challenge')).toHaveLength(
      CHALLENGES.length + DAILY_CHALLENGES.length,
    );
    // Uns 3/4 do glossário (os termos cuja explicação não cita o próprio nome).
    const glossary = pool.filter((i) => i.kind === 'glossary').length;
    expect(glossary).toBeGreaterThan(GLOSSARY.length / 2);
    expect(glossary).toBeLessThan(GLOSSARY.length);
    expect(new Set(pool.map((i) => `${i.kind}:${i.id}`)).size).toBe(pool.length);
    // Situações espalhadas: nunca duas seguidas.
    for (let i = 1; i < pool.length; i++)
      expect(pool[i]!.kind === 'challenge' && pool[i - 1]!.kind === 'challenge').toBe(false);
  });

  it('o mesmo dia dá a mesma pergunta; dias seguidos mudam', () => {
    expect(dailyItemFor('2026-12-10')).toEqual(dailyItemFor('2026-12-10'));
    expect(dailyItemFor('2026-12-10')).not.toEqual(dailyItemFor('2026-12-11'));
    expect(dailyQuestion('2026-12-10', 'pt-BR')).toEqual(dailyQuestion('2026-12-10', 'pt-BR'));
    expect(() => dailyItemFor('10/12/2026')).toThrow();
  });

  it('toda pergunta tem uma resposta certa, nos dois idiomas, e a pública não a entrega', () => {
    const start = Date.parse('2026-12-01T12:00:00Z');
    for (let d = 0; d < dailyPool().length; d++) {
      const day = new Date(start + d * 86_400_000).toISOString().slice(0, 10);
      for (const locale of ['pt-BR', 'en'] as const) {
        const q = dailyQuestion(day, locale);
        expect(q.options.filter((o) => o.correct)).toHaveLength(1);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(new Set(q.options.map((o) => o.text)).size).toBe(q.options.length);
        const pub = publicDailyQuestion(q);
        expect(JSON.stringify(pub)).not.toContain('"correct"');
        expect(dailyItemTitle(q.itemId, locale)).toBe(q.title);
        // A certa fica na mesma posição nos dois idiomas.
        const other = dailyQuestion(day, locale === 'en' ? 'pt-BR' : 'en');
        expect(other.options.map((o) => o.correct)).toEqual(q.options.map((o) => o.correct));
      }
    }
  });

  it('no glossário, o termo perguntado não aparece nas respostas', () => {
    const start = Date.parse('2026-12-01T12:00:00Z');
    for (let d = 0; d < dailyPool().length; d++) {
      const day = new Date(start + d * 86_400_000).toISOString().slice(0, 10);
      const item = dailyItemFor(day);
      if (item.kind !== 'glossary') continue;
      const term = GLOSSARY.find((g) => g.id === item.id)!['pt-BR'].term.toLowerCase();
      for (const o of dailyQuestion(day, 'pt-BR').options) {
        expect(o.text.toLowerCase()).not.toMatch(new RegExp(`(?<!\\p{L})${term}(?!\\p{L})`, 'u'));
        // Nada de lacuna "…" que pareça texto cortado.
        expect(o.text).not.toContain('…');
      }
    }
  });

  it('sequência: dias seguidos até hoje (ou até ontem, se hoje ainda não respondeu)', () => {
    expect(dailyStreak(['2026-12-08', '2026-12-09', '2026-12-10'], '2026-12-10')).toBe(3);
    expect(dailyStreak(['2026-12-08', '2026-12-09'], '2026-12-10')).toBe(2);
    expect(dailyStreak(['2026-12-07', '2026-12-09'], '2026-12-10')).toBe(1);
    expect(dailyStreak(['2026-12-07'], '2026-12-10')).toBe(0);
    expect(dailyStreak(['2026-11-30', '2026-12-01'], '2026-12-01')).toBe(2);
  });

  it('o dia é o do fuso da pessoa', () => {
    const late = new Date('2026-12-11T01:30:00Z');
    expect(localDateIn(late, 'America/Sao_Paulo')).toBe('2026-12-10');
    expect(localDateIn(late, 'Europe/Lisbon')).toBe('2026-12-11');
  });

  it('as situações do desafio do dia são válidas e não repetem ids da trilha', () => {
    const trackIds = new Set(CHALLENGES.map((c) => c.id));
    expect(new Set(DAILY_CHALLENGES.map((c) => c.id)).size).toBe(DAILY_CHALLENGES.length);
    for (const c of DAILY_CHALLENGES) {
      expect(trackIds.has(c.id as never)).toBe(false);
      for (const locale of ['pt-BR', 'en'] as const) {
        const text = c[locale];
        expect(text.options.filter((o) => o.correct)).toHaveLength(1);
        for (const o of text.options) expect(o.why.length).toBeGreaterThan(10);
      }
      expect(c['pt-BR'].options.map((o) => o.correct)).toEqual(c.en.options.map((o) => o.correct));
      expect(c['pt-BR'].you.cards.map((x) => x.name)).toEqual(c.en.you.cards.map((x) => x.name));
      expect(c['pt-BR'].opponent.cards.map((x) => x.name)).toEqual(
        c.en.opponent.cards.map((x) => x.name),
      );
    }
  });
});
