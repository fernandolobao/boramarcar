import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  foil,
  palette,
  paletteRoles,
  podium,
  radius,
  renderCss,
  scales,
  themes,
  type ThemeTokens,
} from './index';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('paleta da marca', () => {
  it('é a mesma do palette.json entregue pelo design', () => {
    const source = JSON.parse(read('../palette.json')) as { slug: string; hex: string }[];
    for (const { slug, hex } of source) {
      const name = paletteRoles[slug as keyof typeof paletteRoles];
      expect(name, slug).toBeDefined();
      expect(palette[name]).toBe(hex.toLowerCase());
    }
    expect(source).toHaveLength(Object.keys(palette).length);
  });

  it('as escalas passam pelas cores da paleta e escurecem em ordem', () => {
    expect(scales.brand[600]).toBe(palette.eter);
    expect(scales.brand[900]).toBe(palette.arcano);
    expect(scales.ink[100]).toBe(palette.pergaminho);
    expect(scales.ink[950]).toBe(palette.noite);
    expect(scales.gold[400]).toBe(palette.dourado);
    expect(scales.teal[500]).toBe(palette.mana);
    for (const scale of Object.values(scales)) {
      const values = Object.values(scale);
      for (let i = 1; i < values.length; i++) {
        // Cada passo é mais escuro que o anterior (contraste com o branco cresce).
        expect(contrastRatio(values[i]!, '#ffffff')).toBeGreaterThan(
          contrastRatio(values[i - 1]!, '#ffffff'),
        );
      }
    }
  });
});

describe.each(['light', 'dark'] as const)('tema %s: contraste WCAG 2.2 AA', (name) => {
  const t: ThemeTokens = themes[name];
  const backgrounds = { canvas: t.canvas, surface: t.surface };

  it.each([
    ['fg', 'canvas'],
    ['fg', 'surface'],
    ['fg', 'surfaceMuted'],
    ['fgMuted', 'canvas'],
    ['fgMuted', 'surface'],
    ['fgMuted', 'surfaceMuted'],
    ['link', 'canvas'],
    ['link', 'surface'],
    ['onPrimary', 'primary'],
    ['onPrimary', 'primaryHover'],
    ['onAccent', 'accent'],
    ['accentText', 'canvas'],
    ['accentText', 'surface'],
    ['manaText', 'canvas'],
    ['manaText', 'surface'],
    ['success', 'canvas'],
    ['success', 'surface'],
    ['danger', 'canvas'],
    ['danger', 'surface'],
  ] as const)('texto %s sobre %s ≥ 4,5:1', (fg, bg) => {
    expect(contrastRatio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it('bordas de campos e anel de foco ≥ 3:1 sobre o fundo e as superfícies', () => {
    for (const bg of Object.values(backgrounds)) {
      expect(contrastRatio(t.lineStrong, bg)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(t.focus, bg)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('CSS do site', () => {
  it('apps/web/src/styles/tokens.css está atualizado (rode build:css)', () => {
    expect(read('../../../apps/web/src/styles/tokens.css')).toBe(renderCss());
  });

  it('expõe paleta, escalas e cores por função, com o tema escuro', () => {
    const css = renderCss();
    expect(css).toContain('--color-arcano: #3b0d6b;');
    expect(css).toContain('--color-ink-600: #575259;');
    expect(css).toContain('--color-fg-muted: var(--ak-fg-muted);');
    expect(css).toMatch(/:root \{\n {2}--ak-canvas: #f4ebdb;/);
    expect(css).toContain('--ak-canvas: #0b0716;');
  });

  it('área sempre escura (data-scheme="dark"): as cores por função do tema escuro', () => {
    expect(renderCss()).toMatch(
      /\[data-scheme='dark'\] \{\n {2}color-scheme: dark;\n {2}--ak-canvas: #0b0716;/,
    );
    // As cores por função são declaradas de novo na área (senão ficam com o valor do :root).
    const css = renderCss();
    expect(css.slice(css.indexOf("[data-scheme='dark']"))).toContain(
      '--color-canvas: var(--ak-canvas);',
    );
  });
});

describe('pódio', () => {
  it('ouro passa pelo Dourado, e o número em Noite tem contraste AA em todos os tons', () => {
    expect(podium.gold).toContain(palette.dourado);
    for (const stops of Object.values(podium)) {
      for (const stop of stops)
        expect(contrastRatio(palette.noite, stop)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('cantos e sombras', () => {
  it('as classes de canto do Tailwind caem em poucos valores', () => {
    const css = renderCss();
    const values = new Set([...css.matchAll(/--radius-[\w-]+: ([\d.]+rem);/g)].map((m) => m[1]));
    expect(values.size).toBeLessThanOrEqual(4);
    expect(css).toContain(`--radius-2xl: ${radius.card / 16}rem;`);
    expect(css).toContain(`--radius-xl: ${radius.control / 16}rem;`);
  });

  it('há só duas sombras', () => {
    const css = renderCss();
    const values = new Set([...css.matchAll(/--shadow-[\w-]+: ([^;]+);/g)].map((m) => m[1]));
    expect(values.size).toBe(2);
  });
});

describe('foil por raridade', () => {
  it('cada raridade fecha o círculo de cor (o aro não tem emenda) e só usa cores #rrggbb', () => {
    for (const stops of Object.values(foil)) {
      expect(stops.length).toBeGreaterThanOrEqual(4);
      expect(stops.at(-1)).toBe(stops[0]);
      for (const c of stops) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});
