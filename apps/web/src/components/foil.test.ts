import { foil } from '@boramarcar/tokens';
import { describe, expect, it } from 'vitest';
import { foilProps } from './foil';

describe('foilProps', () => {
  it('comum (ou sem raridade) não tem foil', () => {
    expect(foilProps('common')).toEqual({});
    expect(foilProps(null)).toEqual({});
  });

  it('as outras marcam a raridade e levam as cores dos tokens e a espessura do aro', () => {
    const props = foilProps('mythic', 3) as {
      'data-foil': string;
      style: Record<string, string>;
    };
    expect(props['data-foil']).toBe('mythic');
    expect(props.style['--foil-stops']).toBe(foil.mythic.join(', '));
    expect(props.style['--foil-w']).toBe('3px');
  });
});
