'use client';

import type { FlowStop } from '@boramarcar/tokens/flow';
import {
  ORB_AURA_SPREAD,
  ORB_FULL_PALETTE,
  ORB_HUE_EASE,
  ORB_STATES,
  orbApproach,
  orbAuraHue,
  orbFlash,
  orbGlsl,
  orbHueApproach,
  orbVertexGlsl,
  type OrbState,
} from '@boramarcar/tokens/orb-shader';
import {
  evenPaletteStops,
  mixShaderStops,
  paletteStops,
  type ShaderStop,
} from '@boramarcar/tokens/shader-kit';
import { useEffect, useRef, useState } from 'react';
import { auraClock } from '@/lib/aura-clock';
import { hasGpu } from '@/lib/gpu';
import { createProgram, uniformLocations } from '@/lib/webgl';

export type { OrbState } from '@boramarcar/tokens/orb-shader';

const UNIFORMS = [
  'uTime',
  'uSize',
  'uEnergy',
  'uFlash',
  'uError',
  'uHue',
  'uSpread',
  'uStopCount',
  'uStops',
  'uDpr',
] as const;

/**
 * Orbe de mana: bola de cristal com uma nebulosa de mana dentro, que mostra o estado de uma
 * espera (`idle`, `working`, `done`, `error`). O mesmo shader do app (`@boramarcar/tokens/
 * orb-shader`); sem placa de vídeo, uma versão em CSS. Só decoração (`aria-hidden`): o texto
 * ao lado diz o estado. Parado com "reduzir movimento" (o estado ainda aparece na cor) e fora da
 * tela não desenha.
 */
export function ManaOrb({
  state = 'working',
  size = 48,
  stops,
  followAura = false,
  className = '',
}: {
  state?: OrbState;
  /** Lado do quadrado em pixels (a esfera ocupa ~3/4; o resto é o halo). */
  size?: number;
  /** Paleta da nebulosa (as cores do deck, por exemplo); sem ela, o espectro padrão. */
  stops?: FlowStop[];
  /**
   * Só as cores que a aura mostra na tela, acompanhando a rolagem e o relógio dela, com troca
   * suave (o orbe da marca). Sem isso, a paleta inteira.
   */
  followAura?: boolean;
  className?: string;
}) {
  const [gpu, setGpu] = useState(false);
  useEffect(() => {
    // Decidido no navegador; até lá (e sem GPU) fica a versão em CSS.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGpu(hasGpu());
  }, []);

  return (
    <span
      aria-hidden="true"
      className={`mana-orb ${className}`}
      data-state={state}
      style={{ width: size, height: size }}
    >
      {gpu ? (
        <OrbCanvas
          state={state}
          size={size}
          stops={stops}
          followAura={followAura}
          onFail={() => setGpu(false)}
        />
      ) : (
        <span className="mana-orb-fallback" />
      )}
    </span>
  );
}

function OrbCanvas({
  state,
  size,
  stops,
  followAura,
  onFail,
}: {
  state: OrbState;
  size: number;
  stops?: FlowStop[];
  followAura: boolean;
  onFail: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ state, stops, followAura, changedAt: 0 });
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    if (live.current.state !== state) live.current.changedAt = performance.now();
    live.current = { ...live.current, state, stops, followAura };
    wake.current();
  }, [state, stops, followAura]);

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (!canvas || !gl) return onFail();
    const prog = createProgram(gl, orbVertexGlsl, orbGlsl);
    if (!prog) return onFail();
    gl.useProgram(prog);
    const loc = uniformLocations(gl, prog, UNIFORMS);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(loc.uSize, size);
    gl.uniform1f(loc.uDpr, dpr);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const offset = Math.random() * 300;
    const start = performance.now();
    const initial = ORB_STATES[live.current.state];
    let energy = initial.energy;
    let error = initial.error;
    let palette = '';
    // Início da faixa de cor (com `followAura`); `null` até o primeiro quadro.
    let hue: number | null = null;
    // Paleta mostrada e a de destino (com `followAura`): a troca de cores da página é gradual.
    let shown: ShaderStop[] | null = null;
    let goal: ShaderStop[] = [];
    let visible = true;
    let frame = 0;
    let last = 0;

    const draw = (now: number) => {
      const { state: current, stops: currentStops, followAura: follow, changedAt } = live.current;
      const target = ORB_STATES[current];
      const still = reduce.matches;
      const dt = last ? now - last : 0;
      last = now;
      energy = still ? target.energy : orbApproach(energy, target.energy, dt);
      error = still ? target.error : orbApproach(error, target.error, dt);
      const flash = !still && target.flash ? orbFlash(now - changedAt) : 0;
      const key = JSON.stringify([follow, currentStops ?? null]);
      if (follow) {
        if (key !== palette) {
          palette = key;
          goal = evenPaletteStops(currentStops);
          gl.uniform1f(loc.uStopCount, goal.length);
        }
        const k = shown === null || still ? 1 : 1 - Math.exp((-3 * dt) / ORB_HUE_EASE);
        if (shown === null || shown.some((s, i) => s.some((v, j) => v !== goal[i]![j]))) {
          const next = mixShaderStops(shown ?? goal, goal, k);
          // Perto o bastante: assume o destino (para de mandar a paleta a cada quadro).
          const close = next.every((st, i) =>
            st.every((v, j) => Math.abs(v - goal[i]![j]!) < 1e-3),
          );
          shown = close ? goal : next;
          gl.uniform4fv(loc.uStops, shown.flat());
        }
      } else if (key !== palette) {
        palette = key;
        shown = null;
        const { count, stops: flat } = paletteStops(currentStops);
        gl.uniform1f(loc.uStopCount, count);
        gl.uniform4fv(loc.uStops, flat.flat());
      }
      if (follow) {
        // As cores da aura na tela: a mesma conta do shader dela, com o mesmo relógio.
        const target = orbAuraHue(window.scrollY, window.innerHeight, auraClock(now, still));
        hue = hue === null || still ? target : orbHueApproach(hue, target, dt);
        gl.uniform1f(loc.uHue, hue);
        gl.uniform1f(loc.uSpread, ORB_AURA_SPREAD);
      } else {
        hue = null;
        gl.uniform1f(loc.uHue, ORB_FULL_PALETTE.hue);
        gl.uniform1f(loc.uSpread, ORB_FULL_PALETTE.spread);
      }
      gl.uniform1f(loc.uTime, offset + (still ? 0 : (now - start) / 1000));
      gl.uniform1f(loc.uEnergy, energy);
      gl.uniform1f(loc.uError, error);
      gl.uniform1f(loc.uFlash, flash);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    let tick = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (!visible || document.hidden || reduce.matches) return;
      if (now - tick < 33) return;
      tick = now;
      draw(now);
    };
    wake.current = () => requestAnimationFrame(draw);
    draw(performance.now());
    frame = requestAnimationFrame(loop);
    // Parado ("reduzir movimento"), o orbe da marca ainda acompanha a rolagem, como a aura.
    const onScroll = () => {
      if (reduce.matches && live.current.followAura) wake.current();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
    });
    observer.observe(canvas);
    const lost = (event: Event) => {
      event.preventDefault();
      onFail();
    };
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      wake.current = () => {};
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      // Sem `loseContext`: o mesmo canvas pode ser reaproveitado (o React refaz o efeito).
      gl.deleteProgram(prog);
    };
    // O contexto vive enquanto o orbe existir; estado e paleta chegam por `live`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  return <canvas ref={ref} style={{ width: size, height: size }} />;
}
