import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CardNameButton } from '@/components/deck/card-name';
import { Icon } from '@/components/icons';
import { AppText, Card, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useAsync, useRefreshOnFocus } from '@/lib/use-async';

/** Os decks onde a carta falta, como links (só no resumo da aba Decks). */
function DeckLinks({ decks }: { decks: { id: string; name: string }[] }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
      {decks.map((d, i) => (
        <Pressable
          key={d.id}
          accessibilityRole="link"
          onPress={() => router.push(`/decks/${d.id}`)}
          hitSlop={8}
        >
          <AppText style={{ color: colors.link, textDecorationLine: 'underline' }}>
            {d.name}
            {i < decks.length - 1 ? ',' : ''}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * O que falta nos decks (17.5, como no site): o resumo em cima, à vista só as cartas que alguém
 * dos grupos tem (com quem tem) e as outras recolhidas numa lista compacta. Com `deckId`, só
 * aquele deck; sem, o resumo de todos (na aba Decks). Não aparece quando não falta nada.
 */
export function MissingCards({ deckId }: { deckId?: string }) {
  const colors = useColors();
  const view = useAsync(() => api.me.wants(), []);
  useRefreshOnFocus(view.refresh);
  const [open, setOpen] = useState(false);
  const data = view.data;
  if (!data) return null;
  const cards = deckId
    ? data.wants.flatMap((w) => {
        const here = w.decks.find((d) => d.id === deckId);
        return here ? [{ ...w, missing: here.missing }] : [];
      })
    : data.wants;
  if (cards.length === 0) return null;
  const had = cards.filter((c) => c.haves.length > 0);
  const others = cards.filter((c) => c.haves.length === 0);
  const summary = `${
    cards.length === 1 ? t('wantsSummaryOne') : t('wantsSummaryMany', { count: cards.length })
  }${
    had.length === 0
      ? t('wantsSummaryNobody')
      : had.length === 1
        ? t('wantsSummaryHaveOne')
        : t('wantsSummaryHaveMany', { count: had.length })
  }`;
  return (
    <Card style={{ gap: 12 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t(deckId ? 'wantsMissingDeckTitle' : 'wantsMissingTitle')}
      </AppText>
      <AppText muted>{t('wantsMissingIntro')}</AppText>
      <AppText style={{ fontWeight: '600' }}>{summary}</AppText>
      {had.map((c) => (
        <View
          key={c.name}
          style={{ gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <CardNameButton name={c.name} bold />
            <AppText muted>
              {c.missing === 1 ? t('wantsMissingOne') : t('wantsMissingMany', { count: c.missing })}
            </AppText>
          </View>
          {!deckId && <DeckLinks decks={c.decks} />}
          <AppText>
            {t('wantsHaves', {
              list: c.haves
                .map((h) =>
                  t(h.free === 1 ? 'wantsHaveOne' : 'wantsHaveMany', {
                    name: h.name,
                    count: h.free,
                  }),
                )
                .join(', '),
            })}
          </AppText>
        </View>
      ))}
      {others.length > 0 && (
        <View style={{ gap: 8 }}>
          {/* Recolhido: com o deck todo faltando, a lista seria enorme. */}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen((v) => !v)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
          >
            <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
              <Icon name="chevronDown" color={colors.text} />
            </View>
            <AppText style={{ fontWeight: '600' }}>
              {had.length
                ? others.length === 1
                  ? t('wantsOthersOne')
                  : t('wantsOthersMany', { count: others.length })
                : others.length === 1
                  ? t('wantsAllOne')
                  : t('wantsAllMany', { count: others.length })}
            </AppText>
          </Pressable>
          {open && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 }}>
              {others.map((c) => (
                <View key={c.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <CardNameButton name={c.name} />
                  {c.missing > 1 && <AppText muted>×{c.missing}</AppText>}
                  {!deckId && <DeckLinks decks={c.decks} />}
                </View>
              ))}
            </View>
          )}
        </View>
      )}
      {!data.sharing && <AppText muted>{t('wantsMissingShareHint')}</AppText>}
    </Card>
  );
}
