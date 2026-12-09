'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, Noise } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DataTexture, LinearFilter, RepeatWrapping, RGBAFormat, type ShaderMaterial } from 'three';
import { sampleFlow, type normalizeFlow } from '@boramarcar/tokens/flow';

type Palette = ReturnType<typeof normalizeFlow>;

/**
 * Aura em WebGL (protótipo): um véu de luz que gira ao longo da faixa do fluxo de mana, desenhado
 * num shader na GPU. Onde o véu fica de lado a luz se concentra e acende (como as dobras de uma
 * aurora); filamentos de ruído correm pelo fluxo, a borda brilha e a luz se espalha em volta.
 * No tema escuro, o que passa do branco ganha Bloom de verdade; no claro, vira tinta luminosa.
 * A faixa é definida em coordenadas da página (como no canvas 2D): o shader recebe a rolagem e
 * desenha só o trecho à vista. Opaca, com a cor de fundo da página.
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
  const int SPARKS = 24;

  float hash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 pal(float h) { return texture2D(uPalette, vec2(fract(h), 0.5)).rgb; }

  // Ruído suave (valor) e fbm de 3 oitavas: os filamentos de luz que correm pela faixa.
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
      mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  // Forma da faixa (a mesma do canvas 2D): centro, vaivém e largura, mais larga no celular.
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

  void main() {
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
    float w = uRes.x / uDpr;
    float h = uRes.y / uDpr;
    float t = uTime;
    float y = px.y + uScroll;
    if (y > uPage + 40.0) { gl_FragColor = vec4(uBg, 1.0); return; }

    float ax = axisX(y, w, h, t);
    float slope = (axisX(y + 4.0, w, h, t) - axisX(y - 4.0, w, h, t)) / 8.0;
    float d = (px.x - ax) * inversesqrt(1.0 + slope * slope);
    float halfW = ribbonWidth(y, w, h, t) * 0.5;
    float tw = twist(y, h, t);

    // Um véu de luz que gira em torno do eixo. Visto de frente ele é largo e tênue; de lado, a
    // mesma luz se concentra numa dobra estreita e acende (como as dobras de uma aurora).
    float c = cos(tw);
    float ac = max(abs(c), 0.07);
    float extent = halfW * ac;
    float u = d / extent;
    float us = clamp(u, -1.0, 1.0);
    // Posição no véu: o sinal troca quando ele passa de lado (vira). Perto da dobra as duas faces
    // se sobrepõem, então cor e borda vão para a média; sem isso a troca vira um corte reto.
    float uu = us * sign(c);
    float face = smoothstep(0.0, 0.45, abs(c));
    float hue = y / h * 0.25 + t * 0.01;
    vec3 col = mix(
      (pal(hue - 0.3) + pal(hue) + pal(hue + 0.3)) / 3.0,
      pal(uu * 0.35 + hue),
      face
    );
    float inside = 1.0 - smoothstep(0.8, 1.08, abs(u));
    float density = min(0.16 / ac, 2.2);

    // Filamentos esticados ao longo do fluxo, andando devagar.
    float fil = fbm(vec2(us * 2.6 + 0.4 * sin(y / 240.0 + t * 0.2), y / (h * 0.22) - t * 0.12));
    fil = 0.35 + 1.1 * fil * fil;
    // Bordas acesas do véu (a luz atravessa mais "pano" na beirada): uma forte, a outra leve.
    float rimA = exp(-pow((uu - 0.9) / 0.07, 2.0));
    float rimB = exp(-pow((uu + 0.9) / 0.1, 2.0));
    float rim = mix((rimA + rimB) * 0.6, rimA * 1.1 + rimB * 0.25, face);
    vec3 light = col * inside * (density * fil + rim * fil);

    // Brilho espalhado em volta (cai devagar, como luz na névoa), maior onde a dobra acende.
    float outside = max(abs(d) - extent, 0.0);
    float reach = 14.0 + 50.0 * ac;
    light += col * (0.16 + 0.3 * density) / (1.0 + pow(outside / reach, 2.0)) * 0.35;
    // Névoa larga, quase sem cor de tão suave.
    light += pal(y / h * 0.25 + t * 0.01) * exp(-pow(d / (halfW * 1.6), 2.0)) * 0.06;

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
      vec2 sp = vec2(axisX(sy, w, h, t) + soff, sy - uScroll);
      float r = 2.5 + 4.5 * hash(fi + 9.0);
      float dist = length(px - sp);
      if (dist > r * 10.0) continue;
      float twinkle = 0.45 + 0.55 * sin(t * (1.2 + hash(fi + 2.0) * 1.6) + fi);
      twinkle *= twinkle;
      float core = exp(-(dist * dist) / (r * r));
      float halo = 1.0 / (1.0 + pow(dist / r, 2.0)) * 0.12;
      vec3 sc = mix(pal(sy / h * 0.25 + su * 0.35 + t * 0.01), vec3(1.0), core * 0.6);
      light += sc * (core + halo) * twinkle * ending(sy, h) * 1.4;
    }

    light *= ending(y, h);
    // Exposição: a luz satura com suavidade e o que é muito forte puxa para o branco.
    vec3 mapped = 1.0 - exp(-light * mix(1.4, 2.0, uDark));
    vec3 color;
    if (uDark > 0.5) {
      // O que passa do ponto vai além do 1 e é o que o Bloom espalha.
      color = uBg + mapped + max(light - 0.9, 0.0) * 0.5;
    } else {
      // Tema claro: tinta luminosa sobre o papel.
      float peak = max(mapped.r, max(mapped.g, mapped.b));
      vec3 ink = mapped / max(0.0001, peak);
      color = mix(uBg, ink * 0.88, clamp(peak * 1.6, 0.0, 1.0) * 0.9);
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
          luminanceThreshold={dark ? 0.45 : 1.5}
          luminanceSmoothing={0.2}
          intensity={dark ? 0.9 : 0}
          radius={0.85}
        />
        {/* Grão leve (tira o degradê em faixas); no claro ele suja o papel, então fica só no escuro. */}
        <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={dark ? 0.15 : 0} />
      </EffectComposer>
    </Canvas>
  );
}
