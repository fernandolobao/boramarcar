import CanvasKitInit from 'canvaskit-wasm';
import { describe, expect, it } from 'vitest';
import {
  AURA_MAX_STOPS,
  auraBackground,
  auraGlsl,
  auraSksl,
  auraStops,
  auraVertexGlsl,
} from './aura-shader';
import { deckFlow, DEFAULT_FLOW, normalizeFlow } from './flow';

describe('auraStops', () => {
  it('converte a paleta padrão em paradas rgb (0 a 1) + início, completando até o máximo', () => {
    const { count, stops } = auraStops();
    expect(count).toBe(DEFAULT_FLOW.length);
    expect(stops).toHaveLength(AURA_MAX_STOPS);
    expect(stops[0]).toEqual([0xe0 / 255, 0x4a / 255, 0x44 / 255, 0]);
    for (const stop of stops) for (const v of stop) expect(v).toBeGreaterThanOrEqual(0);
    for (const stop of stops) for (const v of stop) expect(v).toBeLessThanOrEqual(1);
    // As sobras repetem a última parada (ficam fora de `count`).
    expect(stops.at(-1)).toEqual(stops[count - 1]);
  });

  it('segue os inícios do normalizeFlow, em ordem', () => {
    const flow = deckFlow(['W', 'U', 'B']);
    const { count, stops } = auraStops(flow);
    const at = normalizeFlow(flow).map((s) => s.at);
    expect(stops.slice(0, count).map((s) => s[3])).toEqual(at);
  });

  it('nunca passa do máximo de paradas do shader', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      color: `#${(i * 12).toString(16).padStart(2, '0')}2040`,
      weight: 1,
    }));
    expect(auraStops(many).count).toBe(AURA_MAX_STOPS);
  });
});

describe('auraBackground', () => {
  it('lê #rrggbb e rgb(r, g, b)', () => {
    expect(auraBackground('#ff8000')).toEqual([1, 128 / 255, 0]);
    expect(auraBackground('rgb(11, 7, 22)')).toEqual([11 / 255, 7 / 255, 22 / 255]);
  });
});

describe('fontes do shader', () => {
  it('o do site é GLSL ES 3.00 (sem as funções do WebGL1) e o do app não usa diretivas', () => {
    expect(auraGlsl.startsWith('#version 300 es')).toBe(true);
    expect(auraVertexGlsl.startsWith('#version 300 es')).toBe(true);
    for (const banned of ['texture2D', 'gl_FragColor', 'pow(']) {
      expect(auraGlsl).not.toContain(banned);
    }
    expect(auraSksl).not.toMatch(/^\s*#/m);
    expect(auraSksl).toContain('half4 main(float2 fragCoord)');
  });

  it('o do app compila no Skia (CanvasKit) e desenha a faixa sobre o fundo', async () => {
    const CanvasKit = await CanvasKitInit();
    let error = '';
    const effect = CanvasKit.RuntimeEffect.Make(auraSksl, (message) => (error += message));
    expect(error).toBe('');
    expect(effect).not.toBeNull();

    const width = 200;
    const height = 400;
    const { count, stops } = auraStops();
    const bg = auraBackground('#0b0716');
    // Ordem de declaração dos uniforms no shader.
    const uniforms = [120, 0, 1e6, 1, 1, width, height, ...bg, count, ...stops.flat()];
    expect(effect!.getUniformFloatCount()).toBe(uniforms.length);
    const surface = CanvasKit.MakeSurface(width, height)!;
    const paint = new CanvasKit.Paint();
    paint.setShader(effect!.makeShader(uniforms));
    surface.getCanvas().drawRect(CanvasKit.LTRBRect(0, 0, width, height), paint);
    const pixels = surface.getCanvas().readPixels(0, 0, {
      width,
      height,
      colorType: CanvasKit.ColorType.RGBA_8888,
      alphaType: CanvasKit.AlphaType.Unpremul,
      colorSpace: CanvasKit.ColorSpace.SRGB,
    })!;
    // Opaco e com luz: algum pixel bem mais claro que o fundo (a faixa).
    let brightest = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      expect(pixels[i + 3]).toBe(255);
      brightest = Math.max(brightest, pixels[i]! + pixels[i + 1]! + pixels[i + 2]!);
    }
    expect(brightest).toBeGreaterThan(300);
    surface.delete();
  }, 30_000);
});
