import {
  fullscreenVertexGlsl,
  glslHeader,
  noiseGlsl,
  paletteGlsl,
  paletteStops,
  SHADER_MAX_STOPS,
  shaderColor,
} from './shader-kit';

/**
 * Shader da aura (véu de luz do fluxo de mana), escrito uma vez e usado no site (WebGL2) e no app
 * (Skia). O núcleo usa a sintaxe comum às duas linguagens (tipos `float2/3/4`, sem texturas e sem
 * `#define`); cada lado só embrulha a entrada e a saída. Assim o desenho é o mesmo nos dois.
 *
 * Coordenadas em pixels lógicos (CSS no site, dp no app), com a origem no alto à esquerda. A faixa
 * vive em coordenadas da página: `uScroll` é a rolagem e `uPage` a altura total (no app, sem rolagem
 * ligada, a página é infinita).
 */

/** Paradas de cor que o shader aceita (a paleta do fluxo tem no máximo isso). */
export const AURA_MAX_STOPS = SHADER_MAX_STOPS;

/**
 * Onde a aura está na paleta: a cor anda `perScreen` a cada altura de tela descendo a página e
 * `perSecond` por segundo. O orbe da marca usa isso para pintar as mesmas cores (ver `auraHue`).
 */
export const AURA_HUE = { perScreen: 0.25, perSecond: 0.01 } as const;

/**
 * Posição na paleta (sem dar a volta) da aura na altura `pageY` da página, numa janela de
 * `viewportH` de altura, no instante `time` (segundos do relógio da aura). Na tela inteira, a
 * aura vai de `auraHue(rolagem)` até `+ AURA_HUE.perScreen` (mais o espalhamento das dobras).
 */
export function auraHue(pageY: number, viewportH: number, time: number) {
  return (pageY / Math.max(1, viewportH)) * AURA_HUE.perScreen + time * AURA_HUE.perSecond;
}

