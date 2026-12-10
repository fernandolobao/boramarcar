// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { activity } from '@/lib/activity';
import { BRAND_ORB_DELAY, BrandOrb } from './brand-orb';

vi.mock('next/navigation', () => ({
  usePathname: () => '/painel',
  useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('BrandOrb', () => {
  it('calmo; acorda só se a atividade passar do atraso; volta ao calmo quando acaba', () => {
    const { container } = render(<BrandOrb />);
    const state = () => container.querySelector<HTMLElement>('.mana-orb')?.dataset.state;
    expect(state()).toBe('idle');

    // Ação rápida: não acorda.
    act(() => activity.start());
    act(() => vi.advanceTimersByTime(BRAND_ORB_DELAY - 50));
    act(() => activity.done());
    act(() => vi.advanceTimersByTime(BRAND_ORB_DELAY));
    expect(state()).toBe('idle');

    // Ação longa: acorda depois do atraso e dorme quando acaba.
    act(() => activity.start());
    expect(state()).toBe('idle');
    act(() => vi.advanceTimersByTime(BRAND_ORB_DELAY));
    expect(state()).toBe('working');
    act(() => activity.done());
    expect(state()).toBe('idle');
  });
});
