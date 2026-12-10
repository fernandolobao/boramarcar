// @vitest-environment jsdom
import { SIGILS } from '@boramarcar/tokens/sigils';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { EmptyState } from './empty-state';
import { Sigil } from './sigil';

afterEach(cleanup);

describe('Sigil', () => {
  it('desenha todos os traços da gravura, escondida do leitor de tela, com o comprimento de cada um', () => {
    const { container } = render(<Sigil name="deck" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.children).toHaveLength(SIGILS.deck.length);
    const first = svg.children[0] as SVGElement;
    expect(first.style.getPropertyValue('--len')).toBe(String(SIGILS.deck[0]!.length));
  });

  it('o estado vazio mostra a gravura do assunto e, sem ela, o círculo das cinco cores', () => {
    const { container, rerender } = render(<EmptyState sigil="ranking">Nada ainda.</EmptyState>);
    expect(container.querySelectorAll('svg > *')).toHaveLength(SIGILS.ranking.length);
    rerender(<EmptyState>Nada ainda.</EmptyState>);
    expect(container.querySelectorAll('svg > *')).toHaveLength(SIGILS.mana.length);
  });
});
