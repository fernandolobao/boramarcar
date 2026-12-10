import type { FlowStop } from '@boramarcar/tokens/flow';
import { PORTAL_MS, portalSksl } from '@boramarcar/tokens/portal-shader';
import { paletteStops } from '@boramarcar/tokens/shader-kit';
import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  Easing,
  runOnJS,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { portalDone, usePortalRequest, type PortalRequest } from '@/lib/portal';

/** O shader do site, compilado uma vez no Skia. */
const effect = Skia.RuntimeEffect.Make(portalSksl);

/**
 * Camada do portal (`@boramarcar/tokens/portal-shader`, o mesmo do site): por cima da tela, sem
 * receber toques e escondida do leitor de tela, por `PORTAL_MS`; depois some. Monte-a por último
 * na tela que dispara o portal (`firePortal`).
 */
export function PortalLayer() {
  const request = usePortalRequest();
  if (!request || !effect) return null;
  return <PortalCanvas key={request.id} request={request} />;
}

function PortalCanvas({ request }: { request: PortalRequest }) {
  const { width, height } = useWindowDimensions();
  const [seed] = useState(() => Math.random());
  const palette = useMemo(
    () => paletteStops(request.colors.map((color): FlowStop => ({ color, weight: 1 }))),
    [request.colors],
  );
  const origin = request.origin ?? { x: width / 2, y: height / 2 };
  const progress = useSharedValue(0);
  useEffect(() => {
    const id = request.id;
    progress.value = withTiming(1, { duration: PORTAL_MS, easing: Easing.linear }, (finished) => {
      if (finished) runOnJS(portalDone)(id);
    });
  }, [progress, request.id]);
  const uniforms = useDerivedValue(
    () => ({
      uProgress: progress.value,
      uSize: [width, height],
      uOrigin: [origin.x, origin.y],
      uSeed: seed,
      uStopCount: palette.count,
      uStops: palette.stops,
    }),
    [width, height, origin.x, origin.y, seed, palette],
  );
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <Canvas style={{ flex: 1 }}>
        <Fill>
          <Shader source={effect!} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </View>
  );
}
