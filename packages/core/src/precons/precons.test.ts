import { describe, expect, it, vi } from 'vitest';
import type { CardData } from '../decks/types';
import {
  fetchCommanderPrecons,
  fetchPrecon,
  preconSlug,
  preconUpgradeGuide,
  recentPrecons,
} from './index';

const card = (
  name: string,
  extra: Partial<CardData> & { count?: number } = {},
): CardData & { count: number } =>
  ({
    scryfallId: name,
    name,
    cmc: 3,
    typeLine: 'Creature — Elf',
    colorIdentity: ['G'],
    oracleText: '',
    count: 1,
    ...extra,
  }) as CardData & { count: number };
const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

describe('decks pré-montados do MTGJSON (17.3)', () => {
  it('lista só os de Commander, do mais novo para o mais antigo, e os recentes', async () => {
    const fetchMock = vi.fn(async () =>
      json({
        data: [
          {
            fileName: 'Old_C19',
            name: 'Old',
            code: 'C19',
            releaseDate: '2019-08-23',
            type: 'Commander Deck',
          },
          {
            fileName: 'New_FDC',
            name: 'New',
            code: 'FDC',
            releaseDate: '2026-11-14',
            type: 'Commander Deck',
          },
          {
            fileName: 'Starter_X',
            name: 'Starter',
            code: 'X',
            releaseDate: '2026-10-01',
            type: 'Starter Deck',
          },
          {
            fileName: 'Future_ZZZ',
            name: 'Future',
            code: 'ZZZ',
            releaseDate: '2027-06-01',
            type: 'Commander Deck',
          },
        ],
      }),
    );
    const list = await fetchCommanderPrecons(fetchMock);
    expect(list.map((p) => p.fileName)).toEqual(['Future_ZZZ', 'New_FDC', 'Old_C19']);
    expect(recentPrecons(list, new Date('2026-12-10T00:00:00Z')).map((p) => p.fileName)).toEqual([
      'New_FDC',
    ]);
    expect(preconSlug('New_FDC')).toBe('new_fdc');
  });

  it('lê comandantes e as 99 com o id do Scryfall; recusa nome de arquivo estranho', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe('https://mtgjson.com/api/v5/decks/New_FDC.json');
      return json({
        data: {
          name: 'New',
          code: 'FDC',
          releaseDate: '2026-11-14',
          commander: [{ name: 'Leader', count: 1, identifiers: { scryfallId: 'l1' } }],
          mainBoard: [{ name: 'Forest', count: 30, identifiers: { scryfallId: 'f1' } }],
        },
      });
    });
    const summary = { fileName: 'New_FDC', name: 'New', code: 'FDC', releaseDate: '2026-11-14' };
    const deck = await fetchPrecon(summary, fetchMock as never);
    expect(deck.commanders).toEqual([{ name: 'Leader', count: 1, scryfallId: 'l1' }]);
    expect(deck.cards).toEqual([{ name: 'Forest', count: 30, scryfallId: 'f1' }]);
    await expect(
      fetchPrecon({ ...summary, fileName: '../etc' }, fetchMock as never),
    ).rejects.toMatchObject({ code: 'invalid_input' });
  });
});

describe('guia de melhoria (17.3)', () => {
  const targets = { ramp: 2, draw: 2, removal: 2, wipe: 0 };
  const cards = [
    card('Leader', { typeLine: 'Legendary Creature — Elf' }),
    card('Forest', { typeLine: 'Basic Land — Forest', count: 35 }),
    card('Llanowar Elves', { oracleText: '{T}: Add {G}.', edhrecRank: 10 }),
    card('Harmonize', { typeLine: 'Sorcery', oracleText: 'Draw three cards.', edhrecRank: 50 }),
    card('Vanilla Bear', { edhrecRank: 9000, cmc: 2 }),
    card('Big Dull Thing', { edhrecRank: 9000, cmc: 7 }),
    card('Never Played', { edhrecRank: null, cmc: 4 }),
    card('Popular Beater', { edhrecRank: 5, cmc: 3 }),
  ];
  const candidates = {
    removal: [
      card('Beast Within', { oracleText: 'Destroy target permanent.', priceUsd: '1.20' }),
      card('Pricey Removal', { oracleText: 'Destroy target creature.', priceUsd: '30.00' }),
      card('Cheap Removal', { oracleText: 'Destroy target creature.', priceUsd: '0.25' }),
      card('No Price', { oracleText: 'Destroy target creature.', priceUsd: null }),
    ],
    ramp: [
      card('Llanowar Elves', { priceUsd: '0.50' }),
      card('Elvish Mystic', { priceUsd: '0.30' }),
    ],
    draw: [card('Already Cheap Draw', { priceUsd: '0.10', oracleText: 'Draw a card.' })],
  };

  it('funções abaixo da meta, a maior falta primeiro', () => {
    const guide = preconUpgradeGuide({ cards, commanders: ['Leader'], targets, candidates });
    expect(guide.deficits).toEqual([
      { role: 'removal', have: 0, target: 2 },
      { role: 'ramp', have: 1, target: 2 },
      { role: 'draw', have: 1, target: 2 },
    ]);
  });

  it('entram as mais baratas (com preço) da função; saem as sem função e menos jogadas', () => {
    const guide = preconUpgradeGuide({ cards, commanders: ['Leader'], targets, candidates });
    expect(guide.swaps.map((s) => [s.role, s.in.name, s.out.name])).toEqual([
      ['removal', 'Cheap Removal', 'Never Played'],
      ['removal', 'Beast Within', 'Big Dull Thing'],
      // Llanowar Elves já está no deck: entra a outra.
      ['ramp', 'Elvish Mystic', 'Vanilla Bear'],
      ['draw', 'Already Cheap Draw', 'Popular Beater'],
    ]);
    expect(guide.totalUsd).toBe(1.85);
  });

  it('respeita o limite de trocas e nunca tira terreno nem comandante', () => {
    const guide = preconUpgradeGuide({
      cards,
      commanders: ['Leader'],
      targets,
      candidates,
      maxSwaps: 2,
    });
    expect(guide.swaps).toHaveLength(2);
    const outs = preconUpgradeGuide({
      cards,
      commanders: ['Leader'],
      targets,
      candidates,
    }).swaps.map((s) => s.out.name);
    expect(outs).not.toContain('Forest');
    expect(outs).not.toContain('Leader');
  });
});
