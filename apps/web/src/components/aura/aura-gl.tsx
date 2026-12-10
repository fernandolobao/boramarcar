'use client';

import {
  auraBackground,
  auraGlsl,
  auraStops,
  auraVertexGlsl,
} from '@boramarcar/tokens/aura-shader';
import type { FlowStop } from '@boramarcar/tokens/flow';
import { useEffect, useRef } from 'react';

/**
 * Aura em WebGL2: o véu de luz do fluxo de mana, desenhado pelo shader compartilhado com o app
 * (`@boramarcar/tokens/aura-shader`; no app ele roda no Skia). Um triângulo que cobre a tela e um
 * fragment shader, sem biblioteca: quadros sob demanda (~30 por segundo, parado com a aba
 * escondida), resolução até 1,5× e GPU de baixo consumo. Se o contexto se perder, avisa
 * (`onFail`) para o fluxo voltar à aura clássica.
 */

const UNIFORMS = [
  'uTime',
  'uScroll',
  'uPage',
  'uDark',
  'uMobile',
  'uSize',
  'uBg',
  'uStopCount',
  'uStops',
  'uDpr',
] as const;
type Uniform = (typeof UNIFORMS)[number];

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('[aura] shader', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function program(gl: WebGL2RenderingContext) {
  const vertex = compile(gl, gl.VERTEX_SHADER, auraVertexGlsl);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, auraGlsl);
  if (!vertex || !fragment) return null;
  const linked = gl.createProgram();
  gl.attachShader(linked, vertex);
  gl.attachShader(linked, fragment);
  gl.linkProgram(linked);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(linked, gl.LINK_STATUS)) {
    console.error('[aura] link', gl.getProgramInfoLog(linked));
    return null;
  }
  return linked;
}

/** Cor de fundo da página (`--color-canvas` aplicado no body). */
const pageBackground = () => auraBackground(getComputedStyle(document.body).backgroundColor);

export default function AuraGL({
  stops,
  dark,
  still,
  onFail,
}: {
  stops: FlowStop[];
  dark: boolean;
  /** "Reduzir movimento": um quadro parado (acompanha só a rolagem). */
  still: boolean;
  onFail: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Valores que mudam sem recriar o contexto (lidos a cada quadro).
  const live = useRef({ stops, dark, still });
  const redraw = useRef<() => void>(() => {});

  useEffect(() => {
    live.current = { stops, dark, still };
    redraw.current();
  }, [stops, dark, still]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (!canvas || !gl) return onFail();
    const prog = program(gl);
    if (!prog) return onFail();
    gl.useProgram(prog);
    const loc = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(prog, name)]),
    ) as Record<Uniform, WebGLUniformLocation | null>;

    // Começa num ponto qualquer do ciclo, para cada página não abrir igual.
    const offset = Math.random() * 600;
    const start = performance.now();
    let frame = 0;
    let last = 0;
    let lastPalette = '';
    let lastDark: boolean | null = null;

    const draw = () => {
      const { stops: currentStops, dark: isDark, still: isStill } = live.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      const key = JSON.stringify(currentStops);
      if (key !== lastPalette) {
        lastPalette = key;
        const { count, stops: flat } = auraStops(currentStops);
        gl.uniform1f(loc.uStopCount, count);
        gl.uniform4fv(loc.uStops, flat.flat());
      }
      if (isDark !== lastDark) {
        lastDark = isDark;
        gl.uniform1f(loc.uDark, isDark ? 1 : 0);
        gl.uniform3fv(loc.uBg, pageBackground());
      }
      gl.uniform1f(loc.uTime, offset + (isStill ? 0 : (performance.now() - start) / 1000));
      gl.uniform1f(loc.uScroll, window.scrollY);
      gl.uniform1f(loc.uPage, document.documentElement.scrollHeight);
      gl.uniform1f(loc.uMobile, w < 640 ? 1 : 0);
      gl.uniform2f(loc.uSize, w, h);
      gl.uniform1f(loc.uDpr, dpr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    // Um quadro no tique seguinte à rolagem (ou à troca de tema/paleta), sem esperar o relógio.
    let queued = false;
    const request = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        draw();
      });
    };
    redraw.current = () => {
      // Tema novo: relê a cor de fundo da página.
      lastDark = null;
      request();
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (document.hidden || live.current.still) return;
      if (now - last >= 33) {
        last = now;
        draw();
      }
    };
    draw();
    frame = requestAnimationFrame(loop);
    const lost = (event: Event) => {
      event.preventDefault();
      onFail();
    };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      cancelAnimationFrame(frame);
      redraw.current = () => {};
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      canvas.removeEventListener('webglcontextlost', lost);
      gl.deleteProgram(prog);
    };
    // O contexto vive enquanto o componente existir; o resto chega por `live`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={canvasRef} className="mana-flow" aria-hidden="true" />;
}
