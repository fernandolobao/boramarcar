import { AURA_HUE, auraHue } from './aura-shader';
import { fullscreenVertexGlsl, glslHeader, noiseGlsl, paletteGlsl } from './shader-kit';

/**
 * Orbe de mana: uma bola de cristal com uma nebulosa de mana dentro, que mostra o estado do que
 * está acontecendo (ocioso, trabalhando, pronto, erro). Um shader só, no site (WebGL2) e no app
 * (Skia), desenhado num quadrado de `uSize` pixels lógicos com fundo transparente (cor
 * pré-multiplicada). A esfera ocupa o miolo; em volta fica o halo.
 *
 * O estado chega como três números, animados fora do shader com os tempos de `ORB_MOTION`:
 * `uEnergy` (0 parado, 1 canalizando: a nebulosa gira em vórtice e o núcleo pulsa), `uFlash`
 * (o clarão de "pronto", de 1 a 0) e `uError` (0 a 1: a nebulosa vira brasa).
 */

export type OrbState = 'idle' | 'working' | 'done' | 'error';

/** Alvo de cada estado: energia, erro e se dispara o clarão ao entrar nele. */
export const ORB_STATES: Record<OrbState, { energy: number; error: number; flash: boolean }> = {
  idle: { energy: 0.15, error: 0, flash: false },
  working: { energy: 1, error: 0, flash: false },
  done: { energy: 0.3, error: 0, flash: true },
  error: { energy: 0.25, error: 1, flash: false },
};

/**
 * Tempos do orbe em milissegundos (os mesmos no site e no app): a troca de estado anda em
 * `ease`; o clarão acende em `flashIn` e apaga em `flashOut`.
 */
export const ORB_MOTION = { ease: 450, flashIn: 90, flashOut: 900 } as const;

/**
 * Um passo da troca de estado: aproxima `current` de `target` em `dt` ms, de forma suave
 * (exponencial), chegando a ~95% em `ORB_MOTION.ease`.
 */
export function orbApproach(current: number, target: number, dt: number) {
  return target + (current - target) * Math.exp((-3 * dt) / ORB_MOTION.ease);
}

/** Intensidade do clarão `ms` depois de entrar em "pronto": acende rápido e apaga devagar. */
export function orbFlash(ms: number) {
  if (ms < 0) return 0;
  if (ms < ORB_MOTION.flashIn) return ms / ORB_MOTION.flashIn;
  const out = (ms - ORB_MOTION.flashIn) / ORB_MOTION.flashOut;
  return out >= 1 ? 0 : (1 - out) * (1 - out);
}

/**
 * Faixa da paleta que o orbe usa: começa em `uHue` e cobre `uSpread` (1 = a paleta inteira, o
 * padrão das esperas). O orbe da marca segue a aura: só as cores que ela mostra na tela.
 */
export const ORB_FULL_PALETTE = { hue: 0, spread: 1 } as const;

/** Largura da faixa do orbe da marca: a da aura numa tela, com um pouco de folga. */
export const ORB_AURA_SPREAD = AURA_HUE.perScreen + 0.05;

/**
 * Início da faixa do orbe da marca para a aura que está na tela: rolagem `scrollY`, janela de
 * `viewportH` e o relógio da aura `time` (segundos). O meio da faixa do orbe fica no meio da tela.
 */
export function orbAuraHue(scrollY: number, viewportH: number, time: number) {
  return auraHue(scrollY, viewportH, time) - (ORB_AURA_SPREAD - AURA_HUE.perScreen) / 2;
}

/** Tempo (ms) para o orbe chegar a ~95% de uma cor nova (a aura mudou de página ou de paleta). */
export const ORB_HUE_EASE = 1200;

/**
 * Um passo da troca de cor: aproxima `current` de `target` em `dt` ms pelo caminho mais curto na
 * paleta (ela dá a volta), sem saltos. Devolve um valor contínuo (não preso entre 0 e 1).
 */
export function orbHueApproach(current: number, target: number, dt: number) {
  let delta = (target - current) % 1;
  if (delta > 0.5) delta -= 1;
  if (delta < -0.5) delta += 1;
  const k = Math.exp((-3 * dt) / ORB_HUE_EASE);
  const next = target - delta * k;
  // Perto o bastante: assume o alvo (o próximo passo segue a aura sem atraso nenhum).
  return Math.abs(delta * k) < 1e-4 ? target : next;
}

/** Fração do lado do quadrado ocupada pelo diâmetro da esfera (o resto é o halo). */
export const ORB_SPHERE = 0.74;

