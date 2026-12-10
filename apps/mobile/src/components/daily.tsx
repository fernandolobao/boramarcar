import type { DailyView } from '@boramarcar/api-client';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { learnLocale } from '@/components/learn';
import { AppText, Button, Card, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useAsync, useRefreshOnFocus } from '@/lib/use-async';

/** "Sequência: N dias" (ou "Sem sequência ainda"). */
export const dailyStreakLabel = (count: number) =>
  count === 0
    ? t('dailyStreakNone')
    : count === 1
      ? t('dailyStreakOne')
      : t('dailyStreakMany', { count });

/** O desafio do dia de quem está vendo (no idioma do app). */
export const useDaily = () => useAsync(() => api.me.daily(learnLocale), []);

/** Estado do de hoje: acertou, respondeu ou ainda esperando. */
export const dailyTodayLabel = (view: DailyView) =>
  view.answer
    ? view.answer.correct
      ? t('dailyTodayRight')
      : t('dailyTodayDone')
    : t('dailyTodayPending');

/** Desafio do dia (17.6) no Painel, como no site: a pergunta de hoje, o estado e a sequência. */
export function DailyCard() {
  const colors = useColors();
  const daily = useDaily();
  useRefreshOnFocus(daily.refresh);
  const view = daily.data;
  if (!view) return null;
  return (
    <Card style={{ gap: 8 }}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <AppText accessibilityRole="header" style={styles.sectionTitle}>
          {t('dailyTitle')}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="streak" color={colors.link} />
          <AppText style={{ fontWeight: '600' }}>{dailyStreakLabel(view.streak)}</AppText>
        </View>
      </View>
      <AppText style={{ fontWeight: '600' }}>{view.question.title}</AppText>
      <AppText muted>{dailyTodayLabel(view)}</AppText>
      <Button
        label={view.answer ? t('dailySee') : t('dailyPlay')}
        icon="learn"
        variant={view.answer ? 'secondary' : 'primary'}
        onPress={() => router.push('/aprender/desafio-do-dia')}
        style={{ alignSelf: 'flex-start' }}
      />
    </Card>
  );
}
