// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ManaOrb } from './mana-orb';

afterEach(cleanup);

describe('ManaOrb', () => {
  it('sem placa de vídeo, mostra a versão em CSS, escondida do leitor de tela, com o estado', () => {
    const { container, rerender } = render(<ManaOrb state="working" size={40} />);
    const orb = container.querySelector('.mana-orb') as HTMLElement;
    expect(orb.getAttribute('aria-hidden')).toBe('true');
    expect(orb.dataset.state).toBe('working');
    expect(orb.style.width).toBe('40px');
    expect(orb.querySelector('.mana-orb-fallback')).not.toBeNull();
    expect(orb.querySelector('canvas')).toBeNull();
    rerender(<ManaOrb state="error" size={40} />);
    expect(orb.dataset.state).toBe('error');
  });
});
