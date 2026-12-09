import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, PanResponder, View } from 'react-native';
import { AppText, Button } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

/** Carrossel: a posição na ordem da tela e as cartas vizinhas (`null` = não há). */
export interface CarouselNavigation {
  index: number;
  total: number;
  prev: string | null;
  next: string | null;
  onPrev: () => void;
  onNext: () => void;
}

/**
 * Passar de carta numa janela (deck e coleção), como no site: deslizar para o lado (a rolagem
 * vertical continua) e a carta sai de lado girando enquanto a próxima entra do outro lado. Com
 * "reduzir movimento" do sistema, troca sem animação. `beforeChange` roda antes de trocar
 * (ex.: gravar o que ficou pendente na carta atual).
 */
export function useCardCarousel(
  navigation: CarouselNavigation | undefined,
  beforeChange?: () => void,
) {
  const slide = useRef(new Animated.Value(0)).current;
  const reduceMotion = useRef(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => (reduceMotion.current = on));
  }, []);
  const latest = useRef({ navigation, beforeChange });
  latest.current = { navigation, beforeChange };
  const go = (dir: 1 | -1) => {
    const { navigation: nav, beforeChange: before } = latest.current;
    if (!nav || (dir > 0 ? nav.next : nav.prev) === null) return;
    const change = () => {
      before?.();
      (dir > 0 ? nav.onNext : nav.onPrev)();
    };
    if (reduceMotion.current) return change();
    Animated.timing(slide, { toValue: -dir, duration: 150, useNativeDriver: true }).start(() => {
      change();
      slide.setValue(dir);
      Animated.timing(slide, { toValue: 0, duration: 200, useNativeDriver: true }).start();
    });
  };
  const goRef = useRef(go);
  goRef.current = go;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) =>
        Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderRelease: (_e, g) => {
        if (Math.abs(g.dx) > 50) goRef.current(g.dx < 0 ? 1 : -1);
      },
    }),
  ).current;
  const style = {
    opacity: slide.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }),
    transform: [
      { perspective: 900 },
      { translateX: slide.interpolate({ inputRange: [-1, 1], outputRange: [-220, 220] }) },
      { rotateY: slide.interpolate({ inputRange: [-1, 1], outputRange: ['28deg', '-28deg'] }) },
    ],
  };
  return { go, panHandlers: navigation ? pan.panHandlers : {}, style };
}

/**
 * Barra fixa embaixo da janela: "Anterior · 3 de 93 · Próxima". Alternativa por toque ao gesto
 * de deslizar (WCAG 2.5.1) e para leitor de tela.
 */
export function CarouselBar({
  navigation,
  onGo,
}: {
  navigation: CarouselNavigation;
  onGo: (dir: 1 | -1) => void;
}) {
  const colors = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderTopWidth: 1,
        borderTopColor: colors.border,
      }}
    >
      <Button
        label={t('carouselPrevShort')}
        icon="previous"
        variant="secondary"
        disabled={navigation.prev === null}
        accessibilityLabel={
          navigation.prev === null
            ? t('carouselPrevNone')
            : t('carouselPrev', { name: navigation.prev })
        }
        onPress={() => onGo(-1)}
      />
      <AppText muted accessibilityLiveRegion="polite">
        {t('carouselPosition', { index: navigation.index, total: navigation.total })}
      </AppText>
      <Button
        label={t('carouselNextShort')}
        icon="next"
        variant="secondary"
        disabled={navigation.next === null}
        accessibilityLabel={
          navigation.next === null
            ? t('carouselNextNone')
            : t('carouselNext', { name: navigation.next })
        }
        onPress={() => onGo(1)}
      />
    </View>
  );
}
