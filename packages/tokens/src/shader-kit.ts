import { DEFAULT_FLOW, normalizeFlow, sampleFlow, type FlowStop } from './flow';

/**
 * Peças comuns dos shaders do ArcanaKin (aura, orbe…), escritos uma vez e usados no site (WebGL2,
 * GLSL ES 3.00) e no app (Skia, SkSL). Os trechos usam a sintaxe comum às duas linguagens: tipos
 * `float2/3/4` (o site os define com `#define`), sem texturas e sem diretivas. Cada shader só
 * embrulha a entrada (coordenada em pixels lógicos, origem no alto à esquerda) e a saída.
 */

/** Paradas de cor que os shaders aceitam (a paleta do fluxo tem no máximo isso). */
export const SHADER_MAX_STOPS = 12;

/** Cabeçalho do site: GLSL ES 3.00 com os nomes de tipo do SkSL. */
export const glslHeader = `#version 300 es
precision highp float;
#define float2 vec2
#define float3 vec3
#define float4 vec4
`;

/** Vertex shader do site: um triângulo que cobre a tela, sem buffers. */
export const fullscreenVertexGlsl = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

/** Paleta do fluxo (`uStops`, `uStopCount`) e `pal(h)`: a cor na posição h, dando a volta. */
export const paletteGlsl = /* glsl */ `
uniform float uStopCount;
uniform float4 uStops[12];

// Cor do fluxo na posição h (0 a 1, dá a volta): as paradas são rgb + início (a).
float3 pal(float h) {
  float x = fract(h);
  float4 prev = uStops[0];
  float3 col = prev.rgb;
  for (int i = 1; i < 12; i++) {
    if (float(i) >= uStopCount) break;
    float4 s = uStops[i];
    if (x >= prev.a && x < s.a) col = mix(prev.rgb, s.rgb, (x - prev.a) / max(0.000001, s.a - prev.a));
    prev = s;
  }
  if (x >= prev.a) col = mix(prev.rgb, uStops[0].rgb, (x - prev.a) / max(0.000001, 1.0 - prev.a));
  return col;
}
`;

/** Constantes, hashes, ruído de valor, fbm de 3 oitavas e `sq` (quadrado, no lugar de `pow`). */
export const noiseGlsl = /* glsl */ `
const float PI = 3.14159265;
const float TAU = 6.28318531;

float hash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float hash2(float2 p) { return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }

float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + float2(1.0, 0.0)), f.x),
    mix(hash2(i + float2(0.0, 1.0)), hash2(i + float2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm(float2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.03 + float2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
float sq(float x) { return x * x; }
`;

const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16) / 255;

/**
 * Paradas da paleta para o uniform `uStops` (rgb de 0 a 1 + início), sempre com 12 entradas
 * (as que sobram repetem a última e ficam fora de `uStopCount`).
 */
export function paletteStops(stops: readonly FlowStop[] = DEFAULT_FLOW) {
  const normalized = normalizeFlow(stops).slice(0, SHADER_MAX_STOPS);
  const list = normalized.map(
    (s) => [channel(s.color, 1), channel(s.color, 3), channel(s.color, 5), s.at] as const,
  );
  const padded = Array.from({ length: SHADER_MAX_STOPS }, (_, i) => [...(list[i] ?? list.at(-1)!)]);
  return { count: list.length, stops: padded as [number, number, number, number][] };
}

/** Uma parada do uniform `uStops`: rgb de 0 a 1 e o início (0 a 1). */
export type ShaderStop = [number, number, number, number];

/**
 * A paleta reamostrada em `SHADER_MAX_STOPS` pontos iguais (`count` é sempre o máximo). Duas
 * paletas assim se misturam ponto a ponto (`mixShaderStops`): a troca de cores fica suave.
 */
export function evenPaletteStops(stops: readonly FlowStop[] = DEFAULT_FLOW): ShaderStop[] {
  const normalized = normalizeFlow(stops);
  return Array.from({ length: SHADER_MAX_STOPS }, (_, i) => {
    const at = i / SHADER_MAX_STOPS;
    const [r, g, b] = sampleFlow(normalized, at);
    return [r / 255, g / 255, b / 255, at];
  });
}

/** Mistura duas paletas de `evenPaletteStops`: `k` 0 é `a`, 1 é `b`. */
export function mixShaderStops(a: readonly ShaderStop[], b: readonly ShaderStop[], k: number) {
  return a.map(
    (s, i) => [0, 1, 2].map((j) => s[j]! + (b[i]![j]! - s[j]!) * k).concat(s[3]) as ShaderStop,
  );
}

/** Cor `#rrggbb` (ou `rgb(r, g, b)`) para um uniform `float3`, de 0 a 1. */
export function shaderColor(color: string): [number, number, number] {
  if (color.startsWith('#')) return [channel(color, 1), channel(color, 3), channel(color, 5)];
  const [r = 0, g = 0, b = 0] = (color.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  return [r / 255, g / 255, b / 255];
}
