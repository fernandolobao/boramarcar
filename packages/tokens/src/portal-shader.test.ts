import CanvasKitInit from 'canvaskit-wasm';
import { describe, expect, it } from 'vitest';
import { PORTAL_MS, PORTAL_PEAK_MS, portalGlsl, portalSksl } from './portal-shader';
import { paletteStops } from './shader-kit';

describe('portal', () => {
  it('é curto e o menu da vitória abre antes de o portal acabar', () => {
    expect(PORTAL_MS).toBeLessThanOrEqual(1500);
    expect(PORTAL_PEAK_MS).toBeLessThan(PORTAL_MS);
  });

  it('o do site é GLSL ES 3.00 e o do app não usa diretivas', () => {
    expect(portalGlsl.startsWith('#version 300 es')).toBe(true);
    for (const banned of ['texture2D', 'gl_FragColor', 'pow('])
      expect(portalGlsl).not.toContain(banned);
    expect(portalSksl).not.toMatch(/^\s*#/m);
  });

  it('compila no Skia: abre com clarão no centro e termina transparente', async () => {
    const CanvasKit = await CanvasKitInit();
    let error = '';
    const effect = CanvasKit.RuntimeEffect.Make(portalSksl, (m) => (error += m));
    expect(error).toBe('');
    const [w, h] = [120, 160];
    const { count, stops } = paletteStops();
    const alphaAt = (progress: number) => {
      const uniforms = [progress, w, h, w / 2, h / 2, 0.5, count, ...stops.flat()];
      expect(effect!.getUniformFloatCount()).toBe(uniforms.length);
      const surface = CanvasKit.MakeSurface(w, h)!;
      surface.getCanvas().clear(CanvasKit.TRANSPARENT);
      const paint = new CanvasKit.Paint();
      paint.setShader(effect!.makeShader(uniforms));
      surface.getCanvas().drawRect(CanvasKit.LTRBRect(0, 0, w, h), paint);
      const px = surface.getCanvas().readPixels(0, 0, {
        width: w,
        height: h,
        colorType: CanvasKit.ColorType.RGBA_8888,
        alphaType: CanvasKit.AlphaType.Premul,
        colorSpace: CanvasKit.ColorSpace.SRGB,
      })!;
      surface.delete();
      let max = 0;
      for (let i = 3; i < px.length; i += 4) max = Math.max(max, px[i]!);
      return { center: px[((h / 2) * w + w / 2) * 4 + 3]!, max };
    };
    expect(alphaAt(0.12).center).toBeGreaterThan(200);
    expect(alphaAt(0.999).max).toBeLessThan(10);
  }, 30_000);
});
