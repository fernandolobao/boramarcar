import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { CardNameButton } from '@/components/deck/card-name';
import { AppText, Card, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useAsync, useRefreshOnFocus } from '@/lib/use-async';

/**
 * O que falta nos decks (17.5, como no site): proxies e, nos rascunhos, o que não está livre na
 * coleção, com quem dos grupos tem cópia livre. Com `deckId`, só o que falta naquele deck; sem,
 * o resumo de todos (na aba Decks). Não aparece quando não falta nada.
 */
export function MissingCards({ deckId }: { deckId?: string }) {
  const colors = useColors();
  const view = useAsync(() => api.me.wants(), []);
  useRefreshOnFocus(view.refresh);
  const data = view.data;
  if (!data) return null;
  const cards = deckId
    ? data.wants.flatMap((w) => {
        const here = w.decks.find((d) => d.id === deckId);
        return here ? [{ ...w, missing: here.missing }] : [];
      })
    : data.wants;
  if (cards.length === 0) return null;
  return (
    <Card style={{ gap: 12 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t(deckId ? 'wantsMissingDeckTitle' : 'wantsMissingTitle')}
      </AppText>
      <AppText muted>{t('wantsMissingIntro')}</AppText>
      {cards.map((c) => (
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
          {!deckId && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
              <AppText muted>{t('wantsMissingIn', { decks: '' }).trim()}</AppText>
              {c.decks.map((d, i) => (
                <Pressable
                  key={d.id}
                  accessibilityRole="link"
                  onPress={() => router.push(`/decks/${d.id}`)}
                  hitSlop={8}
                >
                  <AppText style={{ color: colors.link, textDecorationLine: 'underline' }}>
                    {d.name}
                    {i < c.decks.length - 1 ? ',' : ''}
                  </AppText>
                </Pressable>
              ))}
            </View>
          )}
          <AppText>
            {c.haves.length
              ? t('wantsHaves', {
                  list: c.haves
                    .map((h) =>
                      t(h.free === 1 ? 'wantsHaveOne' : 'wantsHaveMany', {
                        name: h.name,
                        count: h.free,
                      }),
                    )
                    .join(', '),
                })
              : t('wantsNobody')}
          </AppText>
        </View>
      ))}
      {!data.sharing && <AppText muted>{t('wantsMissingShareHint')}</AppText>}
    </Card>
  );
}
