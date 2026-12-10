import { auraBackground, auraSksl, auraStops } from '@boramarcar/tokens/aura-shader';
import { DEFAULT_FLOW, type FlowStop } from '@boramarcar/tokens/flow';
import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, useColorScheme, useWindowDimensions, View } from 'react-native';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { AURA_OFFSET } from '@/lib/aura-clock';
import { useColors } from '@/lib/theme';
import { useReduceMotion } from '@/lib/reduce-motion';

/** O shader do site, compilado uma vez no Skia (o mesmo desenho da web). */
const effect = Skia.RuntimeEffect.Make(auraSksl);

/**
 * Fluxo de mana: o véu de luz do site (`@boramarcar/tokens/aura-shader`), desenhado na GPU pelo
 * Skia, nas cores da tela (deck) ou no espectro padrão. Só decoração: fora da leitura de tela e
 * dos toques. Até 30 quadros por segundo, nada enquanto a tela não está em foco e parado com
 * "reduzir movimento".
 */
export function Aura({ stops = DEFAULT_FLOW }: { stops?: FlowStop[] }) {
  const still = useReduceMotion();
  const dark = useColorScheme() === 'dark';
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const key = JSON.stringify(stops);
  const base = useMemo(() => {
    const palette = auraStops(stops);
    return {
      uScroll: 0,
      // Sem rolagem ligada: a faixa não termina.
      uPage: 1e6,
      uDark: dark ? 1 : 0,
      uMobile: width < 640 ? 1 : 0,
      uSize: [width, height],
      uBg: auraBackground(colors.background),
      uStopCount: palette.count,
      uStops: palette.stops,
    };
    // `key` resume `stops` (um array novo a cada render não deve refazer a paleta).
  }, [key, dark, width, height, colors.background]);

  // O relógio comum (o orbe da marca acompanha as cores da aura).
  const offset = AURA_OFFSET;
  const time = useSharedValue(offset);
  const last = useSharedValue(0);
  useFrameCallback((frame) => {
    if (frame.timestamp - last.value < 33) return;
    last.value = frame.timestamp;
    time.value = offset + frame.timestamp / 1000;
  }, !still && focused);
  const uniforms = useDerivedValue(() => ({ ...base, uTime: time.value }), [base]);

  if (!effect || !focused) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { opacity: dark ? 0.75 : 0.8 }]}
    >
      <Canvas style={StyleSheet.absoluteFill}>
        <Fill>
          <Shader source={effect} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </View>
  );
}
