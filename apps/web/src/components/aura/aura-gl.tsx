'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, Noise } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DataTexture, LinearFilter, RepeatWrapping, RGBAFormat, type ShaderMaterial } from 'three';
import { sampleFlow, type normalizeFlow } from '@boramarcar/tokens/flow';

type Palette = ReturnType<typeof normalizeFlow>;

/**
 * Aura em WebGL (protótipo): a mesma faixa de fios do fluxo de mana, desenhada num shader na GPU,
 * com brilho de verdade (Bloom com cores acima de 1, só no tema escuro) e um grão leve. A faixa é
 * definida em coordenadas da página (como no canvas 2D): o shader recebe a rolagem e desenha só o
 * trecho à vista. Opaca, com a cor de fundo da página (o fundo transparente cortaria o brilho).
 */

const vertexShader = /* glsl */ `
  void main() {
    // Plano de tela cheia, sem câmera.
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uScroll;
  uniform float uPage;
  uniform float uDpr;
  uniform float uDark;
  uniform float uMobile;
  uniform vec2 uRes;
  uniform vec3 uBg;
  uniform sampler2D uPalette;

  const float PI = 3.14159265;
  const float TAU = 6.28318531;
  const int STRANDS = 56;
  const int SPARKS = 36;

  float hash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
  vec3 pal(float h) { return texture2D(uPalette, vec2(fract(h), 0.5)).rgb; }

  // Forma da faixa (a mesma do canvas 2D): centro, vaivém e largura, mais larga no celular.
  float center() { return 0.55; }
  float amplitude() { return mix(0.41, 0.47, uMobile); }
  float minWidth() { return mix(0.06, 0.10, uMobile); }
  float maxWidth() { return mix(0.24, 0.38, uMobile); }

  float axisX(float y, float w, float h, float t) {
    float period = max(900.0, h * 1.6);
    return w * (center() + amplitude() * cos(PI * y / period + 0.15 * sin(t * 0.1 + y / h)));
  }
  float ending(float y, float h) { return smoothstep(0.0, 1.0, (uPage - y) / (h * 0.7)); }
  float ribbonWidth(float y, float w, float h, float t) {
    float k = 0.5 + 0.5 * cos(TAU * y / (h * 1.3) + t * 0.06);
    return w * (minWidth() + (maxWidth() - minWidth()) * k) * (1.0 + 0.7 * (1.0 - ending(y, h)));
  }
  float twist(float y, float h, float t) {
    return TAU * 0.55 * y / h + 0.5 * sin(PI * y / (h * 1.2) + t * 0.08) + t * 0.16;
  }

  void main() {
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
    float w = uRes.x / uDpr;
    float h = uRes.y / uDpr;
    float t = uTime;
    float y = px.y + uScroll;
    float fade = ending(y, h);
    if (y > uPage + 40.0) { gl_FragColor = vec4(uBg, 1.0); return; }

    float ax = axisX(y, w, h, t);
    // Correção da inclinação: distância perpendicular aproximada a partir da horizontal.
    float slope = (axisX(y + 4.0, w, h, t) - axisX(y - 4.0, w, h, t)) / 8.0;
    float perp = inversesqrt(1.0 + slope * slope);
    float d = (px.x - ax) * perp;
    float width = ribbonWidth(y, w, h, t);
    float tw = twist(y, h, t);

    vec3 light = vec3(0.0);
    // Brilho de fundo (volume): largo e suave.
    float hz = exp(-pow(d / (width * 0.45), 2.0));
    light += pal(y / h * 0.25 + t * 0.01) * hz * mix(0.10, 0.22, uDark);

    // Fios: cada um a uma distância do eixo; a torção (cos) dobra a faixa e junta os fios.
    int strands = uMobile > 0.5 ? 36 : STRANDS;
    for (int j = 0; j < STRANDS; j++) {
      if (j >= strands) break;
      float fj = float(j);
      float u = -1.0 + 2.0 * fj / float(strands - 1);
      float off = u * width * 0.5 * cos(tw + u * 0.3) + 2.0 * sin(y / 55.0 + fj * 0.37 + t * 0.5);
      float dist = abs(d - off * perp);
      bool ray = hash(fj) > 0.84;
      float thick = ray ? 1.0 : 0.55;
      float a = exp(-(dist * dist) / (thick * thick));
      if (a < 0.003) continue;
      float facing = 0.35 + 0.65 * abs(sin(tw + u * 0.5));
      vec3 c = pal(u * 0.45 + y / h * 0.25 + 0.1 * sin(tw) + t * 0.01);
      float k = facing * (ray ? 1.0 : 0.7) * (0.55 + 0.45 * abs(u));
      if (ray) {
        // Pulso de luz correndo pelo raio (passa do 1: é ele que brilha no Bloom).
        float phase = fract(y / (h * 1.4) - t * (0.05 + 0.04 * hash(fj + 7.0)) - hash(fj + 3.0));
        float g = smoothstep(0.08, 0.0, abs(phase - 0.5));
        c = mix(c, vec3(1.0), g * 0.85);
        k += g * mix(1.2, 3.0, uDark);
        // Halo do raio.
        light += c * exp(-(dist * dist) / 36.0) * 0.08;
      }
      light += c * a * k * 0.55;
    }

    // Fagulhas que sobem pela faixa, piscando (núcleo branco, que brilha no Bloom).
    int sparks = uMobile > 0.5 ? 20 : SPARKS;
    float span = h * 1.4;
    for (int i = 0; i < SPARKS; i++) {
      if (i >= sparks) break;
      float fi = float(i);
      float speed = 18.0 + 30.0 * hash(fi + 11.0);
      float sy = uScroll - h * 0.2 + mod(hash(fi) * span - t * speed, span);
      float u = hash(fi + 5.0) * 2.0 - 1.0;
      float soff = u * ribbonWidth(sy, w, h, t) * 0.5 * cos(twist(sy, h, t) + u * 0.3);
      vec2 sp = vec2(axisX(sy, w, h, t) + soff, sy - uScroll);
      float r = 2.0 + 4.0 * hash(fi + 9.0);
      float dist = length(px - sp);
      if (dist > r * 4.0) continue;
      float twinkle = 0.5 + 0.5 * sin(t * (1.5 + hash(fi + 2.0) * 2.0) + fi);
      float core = exp(-(dist * dist) / (r * r * 0.6));
      vec3 c = mix(pal(sy / h * 0.25 + u * 0.45 + t * 0.01), vec3(1.0), core);
      light += c * core * twinkle * ending(sy, h) * mix(0.9, 2.2, uDark);
    }

    light *= fade;
    vec3 color;
    if (uDark > 0.5) {
      // Tema escuro: luz somada ao fundo (o Bloom espalha o que passa do 1).
      color = uBg + light;
    } else {
      // Tema claro: tinta sobre o papel (somar luz num fundo claro some).
      float peak = max(light.r, max(light.g, light.b));
      float a = clamp(peak * 1.8, 0.0, 1.0);
      vec3 ink = light / max(0.0001, peak);
      color = mix(uBg, ink * 0.9, a * 0.9);
    }
    gl_FragColor = vec4(color, 1.0);
  }
`;

