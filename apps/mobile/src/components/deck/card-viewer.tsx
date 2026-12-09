import type { DeckLine } from '@boramarcar/api-client';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  Modal,
  PanResponder,
  ScrollView,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ManaCost, ManaText } from '@/components/mana';
import { AppText, Button, styles } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

/** Proporção das cartas de Magic (63 × 88 mm). */
const CARD_RATIO = 63 / 88;

/** Carrossel: a posição na ordem do deck e as cartas vizinhas (`null` = não há). */
export interface CardViewerNavigation {
  index: number;
  total: number;
  prev: string | null;
  next: string | null;
  onPrev: () => void;
  onNext: () => void;
}

/**
 * Carta em tela cheia: imagem grande, verso (cartas de duas faces), edição e texto. Com
 * `navigation`, passa para a anterior e a próxima deslizando para o lado (ou pelos botões
 * embaixo), com a carta saindo e a próxima entrando de lado, como no site.
 */
export function CardViewer({
  line,
  onClose,
  navigation,
}: {
  line: DeckLine | null;
  onClose: () => void;
  navigation?: CardViewerNavigation;
}) {
  const colors = useColors();
  const [back, setBack] = useState(false);
  const slide = useRef(new Animated.Value(0)).current;
  const reduceMotion = useRef(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => (reduceMotion.current = on));
  }, []);
  const navRef = useRef(navigation);
  navRef.current = navigation;
  /** Troca de carta: sai para um lado, a próxima entra do outro (sem animação com menos movimento). */
  const go = (dir: 1 | -1) => {
    const nav = navRef.current;
    if (!nav || (dir > 0 ? nav.next : nav.prev) === null) return;
    const change = dir > 0 ? nav.onNext : nav.onPrev;
    setBack(false);
    if (reduceMotion.current) return change();
    Animated.timing(slide, { toValue: -dir, duration: 150, useNativeDriver: true }).start(() => {
      change();
      slide.setValue(dir);
      Animated.timing(slide, { toValue: 0, duration: 200, useNativeDriver: true }).start();
    });
  };
  const goRef = useRef(go);
  goRef.current = go;
  // Deslizar para o lado (a rolagem vertical continua com a lista).
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) =>
        Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderRelease: (_e, g) => {
        if (Math.abs(g.dx) > 50) goRef.current(g.dx < 0 ? 1 : -1);
      },
    }),
  ).current;
  const moving = {
    opacity: slide.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }),
    transform: [
      { perspective: 900 },
      { translateX: slide.interpolate({ inputRange: [-1, 1], outputRange: [-220, 220] }) },
      { rotateY: slide.interpolate({ inputRange: [-1, 1], outputRange: ['28deg', '-28deg'] }) },
    ],
  };
  const card = line?.card ?? null;
  const image = back ? card?.backImageUri : card?.imageUri;
  const name = back && card?.backName ? card.backName : (card?.name ?? line?.name ?? '');

  return (
    <Modal
      visible={line !== null}
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => setBack(false)}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView
          {...(navigation ? pan.panHandlers : {})}
          contentContainerStyle={{ padding: 16, gap: 12, alignItems: 'stretch' }}
        >
          <AppText accessibilityRole="header" style={styles.title}>
            {name}
          </AppText>
          <Animated.View style={moving}>
            {image ? (
              <Image
                source={{ uri: image }}
                accessibilityLabel={name}
                resizeMode="contain"
                style={{ width: '100%', aspectRatio: CARD_RATIO, borderRadius: 16 }}
              />
            ) : (
              <AppText muted>{t('deckNoImage')}</AppText>
            )}
          </Animated.View>
          {card?.backImageUri && (
            <Button
              label={back ? t('deckFront') : t('deckBack')}
              variant="secondary"
              onPress={() => setBack((b) => !b)}
            />
          )}
          {card && (
            <View style={{ gap: 4 }}>
              <View
                style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}
              >
                <AppText style={{ fontWeight: '600' }}>{card.typeLine}</AppText>
                <ManaCost cost={card.manaCost} />
              </View>
              {card.setName && (
                <AppText muted>
                  {t('deckSet', {
                    set: card.setName,
                    code: (card.setCode ?? '').toUpperCase(),
                    number: card.collectorNumber ?? '',
                  })}
                </AppText>
              )}
              {card.oracleText ? <ManaText text={card.oracleText} /> : null}
            </View>
          )}
          <Button label={t('deckClose')} onPress={onClose} />
        </ScrollView>
        {navigation && (
          // Botões fixos embaixo: alternativa por toque ao gesto de deslizar (e para leitor de tela).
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
              onPress={() => go(-1)}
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
              onPress={() => go(1)}
            />
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}