const core = /* glsl */ `
uniform float uTime;
uniform float uScroll;
uniform float uPage;
uniform float uDark;
uniform float uMobile;
uniform float2 uSize;
uniform float3 uBg;
${paletteGlsl}
${noiseGlsl}
const int SPARKS = 24;

// Forma da faixa: centro, vaivém e largura (mais larga em telas estreitas).
float amplitude() { return mix(0.41, 0.47, uMobile); }
float minWidth() { return mix(0.06, 0.10, uMobile); }
float maxWidth() { return mix(0.24, 0.38, uMobile); }

float axisX(float y, float w, float h, float t) {
  float period = max(900.0, h * 1.6);
  return w * (0.55 + amplitude() * cos(PI * y / period + 0.15 * sin(t * 0.1 + y / h)));
}
float ending(float y, float h) { return smoothstep(0.0, 1.0, (uPage - y) / (h * 0.7)); }
float ribbonWidth(float y, float w, float h, float t) {
  float k = 0.5 + 0.5 * cos(TAU * y / (h * 1.3) + t * 0.06);
  return w * (minWidth() + (maxWidth() - minWidth()) * k) * (1.0 + 0.7 * (1.0 - ending(y, h)));
}
float twist(float y, float h, float t) {
  return TAU * 0.55 * y / h + 0.5 * sin(PI * y / (h * 1.2) + t * 0.08) + t * 0.16;
}

float4 aura(float2 px) {
  float w = uSize.x;
  float h = uSize.y;
  float t = uTime;
  float y = px.y + uScroll;
  if (y > uPage + 40.0) return float4(uBg, 1.0);

  float ax = axisX(y, w, h, t);
  float slope = (axisX(y + 4.0, w, h, t) - axisX(y - 4.0, w, h, t)) / 8.0;
  float d = (px.x - ax) * inversesqrt(1.0 + slope * slope);
  float halfW = ribbonWidth(y, w, h, t) * 0.5;
  float tw = twist(y, h, t);

  // Um véu de luz que gira em torno do eixo. De frente é largo e tênue; de lado, a mesma luz se
  // concentra numa dobra estreita e acende (como as dobras de uma aurora).
  float c = cos(tw);
  float ac = max(abs(c), 0.07);
  float extent = halfW * ac;
  float u = d / extent;
  float us = clamp(u, -1.0, 1.0);
  // O sinal troca quando o véu vira; perto da dobra as duas faces se sobrepõem, então cor e borda
  // vão para a média (sem isso a troca vira um corte reto).
  float uu = us * sign(c);
  float face = smoothstep(0.0, 0.45, abs(c));
  float hue = y / h * ${AURA_HUE.perScreen.toFixed(2)} + t * ${AURA_HUE.perSecond.toFixed(2)};
  float3 col = mix((pal(hue - 0.3) + pal(hue) + pal(hue + 0.3)) / 3.0, pal(uu * 0.35 + hue), face);
  float inside = 1.0 - smoothstep(0.8, 1.08, abs(u));
  float density = min(0.16 / ac, 2.2);

  // Filamentos esticados ao longo do fluxo, andando devagar.
  float fil = fbm(float2(us * 2.6 + 0.4 * sin(y / 240.0 + t * 0.2), y / (h * 0.22) - t * 0.12));
  fil = 0.35 + 1.1 * fil * fil;
  // Bordas acesas do véu: uma forte, a outra leve.
  float rimA = exp(-sq((uu - 0.9) / 0.07));
  float rimB = exp(-sq((uu + 0.9) / 0.1));
  float rim = mix((rimA + rimB) * 0.6, rimA * 1.1 + rimB * 0.25, face);
  float3 light = col * inside * (density * fil + rim * fil);

  // Brilho espalhado em volta (cai devagar, como luz na névoa), maior onde a dobra acende. No
  // escuro, um segundo halo mais largo faz o papel do Bloom (a luz "vaza" para o fundo).
  float outside = max(abs(d) - extent, 0.0);
  float reach = 14.0 + 50.0 * ac;
  light += col * (0.16 + 0.3 * density) / (1.0 + sq(outside / reach)) * 0.35;
  light += col * density * uDark * 0.09 / (1.0 + sq(outside / (reach * 3.5)));
  // Névoa larga, quase sem cor de tão suave.
  light += pal(hue) * exp(-sq(d / (halfW * 1.6))) * 0.06;

  // Partículas de luz (bokeh): discos macios que sobem pela faixa, piscando.
  int sparks = uMobile > 0.5 ? 14 : SPARKS;
  float span = h * 1.4;
  for (int i = 0; i < SPARKS; i++) {
    if (i >= sparks) break;
    float fi = float(i);
    float speed = 14.0 + 24.0 * hash(fi + 11.0);
    float sy = uScroll - h * 0.2 + mod(hash(fi) * span - t * speed, span);
    float su = hash(fi + 5.0) * 2.0 - 1.0;
    float soff = su * ribbonWidth(sy, w, h, t) * 0.5 * cos(twist(sy, h, t));
    float2 sp = float2(axisX(sy, w, h, t) + soff, sy - uScroll);
    float r = 2.5 + 4.5 * hash(fi + 9.0);
    float dist = length(px - sp);
    if (dist > r * 14.0) continue;
    float twinkle = 0.45 + 0.55 * sin(t * (1.2 + hash(fi + 2.0) * 1.6) + fi);
    twinkle *= twinkle;
    float core = exp(-(dist * dist) / (r * r));
    float halo = (0.12 + 0.1 * uDark) / (1.0 + sq(dist / r));
    float3 sc = mix(pal(sy / h * ${AURA_HUE.perScreen.toFixed(2)} + su * 0.35 + t * ${AURA_HUE.perSecond.toFixed(2)}), float3(1.0), core * 0.6);
    light += sc * (core + halo) * twinkle * ending(sy, h) * 1.4;
  }

  light *= ending(y, h);
  // Exposição: a luz satura com suavidade e o que é muito forte puxa para o branco.
  float3 mapped = 1.0 - exp(-light * mix(1.4, 2.0, uDark));
  float3 color;
  if (uDark > 0.5) {
    color = uBg + mapped;
    // Grão leve (tira o degradê em faixas).
    color += (hash2(px + fract(t * 7.0) * 97.0) - 0.5) * 0.02;
  } else {
    // Tema claro: tinta luminosa sobre o papel.
    float peak = max(mapped.r, max(mapped.g, mapped.b));
    float3 ink = mapped / max(0.0001, peak);
    color = mix(uBg, ink * 0.88, clamp(peak * 1.6, 0.0, 1.0) * 0.9);
  }
  return float4(clamp(color, 0.0, 1.0), 1.0);
}
`;

/** Fragment shader do site (WebGL2 / GLSL ES 3.00): origem embaixo, convertida para o alto. */
export const auraGlsl = `${glslHeader}${core}
uniform float uDpr;
out vec4 fragColor;
void main() {
  fragColor = aura(float2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr);
}
`;

/** Vertex shader do site: um triângulo que cobre a tela, sem buffers. */
export const auraVertexGlsl = fullscreenVertexGlsl;

/** Shader do app (SkSL, Skia): a coordenada já vem em dp, com a origem no alto. */
export const auraSksl = `${core}
half4 main(float2 fragCoord) {
  return half4(aura(fragCoord));
}
`;

/** Paradas da paleta para o uniform `uStops` (ver `paletteStops`). */
export const auraStops = paletteStops;

/** Cor de fundo `#rrggbb` (ou `rgb(r, g, b)`) para o uniform `uBg`, de 0 a 1. */
export const auraBackground = shaderColor;