/** Paleta do fluxo numa textura de 256 cores (o shader lê pela "cor" de 0 a 1). */
function paletteTexture(palette: Palette) {
  const size = 256;
  const data = new Uint8Array(size * 4);
  for (let i = 0; i < size; i += 1) {
    const [r, g, b] = sampleFlow(palette, i / size);
    data.set([r, g, b, 255], i * 4);
  }
  const texture = new DataTexture(data, size, 1, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Cor de fundo da página (`--color-canvas` aplicado no body), de 0 a 1. */
function pageBackground(): [number, number, number] {
  const match = getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g);
  const [r, g, b] = (match ?? ['0', '0', '0']).map(Number);
  return [(r ?? 0) / 255, (g ?? 0) / 255, (b ?? 0) / 255];
}

/**
 * Grava valores nos uniforms do material. O R3F dá ao material uma cópia do objeto `uniforms`
 * passado como prop, então os valores vão sempre para a cópia dele, não para o original.
 */
function setUniforms(material: ShaderMaterial | null, values: Record<string, unknown>) {
  if (!material) return;
  for (const [name, value] of Object.entries(values)) {
    const uniform = material.uniforms[name];
    if (uniform) uniform.value = value;
  }
}

function Ribbon({
  palette,
  dark,
  offset,
  still,
}: {
  palette: Palette;
  dark: boolean;
  offset: number;
  still: boolean;
}) {
  const material = useRef<ShaderMaterial>(null);
  const { size, viewport, invalidate } = useThree();
  const texture = useMemo(() => paletteTexture(palette), [palette]);
  useEffect(() => () => texture.dispose(), [texture]);
  const uniforms = useMemo(
    () => ({
      uTime: { value: offset },
      uScroll: { value: 0 },
      uPage: { value: 1 },
      uDpr: { value: 1 },
      uDark: { value: 0 },
      uMobile: { value: 0 },
      uRes: { value: [1, 1] },
      uBg: { value: [0, 0, 0] },
      uPalette: { value: texture },
    }),
    // Uma vez (valores iniciais): os de cada quadro vão direto para o material, logo abaixo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    setUniforms(material.current, {
      uPalette: texture,
      uDark: dark ? 1 : 0,
      uBg: pageBackground(),
    });
    invalidate();
  }, [texture, dark, invalidate]);
  useFrame((state) => {
    const dpr = viewport.dpr;
    setUniforms(material.current, {
      uRes: [size.width * dpr, size.height * dpr],
      uDpr: dpr,
      uMobile: size.width < 640 ? 1 : 0,
      uScroll: window.scrollY,
      uPage: document.documentElement.scrollHeight,
      ...(still ? {} : { uTime: offset + state.clock.elapsedTime }),
    });
  });
  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

