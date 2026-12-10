import type { FlowStop } from '@boramarcar/tokens/flow';
import { AURA_HUE } from '@boramarcar/tokens/aura-shader';
import {
  ORB_AURA_SPREAD,
  ORB_FULL_PALETTE,
  ORB_MOTION,
  ORB_STATES,
  orbSksl,
  type OrbState,
} from '@boramarcar/tokens/orb-shader';
import { paletteStops } from '@boramarcar/tokens/shader-kit';
import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { AURA_OFFSET } from '@/lib/aura-clock';
import { useReduceMotion } from '@/lib/reduce-motion';

export type { OrbState } from '@boramarcar/tokens/orb-shader';

/** O shader do site, compilado uma vez no Skia. */
const effect = Skia.RuntimeEffect.Make(orbSksl);

/**
 * Orbe de mana (o mesmo do site): bola de cristal com uma nebulosa de mana dentro, que mostra o
 * estado de uma espera (`idle`, `working`, `done`, `error`). Só decoração: quem usa diz o estado
 * em texto ou no rótulo de acessibilidade. Até 30 quadros por segundo; parado com "reduzir
 * movimento" (o estado ainda aparece na cor).
 */
export function ManaOrb({
  state = 'working',
  size = 56,
  stops,
  followAura = false,
}: {
  state?: OrbState;
  /** Lado do quadrado em dp (a esfera ocupa ~3/4; o resto é o halo). */
  size?: number;
  stops?: FlowStop[];
  /**
   * Só as cores que a aura mostra na tela, no relógio dela, mudando junto com ela (o orbe da
   * marca, como no site). Sem isso, a paleta inteira.
   */
  followAura?: boolean;
}) {
  const still = useReduceMotion();
  const key = JSON.stringify(stops ?? null);
  const palette = useMemo(
    () => paletteStops(stops),
    // `key` resume `stops` (um array novo a cada render não deve refazer a paleta).
    [key],
  );

  const target = ORB_STATES[state];
  const energy = useSharedValue(target.energy);
  const error = useSharedValue(target.error);
  const flash = useSharedValue(0);
  useEffect(() => {
    const ease = { duration: ORB_MOTION.ease, easing: Easing.out(Easing.exp) };
    const goal = ORB_STATES[state];
    energy.value = still ? goal.energy : withTiming(goal.energy, ease);
    error.value = still ? goal.error : withTiming(goal.error, ease);
    if (goal.flash && !still) {
      flash.value = withSequence(
        withTiming(1, { duration: ORB_MOTION.flashIn }),
        withTiming(0, { duration: ORB_MOTION.flashOut, easing: Easing.out(Easing.quad) }),
      );
    }
  }, [state, still, energy, error, flash]);

  // Começa num ponto qualquer do ciclo, para cada orbe não girar igual.
  const [offset] = useState(() => Math.random() * 300);
  const time = useSharedValue(offset);
  const auraTime = useSharedValue(AURA_OFFSET);
  const last = useSharedValue(0);
  useFrameCallback((frame) => {
    if (frame.timestamp - last.value < 33) return;
    last.value = frame.timestamp;
    time.value = offset + frame.timestamp / 1000;
    auraTime.value = AURA_OFFSET + frame.timestamp / 1000;
  }, !still);

  // A faixa da aura na tela (no app ela não rola): a conta de `orbAuraHue`, no thread da UI.
  // Anda com o relógio da aura, então muda de cor junto com ela, sem saltos.
  const pad = (ORB_AURA_SPREAD - AURA_HUE.perScreen) / 2;
  const perSecond = AURA_HUE.perSecond;
  const spread = followAura ? ORB_AURA_SPREAD : ORB_FULL_PALETTE.spread;
  const band = useDerivedValue(
    () => ({
      hue: followAura ? auraTime.value * perSecond - pad : ORB_FULL_PALETTE.hue,
      spread,
    }),
    [followAura, spread],
  );

  const uniforms = useDerivedValue(
    () => ({
      uTime: time.value,
      uSize: size,
      uEnergy: energy.value,
      uFlash: flash.value,
      uError: error.value,
      uHue: band.value.hue,
      uSpread: band.value.spread,
      uStopCount: palette.count,
      uStops: palette.stops,
    }),
    [size, palette],
  );

  if (!effect) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <Canvas style={{ width: size, height: size }}>
        <Fill>
          <Shader source={effect} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </View>
  );
}
