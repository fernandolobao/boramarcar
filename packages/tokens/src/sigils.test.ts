import { describe, expect, it } from 'vitest';
import { SIGIL_NAMES, SIGIL_SIZE, SIGILS } from './sigils';

const points = (shape: (typeof SIGILS)['mana'][number]): [number, number][] =>
  shape.kind === 'circle'
    ? [
        [shape.cx - shape.r, shape.cy - shape.r],
        [shape.cx + shape.r, shape.cy + shape.r],
      ]
    : shape.points;

describe('gravuras arcanas', () => {
  it('toda gravura cabe no quadrado e todo traço tem comprimento (para se desenhar)', () => {
    for (const name of SIGIL_NAMES) {
      const shapes = SIGILS[name];
      expect(shapes.length).toBeGreaterThan(3);
      for (const shape of shapes) {
        expect(shape.length).toBeGreaterThan(0);
        for (const [x, y] of points(shape)) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(SIGIL_SIZE);
          expect(y).toBeLessThanOrEqual(SIGIL_SIZE);
        }
      }
    }
  });

  it('o círculo das cores tem as cinco cores de mana; o comprimento do círculo é 2πr', () => {
    const tones = SIGILS.mana.map((s) => s.tone);
    for (const c of ['W', 'U', 'B', 'R', 'G']) expect(tones).toContain(c);
    const ring = SIGILS.mana[0]!;
    expect(ring.kind).toBe('circle');
    if (ring.kind === 'circle') expect(ring.length).toBeCloseTo(2 * Math.PI * ring.r, 1);
  });
});
