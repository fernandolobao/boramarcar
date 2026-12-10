import { describe, expect, it } from 'vitest';
import { cheapestFirst, collectionUpgrades, type CollectionCandidate } from './upgrades';

const card = (name: string, extra: Partial<CollectionCandidate>): CollectionCandidate => ({
  name,
  typeLine: 'Instant',
  oracleText: '',
  roles: null,
  colorIdentity: [],
  legalities: { commander: 'legal' },
  cmc: 2,
  manaCost: '{1}{G}',
  imageUri: null,
  edhrecRank: null,
  free: 1,
  owned: 1,
  ...extra,
});

const removal = 'Destroy target creature.';

describe('melhore com o que você já tem (17.2)', () => {
  const pool = [
    card('Beast Within', {
      oracleText: 'Destroy target permanent.',
      colorIdentity: ['G'],
      edhrecRank: 50,
    }),
    card('Swords to Plowshares', {
      oracleText: 'Exile target creature.',
      colorIdentity: ['W'],
      edhrecRank: 1,
    }),
    card('Murder', { oracleText: removal, colorIdentity: ['B'], edhrecRank: 300 }),
    card('Putrefy', {
      oracleText: 'Destroy target artifact or creature.',
      colorIdentity: ['B', 'G'],
      free: 0,
      edhrecRank: 100,
    }),
    card('Go for the Throat', {
      oracleText: removal,
      colorIdentity: ['B'],
      free: 2,
      edhrecRank: 80,
    }),
    card('Banned Thing', {
      oracleText: removal,
      colorIdentity: ['B'],
      legalities: { commander: 'banned' },
    }),
    card('Already In', { oracleText: removal, colorIdentity: ['B'] }),
    card('Divination', { oracleText: 'Draw two cards.', colorIdentity: ['U'] }),
    card('Tagged Removal', { roles: ['removal'], colorIdentity: ['G'], edhrecRank: 10 }),
    card('Bojuka Bog', { typeLine: 'Land', oracleText: removal, colorIdentity: ['B'] }),
  ];
  const pick = (
    identity: string[],
    extra: Partial<Parameters<typeof collectionUpgrades>[1]> = {},
  ) =>
    collectionUpgrades(pool, {
      role: 'removal',
      identity,
      format: 'commander',
      inDeck: new Set(['already in']),
      ...extra,
    }).map((c) => c.name);

  it('só a função pedida, na identidade, legal, fora do deck e sem terrenos', () => {
    expect(pick(['B', 'G'])).toEqual([
      'Tagged Removal',
      'Beast Within',
      'Go for the Throat',
      'Murder',
      'Putrefy',
    ]);
  });

  it('com cópia livre primeiro (Putrefy está toda em outro deck)', () => {
    expect(pick(['B', 'G']).at(-1)).toBe('Putrefy');
  });

  it('sem formato conhecido, não confere a legalidade', () => {
    expect(pick(['B'], { format: null })).toContain('Banned Thing');
  });

  it('limite e outra função', () => {
    expect(pick(['B', 'G'], { limit: 2 })).toHaveLength(2);
    expect(
      collectionUpgrades(pool, {
        role: 'draw',
        identity: ['U'],
        format: 'commander',
        inDeck: new Set(),
      }).map((c) => c.name),
    ).toEqual(['Divination']);
  });

  it('mais baratas primeiro; sem preço no fim', () => {
    expect(
      cheapestFirst([
        { name: 'a', priceUsd: '3.50' },
        { name: 'b', priceUsd: null },
        { name: 'c', priceUsd: '0.25' },
      ]).map((c) => c.name),
    ).toEqual(['c', 'a', 'b']);
  });
});
