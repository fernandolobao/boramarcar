import { fullscreenVertexGlsl, glslHeader, noiseGlsl, paletteGlsl } from './shader-kit';

/**
 * Portal: o momento de pico (começar a partida, vencer). Molduras de carta (cantos chanfrados)
 * vêm do fundo na direção de quem vê, como um túnel, e faíscas nas cores da paleta saem do
 * ponto de origem, crescendo e se esticando ao se aproximar; um clarão abre no começo. Um shader
 * só, no site (WebGL2) e no app (Skia), sobre a tela (fundo transparente, cor pré-multiplicada).
 *
 * `uProgress` vai de 0 a 1 em `PORTAL_MS`; `uOrigin` é o ponto de onde o portal se abre (pixels
 * lógicos); `uSeed` muda o desenho a cada vez.
 */

/** Duração do portal (ms; site e app). Não bloqueia nada. */
export const PORTAL_MS = 1200;

/** Depois da vitória, o menu de encerrar abre quando o portal passa do pico (ms). */
export const PORTAL_PEAK_MS = 850;

const core = /* glsl */ `
uniform float uProgress;
uniform float2 uSize;
uniform float2 uOrigin;
uniform float uSeed;
${paletteGlsl}
${noiseGlsl}

const int FRAMES = 6;
const int SPARKS = 70;

// Distância à borda de uma carta de cantos chanfrados (meia-largura e meia-altura em hs).
float cardEdge(float2 d, float2 hs, float cut) {
  float2 q = abs(d) - hs;
  float box = length(max(q, float2(0.0))) + min(max(q.x, q.y), 0.0);
  float corner = (abs(d.x) + abs(d.y) - (hs.x + hs.y - cut)) * 0.7071;
  return max(box, corner);
}

float4 portal(float2 px) {
  float p = uProgress;
  float env = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.68, 1.0, p));
  float m = min(uSize.x, uSize.y);
  float2 d = px - uOrigin;
  float3 col = float3(0.0);

  // Túnel: molduras de carta que vêm do fundo (crescem) e somem perto de quem vê.
  float ang = atan(d.y, d.x);
  for (int k = 0; k < FRAMES; k++) {
    float fk = float(k);
    float z = fract(fk / float(FRAMES) + p * 0.9);
    float s = (0.05 + z * z * 1.5) * m;
    float2 hs = float2(s * 0.716, s);
    float edge = abs(cardEdge(d, hs, s * 0.14));
    float w = 0.6 + 2.2 * z;
    float stroke = 1.0 - smoothstep(w, w + 1.2, edge);
    // Pontilhado ao longo da moldura.
    float dots = 0.35 + 0.65 * step(0.45, fract(ang / TAU * (36.0 + fk * 6.0)));
    float fade = sin(PI * z) * env;
    col += pal(fk * 0.17 + uSeed) * stroke * dots * fade * 0.9;
  }

  // Faíscas que saem da origem e se esticam ao se aproximar.
  for (int i = 0; i < SPARKS; i++) {
    float fi = float(i) + uSeed * 13.0;
    float delay = hash(fi + 1.0) * 0.32;
    float t = clamp((p - delay) / 0.62, 0.0, 1.0);
    if (t <= 0.0 || t >= 1.0) continue;
    float th = hash(fi) * TAU;
    float2 dir = float2(cos(th), sin(th));
    float reach = t * t * (0.45 + 0.75 * hash(fi + 2.0)) * m;
    float2 head = dir * reach;
    float len = 4.0 + 34.0 * t;
    float w = 0.8 + 3.2 * t;
    float2 v = d - head;
    float along = clamp(dot(v, -dir), 0.0, len);
    float dist = length(v + dir * along);
    if (dist > w * 4.0) continue;
    float core = exp(-(dist * dist) / (w * w));
    float bright = (1.0 - t) * (0.55 + 0.45 * hash(fi + 3.0)) * (1.0 - 0.7 * along / len);
    col += mix(pal(hash(fi + 4.0)), float3(1.0), core * 0.45) * core * bright * 1.5;
  }

  // Clarão na abertura.
  float r2 = dot(d, d) / (m * m * 0.012);
  col += float3(1.0, 0.95, 0.85) * exp(-r2) * smoothstep(0.0, 0.05, p) * (1.0 - smoothstep(0.05, 0.4, p));

  col = clamp(col, 0.0, 1.0);
  // Véu escuro enquanto o portal está aberto (as luzes da sala baixam), mais forte em volta da
  // origem: a luz aparece até sobre as áreas coloridas da mesa.
  float veil = 0.45 * env * (0.55 + 0.45 * exp(-dot(d, d) / (m * m * 0.35)));
  float light = max(col.r, max(col.g, col.b));
  return float4(col, light + veil * (1.0 - light));
}
`;

/** Fragment shader do site (WebGL2): `uDpr` converte a coordenada (origem no alto). */
export const portalGlsl = `${glslHeader}${core}
uniform float uDpr;
out vec4 fragColor;
void main() {
  fragColor = portal(float2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr);
}
`;

export const portalVertexGlsl = fullscreenVertexGlsl;

/** Shader do app (SkSL). */
export const portalSksl = `${core}
half4 main(float2 fragCoord) {
  return half4(portal(fragCoord));
}
`;
