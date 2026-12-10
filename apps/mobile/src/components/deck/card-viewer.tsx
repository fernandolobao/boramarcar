import type { DeckLine } from '@boramarcar/api-client';
import { useState } from 'react';
import { Animated, Image, Modal, ScrollView, View } from 'react-native';
import { CarouselBar, useCardCarousel, type CarouselNavigation } from '@/components/card-carousel';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ManaCost, ManaText } from '@/components/mana';
import { AppText, Button, styles } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

/** Proporção das cartas de Magic (63 × 88 mm). */
const CARD_RATIO = 63 / 88;

export type { CarouselNavigation as CardViewerNavigation } from '@/components/card-carousel';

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
  navigation?: CarouselNavigation;
}) {
  const colors = useColors();
  const [back, setBack] = useState(false);
  const carousel = useCardCarousel(navigation, () => setBack(false));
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
          {...carousel.panHandlers}
          contentContainerStyle={{ padding: 16, gap: 12, alignItems: 'stretch' }}
        >
          <AppText accessibilityRole="header" style={styles.title}>
            {name}
          </AppText>
          <Animated.View style={carousel.style}>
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
        {navigation && <CarouselBar navigation={navigation} onGo={carousel.go} />}
      </SafeAreaView>
    </Modal>
  );
}
