import {
  SIGIL_ACCENT,
  SIGIL_DRAW,
  SIGIL_MANA,
  SIGIL_SIZE,
  SIGILS,
  type SigilName,
  type SigilTone,
} from '@boramarcar/tokens/sigils';
import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Circle, Polygon, Polyline } from 'react-native-svg';
import { useReduceMotion } from '@/lib/reduce-motion';

export type { SigilName } from '@boramarcar/tokens/sigils';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPolygon = Animated.createAnimatedComponent(Polygon);
const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);

/**
 * Gravura arcana (a mesma do site, `@boramarcar/tokens/sigils`): desenho de linha fina que se
 * desenha ao aparecer, traço a traço; parada com "reduzir movimento". Decorativa.
 */
export function Sigil({
  name,
  size = 72,
  color,
}: {
  name: SigilName;
  size?: number;
  color: string;
}) {
  const reduce = useReduceMotion();
  const shapes = SIGILS[name];
  const total = (shapes.length - 1) * SIGIL_DRAW.stagger + SIGIL_DRAW.duration;
  const clock = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) {
      clock.setValue(total);
      return;
    }
    clock.setValue(0);
    const run = Animated.timing(clock, {
      toValue: total,
      duration: total,
      easing: Easing.linear,
      // O traço (stroke-dashoffset) não roda na thread nativa.
      useNativeDriver: false,
    });
    run.start();
    return () => run.stop();
  }, [clock, reduce, total, name]);

  const stroke = (tone: SigilTone) =>
    tone === 'line' || tone === 'faint'
      ? color
      : tone === 'accent'
        ? SIGIL_ACCENT
        : SIGIL_MANA[tone];

  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${SIGIL_SIZE} ${SIGIL_SIZE}`}
      fill="none"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {shapes.map((shape, i) => {
        const delay = i * SIGIL_DRAW.stagger;
        const common = {
          stroke: stroke(shape.tone),
          strokeOpacity: shape.tone === 'faint' ? 0.45 : 1,
          strokeDasharray: [shape.length, shape.length],
          strokeDashoffset: clock.interpolate({
            inputRange: [delay, delay + SIGIL_DRAW.duration],
            outputRange: [shape.length, 0],
            easing: Easing.bezier(0.3, 0.6, 0.2, 1),
            extrapolate: 'clamp',
          }),
        };
        const points = shape.kind === 'line' ? shape.points.map((p) => p.join(',')).join(' ') : '';
        return shape.kind === 'circle' ? (
          <AnimatedCircle key={i} cx={shape.cx} cy={shape.cy} r={shape.r} {...common} />
        ) : shape.closed ? (
          <AnimatedPolygon key={i} points={points} {...common} />
        ) : (
          <AnimatedPolyline key={i} points={points} {...common} />
        );
      })}
    </Svg>
  );
}
