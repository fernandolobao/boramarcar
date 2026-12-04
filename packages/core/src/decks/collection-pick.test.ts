import { describe, expect, it } from 'vitest';
import { compareCollectionPrints, defaultCollectionPick } from './collection-pick';

const opt = (setCode: string | null, collectorNumber: string | null, foil = false, free = 1) => ({
  scryfallId: `${setCode}-${collectorNumber}-${foil}`,
  foil,
  free,
  setCode,
  collectorNumber,
});

describe('edições da coleção ao publicar um rascunho', () => {
  it('ordem alfabética: código, número em ordem numérica, comum antes da foil; sem edição no fim', () => {
    const list = [
      opt('pc2', '137', false, 7),
      opt('ltr', '264', false, 6),
      opt(null, null, false, 9),
      opt('ala', '237'),
      opt('ltr', '265'),
      opt('ala', '235'),
      opt('mh2', '484', true),
      opt('ltr', '9'),
      opt('ala', '235', true),
    ].sort(compareCollectionPrints);
    expect(list.map((o) => `${o.setCode} ${o.collectorNumber}${o.foil ? '*' : ''}`)).toEqual([
      'ala 235',
      'ala 235*',
      'ala 237',
      'ltr 9',
      'ltr 264',
      'ltr 265',
      'mh2 484*',
      'pc2 137',
      'null null',
    ]);
  });

  it('começa na mesma edição do deck (mesmo acabamento, senão outro); sem ela, a com mais livres', () => {
    const list = [
      opt('ala', '235', false, 1),
      opt('dmu', '265', true, 2),
      opt('ltr', '9', false, 5),
    ];
    expect(defaultCollectionPick(list, { scryfallId: 'dmu-265-true', foil: true })).toBe(1);
    expect(
      defaultCollectionPick([...list, opt('dmu', '265', false, 1)], {
        scryfallId: 'dmu-265-false',
        foil: false,
      }),
    ).toBe(3);
    // A mesma impressão só em foil: ela, mesmo o deck sendo comum.
    expect(defaultCollectionPick(list, { scryfallId: 'dmu-265-true', foil: false })).toBe(1);
    expect(defaultCollectionPick(list, { scryfallId: 'outra', foil: false })).toBe(2);
    expect(defaultCollectionPick(list, { scryfallId: null, foil: false })).toBe(2);
  });
});
