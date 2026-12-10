import type { FlowStop } from '@boramarcar/tokens/flow';
import { ORB_MOTION, ORB_STATES, orbSksl, type OrbState } from '@boramarcar/tokens/orb-shader';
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
}: {
  state?: OrbState;
  /** Lado do quadrado em dp (a esfera ocupa ~3/4; o resto é o halo). */
  size?: number;
  stops?: FlowStop[];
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
  const last = useSharedValue(0);
  useFrameCallback((frame) => {
    if (frame.timestamp - last.value < 33) return;
    last.value = frame.timestamp;
    time.value = offset + frame.timestamp / 1000;
  }, !still);

  const uniforms = useDerivedValue(
    () => ({
      uTime: time.value,
      uSize: size,
      uEnergy: energy.value,
      uFlash: flash.value,
      uError: error.value,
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
