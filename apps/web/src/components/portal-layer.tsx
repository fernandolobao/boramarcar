'use client';

import type { FlowStop } from '@boramarcar/tokens/flow';
import { PORTAL_MS, portalGlsl, portalVertexGlsl } from '@boramarcar/tokens/portal-shader';
import { paletteStops } from '@boramarcar/tokens/shader-kit';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { hasGpu } from '@/lib/gpu';
import { createProgram, uniformLocations } from '@/lib/webgl';

/** Pedido de portal: as cores (as das áreas dos jogadores, por exemplo) e o ponto de origem. */
export interface PortalRequest {
  colors: string[];
  /** Centro de onde o portal se abre (pixels da janela); sem ele, o centro da tela. */
  origin?: { x: number; y: number };
}

/*
 * O pedido fica guardado até uma camada (`PortalLayer`) terminar de desenhar: assim o portal toca
 * mesmo se a camada aparecer um instante depois (o tabuleiro monta depois do "Começar").
 */
let current: (PortalRequest & { id: number }) | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const done = (id: number) => {
  if (current?.id !== id) return;
  current = null;
  emit();
};

/** Quanto o canvas passa da janela em cada lado (px). */
const BLEED = 1;

/**
 * O portal vai tocar? Só com placa de vídeo e sem "reduzir movimento" (é enfeite: sem ele, nada
 * muda além da festa). Quem espera o portal para seguir (o menu da vitória) pergunta antes.
 */
export function portalPlays() {
  if (typeof window === 'undefined') return false;
  return hasGpu() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Abre o portal (o `PortalLayer` montado na tela desenha). Devolve se vai tocar. */
export function firePortal(request: PortalRequest) {
  if (!portalPlays()) return false;
  current = { ...request, id: Date.now() };
  emit();
  return true;
}

/** Centro de um elemento na janela (para o portal sair de lá). */
export function centerOf(el: Element | null) {
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

const UNIFORMS = [
  'uProgress',
  'uSize',
  'uOrigin',
  'uSeed',
  'uStopCount',
  'uStops',
  'uDpr',
] as const;

/**
 * Camada do portal (`@boramarcar/tokens/portal-shader`, o mesmo do app): sem receber toques e
 * escondida do leitor de tela, por `PORTAL_MS`; depois some. Monte-a dentro da camada que deve
 * ficar por baixo (o tabuleiro do modo mesa): por padrão ela cobre a janela (`fixed`).
 */
export function PortalLayer({ className = 'fixed z-[60]' }: { className?: string }) {
  const request = useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
  if (!request) return null;
  return (
    <PortalCanvas
      key={request.id}
      request={request}
      className={className}
      onDone={() => done(request.id)}
    />
  );
}

function PortalCanvas({
  request,
  className,
  onDone,
}: {
  request: PortalRequest;
  className: string;
  onDone: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
    });
    if (!canvas || !gl) return onDone();
    const prog = createProgram(gl, portalVertexGlsl, portalGlsl);
    if (!prog) return onDone();
    gl.useProgram(prog);
    const loc = uniformLocations(gl, prog, UNIFORMS);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    // O canvas passa 1 px de cada lado da janela (ver o `className` abaixo).
    const [w, h] = [window.innerWidth + 2 * BLEED, window.innerHeight + 2 * BLEED];
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const center = request.origin ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const origin = { x: center.x + BLEED, y: center.y + BLEED };
    const { count, stops } = paletteStops(
      request.colors.map((color): FlowStop => ({ color, weight: 1 })),
    );
    gl.uniform2f(loc.uSize, w, h);
    gl.uniform2f(loc.uOrigin, origin.x, origin.y);
    gl.uniform1f(loc.uSeed, Math.random());
    gl.uniform1f(loc.uStopCount, count);
    gl.uniform4fv(loc.uStops, stops.flat());
    gl.uniform1f(loc.uDpr, dpr);
    // O relógio começa no primeiro quadro: logo depois do "Começar" a página entra em tela cheia e
    // o navegador segura os quadros na transição (contando antes, o portal acabaria sem aparecer).
    let start: number | null = null;
    let frame = 0;
    const draw = (now: number) => {
      start ??= now;
      const p = (now - start) / PORTAL_MS;
      if (p >= 1) return onDone();
      gl.uniform1f(loc.uProgress, p);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      gl.deleteProgram(prog);
    };
    // Um pedido por montagem (a camada recria o canvas a cada portal).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      // 1 px além da janela em cada lado: no navegador sem placa de vídeo (testes), um canvas
      // WebGL transparente exatamente do tamanho da janela não aparecia.
      className={`pointer-events-none ${className}`}
      style={{
        top: -BLEED,
        left: -BLEED,
        width: `calc(100vw + ${2 * BLEED}px)`,
        height: `calc(100vh + ${2 * BLEED}px)`,
      }}
    />
  );
}
