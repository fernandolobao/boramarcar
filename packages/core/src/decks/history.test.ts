import { describe, expect, it } from 'vitest';
import {
  deckVersionChanges,
  sameDeckLines,
  shouldMergeVersion,
  VERSION_MERGE_MINUTES,
  type DeckVersionLine,
} from './history';

const line = (
  name: string,
  quantity = 1,
  extra: Partial<DeckVersionLine> = {},
): DeckVersionLine => ({
  name,
  board: 'mainboard',
  scryfallId: `${name}-a`,
  quantity,
  proxy: false,
  foil: false,
  ...extra,
});

describe('histórico do deck', () => {
  it('o que mudou: entrou, saiu, quantidade, edição, foil e proxy, por carta e categoria', () => {
    const before = [
      line('Sol Ring'),
      line('Forest', 10),
      line('Counterspell'),
      line('Lightning Bolt'),
      line('Cultivate'),
      line('Arcane Signet'),
    ];
    const after = [
      line('Sol Ring', 1, { scryfallId: 'Sol Ring-b' }),
      line('Forest', 12),
      line('Lightning Bolt', 1, { foil: true }),
      line('Cultivate', 1, { proxy: true }),
      line('Arcane Signet', 1, { board: 'maybeboard' }),
      line('Rhystic Study'),
    ];
    expect(deckVersionChanges(before, after)).toEqual([
      { kind: 'removed', name: 'Arcane Signet', board: 'mainboard', from: 1, to: 0 },
      { kind: 'removed', name: 'Counterspell', board: 'mainboard', from: 1, to: 0 },
      { kind: 'proxy', name: 'Cultivate', board: 'mainboard', from: 0, to: 1 },
      { kind: 'quantity', name: 'Forest', board: 'mainboard', from: 10, to: 12 },
      { kind: 'foil', name: 'Lightning Bolt', board: 'mainboard', from: 0, to: 1 },
      { kind: 'added', name: 'Rhystic Study', board: 'mainboard', from: 0, to: 1 },
      { kind: 'print', name: 'Sol Ring', board: 'mainboard', from: 1, to: 1 },
      { kind: 'added', name: 'Arcane Signet', board: 'maybeboard', from: 0, to: 1 },
    ]);
    // Primeira versão: tudo entrou.
    expect(deckVersionChanges(null, [line('Sol Ring', 2)])).toEqual([
      { kind: 'added', name: 'Sol Ring', board: 'mainboard', from: 0, to: 2 },
    ]);
  });

  it('mesma lista, em outra ordem: sem mudança', () => {
    expect(sameDeckLines([line('A'), line('B')], [line('B'), line('A')])).toBe(true);
    expect(sameDeckLines([line('A')], [line('A', 2)])).toBe(false);
  });

  it('edições seguidas viram uma versão só (até 15 min da última); importar e voltar, nunca', () => {
    const now = new Date('2026-12-03T12:00:00Z');
    const ago = (min: number) => new Date(now.getTime() - min * 60_000);
    expect(VERSION_MERGE_MINUTES).toBe(15);
    expect(shouldMergeVersion({ kind: 'edit', updatedAt: ago(10) }, 'edit', now)).toBe(true);
    expect(shouldMergeVersion({ kind: 'edit', updatedAt: ago(16) }, 'edit', now)).toBe(false);
    expect(shouldMergeVersion({ kind: 'import', updatedAt: ago(1) }, 'edit', now)).toBe(false);
    expect(shouldMergeVersion({ kind: 'edit', updatedAt: ago(1) }, 'restore', now)).toBe(false);
    expect(shouldMergeVersion(null, 'edit', now)).toBe(false);
  });
});
