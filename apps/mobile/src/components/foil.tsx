import { foil, type FoilRarity } from '@boramarcar/tokens';
import { BlurMask, Canvas, RoundedRect, SweepGradient, vec } from '@shopify/react-native-skia';
import { useEffect, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useReduceMotion } from '@/lib/reduce-motion';

export type Rarity = FoilRarity | 'common';

/** Uma volta do brilho em volta do aro (o mesmo tempo do site). */
const TURN_MS = 7000;

/**
 * Foil por raridade (como no site, `foilProps`): um aro iridescente nas cores da raridade (`foil`
 * dos tokens) em volta do filho, com o brilho girando devagar (rara e mítica; a incomum é prata
 * parada) e um halo na mítica. A comum não tem foil. Parado com "reduzir movimento". Decorativo.
 */
export function Foil({
  rarity,
  radius,
  width = 2,
  style,
  children,
}: {
  rarity: Rarity | null | undefined;
  /** O mesmo `borderRadius` do filho. */
  radius: number;
  /** Espessura do aro. */
  width?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduce = useReduceMotion();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const turn = useSharedValue(0);
  const spins = rarity === 'rare' || rarity === 'mythic';
  useEffect(() => {
    if (reduce || !spins) {
      cancelAnimation(turn);
      turn.value = 0;
      return;
    }
    turn.value = withRepeat(
      withTiming(2 * Math.PI, { duration: TURN_MS, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(turn);
  }, [reduce, spins, turn]);

  const pad = width + (rarity === 'mythic' ? 10 : 0);
  const center = vec(box.width / 2 + pad, box.height / 2 + pad);
  const transform = useDerivedValue(() => [{ rotate: turn.value }]);

  if (!rarity || rarity === 'common') return <View style={style}>{children}</View>;
  const colors = [...foil[rarity]];
  const ring = {
    x: pad - width / 2,
    y: pad - width / 2,
    width: box.width + width,
    height: box.height + width,
    r: radius + width / 2,
  };
  const overlay = {
    position: 'absolute',
    left: -pad,
    top: -pad,
    width: box.width + 2 * pad,
    height: box.height + 2 * pad,
  } as const;
  const hidden = {
    pointerEvents: 'none',
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants',
  } as const;
  return (
    <View style={style} onLayout={(e) => setBox(e.nativeEvent.layout)}>
      {/* Halo da mítica atrás do filho (por cima, cobriria o rosto da peça). */}
      {box.width > 0 && rarity === 'mythic' && (
        <View {...hidden} style={overlay}>
          <Canvas style={{ flex: 1 }}>
            <RoundedRect {...ring} style="stroke" strokeWidth={width * 2} opacity={0.6}>
              <SweepGradient c={center} colors={colors} origin={center} transform={transform} />
              <BlurMask blur={8} style="outer" />
            </RoundedRect>
          </Canvas>
        </View>
      )}
      {children}
      {box.width > 0 && (
        <View {...hidden} style={overlay}>
          <Canvas style={{ flex: 1 }}>
            <RoundedRect {...ring} style="stroke" strokeWidth={width}>
              <SweepGradient c={center} colors={colors} origin={center} transform={transform} />
            </RoundedRect>
          </Canvas>
        </View>
      )}
    </View>
  );
}
