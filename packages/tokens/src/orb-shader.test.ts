import CanvasKitInit from 'canvaskit-wasm';
import { describe, expect, it } from 'vitest';
import { ORB_MOTION, ORB_STATES, orbApproach, orbFlash, orbGlsl, orbSksl } from './orb-shader';
import { paletteStops } from './shader-kit';

describe('estados do orbe', () => {
  it('trabalhando tem mais energia que os outros; só o erro tinge; só o pronto dá clarão', () => {
    const others = (['idle', 'done', 'error'] as const).map((s) => ORB_STATES[s].energy);
    for (const energy of others) expect(ORB_STATES.working.energy).toBeGreaterThan(energy);
    expect(ORB_STATES.error.error).toBe(1);
    expect(ORB_STATES.idle.error + ORB_STATES.working.error + ORB_STATES.done.error).toBe(0);
    expect(
      Object.entries(ORB_STATES)
        .filter(([, s]) => s.flash)
        .map(([k]) => k),
    ).toEqual(['done']);
  });

  it('as trocas de estado são rápidas (respondem ao toque) e o clarão não prende a tela', () => {
    expect(ORB_MOTION.ease).toBeLessThanOrEqual(500);
    expect(ORB_MOTION.flashIn + ORB_MOTION.flashOut).toBeLessThanOrEqual(1200);
  });
});

describe('animação do orbe', () => {
  it('orbApproach chega perto do alvo no tempo da troca, sem passar dele', () => {
    expect(orbApproach(0, 1, 0)).toBe(0);
    const after = orbApproach(0, 1, ORB_MOTION.ease);
    expect(after).toBeGreaterThan(0.94);
    expect(after).toBeLessThan(1);
    expect(orbApproach(1, 0.15, 10_000)).toBeCloseTo(0.15, 5);
  });

  it('orbFlash acende em flashIn e apaga até zero em flashOut', () => {
    expect(orbFlash(-1)).toBe(0);
    expect(orbFlash(0)).toBe(0);
    expect(orbFlash(ORB_MOTION.flashIn)).toBe(1);
    expect(orbFlash(ORB_MOTION.flashIn + ORB_MOTION.flashOut / 2)).toBeCloseTo(0.25, 5);
    expect(orbFlash(ORB_MOTION.flashIn + ORB_MOTION.flashOut)).toBe(0);
  });
});

describe('shader do orbe', () => {
  it('o do site é GLSL ES 3.00 e o do app não usa diretivas', () => {
    expect(orbGlsl.startsWith('#version 300 es')).toBe(true);
    for (const banned of ['texture2D', 'gl_FragColor', 'pow('])
      expect(orbGlsl).not.toContain(banned);
    expect(orbSksl).not.toMatch(/^\s*#/m);
  });

  it('compila no Skia (CanvasKit): esfera opaca no meio, cantos transparentes, erro em brasa', async () => {
    const CanvasKit = await CanvasKitInit();
    let error = '';
    const effect = CanvasKit.RuntimeEffect.Make(orbSksl, (message) => (error += message));
    expect(error).toBe('');
    expect(effect).not.toBeNull();

    const size = 96;
    const { count, stops } = paletteStops();
    const render = (energy: number, flash: number, err: number) => {
      // Ordem de declaração dos uniforms no shader.
      const uniforms = [42, size, energy, flash, err, count, ...stops.flat()];
      expect(effect!.getUniformFloatCount()).toBe(uniforms.length);
      const surface = CanvasKit.MakeSurface(size, size)!;
      const paint = new CanvasKit.Paint();
      paint.setShader(effect!.makeShader(uniforms));
      surface.getCanvas().clear(CanvasKit.TRANSPARENT);
      surface.getCanvas().drawRect(CanvasKit.LTRBRect(0, 0, size, size), paint);
      const pixels = surface.getCanvas().readPixels(0, 0, {
        width: size,
        height: size,
        colorType: CanvasKit.ColorType.RGBA_8888,
        alphaType: CanvasKit.AlphaType.Unpremul,
        colorSpace: CanvasKit.ColorSpace.SRGB,
      })!;
      surface.delete();
      const at = (x: number, y: number) =>
        Array.from(pixels.slice((y * size + x) * 4, (y * size + x) * 4 + 4));
      // Média de cor dentro da esfera.
      let r = 0;
      let b = 0;
      for (let y = size * 0.3; y < size * 0.7; y += 1) {
        for (let x = size * 0.3; x < size * 0.7; x += 1) {
          const [pr, , pb] = at(Math.floor(x), Math.floor(y));
          r += pr!;
          b += pb!;
        }
      }
      return { center: at(size / 2, size / 2), corner: at(0, 0), red: r, blue: b };
    };

    const working = render(ORB_STATES.working.energy, 0, 0);
    expect(working.center[3]).toBe(255);
    expect(working.corner[3]).toBe(0);
    const failed = render(ORB_STATES.error.energy, 0, 1);
    expect(failed.red).toBeGreaterThan(failed.blue * 2);
  }, 30_000);
});