const core = /* glsl */ `
uniform float uTime;
uniform float uSize;
uniform float uEnergy;
uniform float uFlash;
uniform float uError;
uniform float uHue;
uniform float uSpread;
${paletteGlsl}
${noiseGlsl}

// Cor na posição x da faixa do orbe. Com a paleta inteira (uSpread 1), dá a volta; numa faixa
// estreita (as cores da aura), x vai e volta entre as pontas, sem pular de uma para a outra.
float3 tone(float x) {
  float f = uSpread > 0.999 ? x : 1.0 - abs(1.0 - 2.0 * fract(x * 0.5));
  return pal(uHue + f * uSpread);
}

float2 rot(float2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return float2(c * p.x - s * p.y, s * p.x + c * p.y);
}

// Brasa: o que era luz vira vermelho e laranja (estado de erro).
float3 ember(float3 c) {
  float lum = dot(c, float3(0.3, 0.59, 0.11));
  return float3(lum * 1.25 + 0.05, lum * 0.42, lum * 0.3);
}

float4 orb(float2 px) {
  float t = uTime;
  float hs = uSize * 0.5;
  float radius = hs * ${ORB_SPHERE.toFixed(2)};
  float2 p = (px - float2(hs)) / radius;
  float r = length(p);
  float spin = t * (0.12 + 0.75 * uEnergy);
  float3 tint = tone(t * 0.015);

  // Fora da esfera: halo que respira (mais forte canalizando) e o anel do clarão.
  if (r > 1.0) {
    float edge = (hs / radius) - 1.0;
    float fade = 1.0 - smoothstep(edge * 0.55, edge, r - 1.0);
    float breathe = 0.85 + 0.15 * sin(t * (1.2 + 2.2 * uEnergy));
    float glow = exp(-(r - 1.0) * 7.0) * (0.18 + 0.4 * uEnergy) * breathe;
    float ring = uFlash * exp(-sq((r - 1.0 - (1.0 - uFlash) * edge * 0.8) / 0.045));
    float3 gc = mix(tint, ember(tint) * 1.6, uError);
    float a = clamp((glow + ring) * fade, 0.0, 1.0);
    return float4(mix(gc, float3(1.0, 0.96, 0.85), ring) * a, a);
  }

  float z = sqrt(1.0 - r * r);
  float3 n = float3(p, z);

  // Dentro: a nebulosa vista pela lente do vidro (mais aumentada no meio), girando mais rápido
  // perto do centro quando canaliza (vórtice).
  float2 q = rot(p * (0.75 + 0.35 * (1.0 - z)), spin + (1.0 - r) * 2.2 * uEnergy);
  float n1 = fbm(q * 2.1 + float2(t * 0.05, -t * 0.03));
  float n2 = fbm(q * 3.4 - float2(n1 * 1.6, t * 0.04 + n1));
  float cloud = smoothstep(0.24, 0.8, n2);
  float3 c = float3(0.035, 0.025, 0.08);
  c += tone(n1 * 0.7 + t * 0.02) * cloud * (0.78 + 0.5 * uEnergy);
  c += tone(n2 * 0.5 + 0.5) * smoothstep(0.55, 0.95, n1) * 0.35;

  // Núcleo: a mana sendo canalizada pulsa no centro.
  float pulse = 0.75 + 0.25 * sin(t * 4.5);
  float coreGlow = exp(-r * r * (7.0 - 3.5 * uEnergy)) * (0.12 + 0.88 * uEnergy * pulse);
  c += (tone(t * 0.04) * 0.8 + float3(0.35)) * coreGlow;

  // Estrelas presas no vidro, piscando.
  float2 grid = q * 13.0;
  float2 cell = floor(grid);
  float2 f = fract(grid) - 0.5;
  float h = hash2(cell);
  float star = step(0.9, h) * exp(-dot(f, f) * 70.0) * (0.55 + 0.45 * sin(t * 2.3 + h * 40.0));
  c += float3(star * 0.9);

  c = mix(c, ember(c), uError * 0.9);

  // Vidro: borda iridescente (Fresnel), um reflexo no alto à esquerda e o clarão de "pronto".
  float fres = (1.0 - z) * (1.0 - z) * (1.0 - z);
  float ang = atan(p.y, p.x);
  float3 irid = 0.5 + 0.5 * cos(TAU * (fres * 1.4 + ang * 0.16 + t * 0.08 + float3(0.0, 0.33, 0.67)));
  c += mix(irid, ember(irid) * 1.4, uError) * fres * 0.75 + float3(fres * 0.2);
  float3 light = normalize(float3(-0.5, -0.62, 0.6));
  float spec = max(dot(n, light), 0.0);
  spec = spec * spec;
  spec = spec * spec;
  spec = spec * spec;
  spec = spec * spec;
  c += float3(spec * spec * 0.85);
  c += uFlash * float3(1.0, 0.95, 0.82) * (0.7 - 0.45 * r);

  // Borda suave (antisserrilhado de ~1,5 px).
  float a = 1.0 - smoothstep(1.0 - 1.5 / radius, 1.0, r);
  c = clamp(c, 0.0, 1.0);
  return float4(c * a, a);
}
`;

/** Fragment shader do site (WebGL2): `uDpr` e a altura do canvas convertem a coordenada. */
export const orbGlsl = `${glslHeader}${core}
uniform float uDpr;
out vec4 fragColor;
void main() {
  fragColor = orb(float2(gl_FragCoord.x, uSize * uDpr - gl_FragCoord.y) / uDpr);
}
`;

export const orbVertexGlsl = fullscreenVertexGlsl;

/** Shader do app (SkSL): a coordenada já vem em dp, com a origem no alto. */
export const orbSksl = `${core}
half4 main(float2 fragCoord) {
  return half4(orb(fragCoord));
}
`;