/** Pede quadros a ~30 por segundo (movimento lento) e no mesmo quadro da rolagem. */
function Clock({ still }: { still: boolean }) {
  const { invalidate } = useThree();
  useEffect(() => {
    let frame = 0;
    let last = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (document.hidden) return;
      if (now - last >= 33) {
        last = now;
        invalidate();
      }
    };
    if (!still) frame = requestAnimationFrame(loop);
    const onScroll = () => invalidate();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [still, invalidate]);
  return null;
}

export default function AuraGL({
  palette,
  dark,
  still,
}: {
  palette: Palette;
  dark: boolean;
  /** "Reduzir movimento": um quadro parado (acompanha só a rolagem). */
  still: boolean;
}) {
  // Começa num ponto qualquer do ciclo, para cada página não abrir igual.
  const [offset] = useState(() => Math.random() * 600);
  return (
    <Canvas
      className="mana-flow"
      aria-hidden="true"
      frameloop="demand"
      // As cores do shader já estão em sRGB: sem conversão nem tone mapping na saída.
      linear
      flat
      dpr={[1, 1.5]}
      gl={{ antialias: false, alpha: false, powerPreference: 'low-power', stencil: false }}
      style={{ position: 'fixed' }}
    >
      <Ribbon palette={palette} dark={dark} offset={offset} still={still} />
      <Clock still={still} />
      <EffectComposer multisampling={0}>
        {/* Só o que passa do 1 brilha: pulsos dos raios e núcleo das fagulhas. */}
        <Bloom
          mipmapBlur
          luminanceThreshold={dark ? 0.6 : 1.5}
          luminanceSmoothing={0.2}
          intensity={dark ? 1.15 : 0}
          radius={0.7}
        />
        {/* Grão leve (tira o degradê em faixas); no claro ele suja o papel, então fica só no escuro. */}
        <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={dark ? 0.15 : 0} />
      </EffectComposer>
    </Canvas>
  );
}
