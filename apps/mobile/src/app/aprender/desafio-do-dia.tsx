import type { DailyResult } from '@boramarcar/api-client';
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { dailyStreakLabel, useDaily } from '@/components/daily';
import { Choices } from '@/components/ds/choices';
import { Icon } from '@/components/icons';
import { ChallengeArea, learnContent, learnLocale } from '@/components/learn';
import { ManaText } from '@/components/mana';
import { AppText, Button, Card, ErrorState, Loading, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth';
import { formatDate, t } from '@/lib/i18n';
import { useLayout } from '@/lib/layout';
import { useColors } from '@/lib/theme';

/**
 * Desafio do dia (17.6), como no site: a pergunta de hoje (conferida no servidor; vale a primeira
 * resposta), a sequência, o ranking do mês entre as pessoas dos grupos e os últimos dias.
 */
export default function DailyChallengeScreen() {
  const layout = useLayout();
  const colors = useColors();
  const daily = useDaily();
  const { data: session } = authClient.useSession();
  const [choice, setChoice] = useState('');
  const [result, setResult] = useState<DailyResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const view = daily.data;
  // A resposta já salva (de outra visita ou do site) vem com a pergunta.
  useEffect(() => {
    if (view?.answer) {
      setResult(view.answer);
      setChoice(String(view.answer.choice));
    }
  }, [view?.answer]);

  if (daily.loading) return <Loading />;
  if (daily.error || !view) return <ErrorState error={daily.error} onRetry={daily.refresh} />;
  const q = view.question;
  const lesson = learnContent.lessons.find((l) => l.id === q.lesson);

  const answer = async () => {
    if (choice === '' || result) return;
    setBusy(true);
    setError('');
    try {
      const r = await api.me.answerDaily(Number(choice), learnLocale);
      setResult(r);
      setChoice(String(r.choice));
      void daily.refresh();
    } catch {
      setError(t('dailyError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[layout.readableStyle, { gap: 16 }]}
      refreshControl={<RefreshControl refreshing={daily.refreshing} onRefresh={daily.refresh} />}
    >
      <Stack.Screen options={{ title: t('dailyTitle') }} />
      <AppText muted>
        {t('dailyTitle')} · {formatDate(new Date(`${view.day}T12:00:00Z`))} ·{' '}
        {q.kind === 'challenge' ? t('dailyKindChallenge') : t('dailyKindGlossary')}
      </AppText>
      <AppText accessibilityRole="header" style={styles.title}>
        {q.title}
      </AppText>
      {q.situation ? <ManaText text={q.situation} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
        <Icon name="streak" color={colors.link} />
        <View style={{ flex: 1 }}>
          <AppText style={{ fontWeight: '600' }}>{dailyStreakLabel(view.streak)}</AppText>
          <AppText muted>{t('dailyStreakHint')}</AppText>
        </View>
      </View>

      {q.opponent && <ChallengeArea label={t('learnOpponent')} side={q.opponent} />}
      {q.you && <ChallengeArea label={t('learnYou')} side={q.you} />}

      <Choices
        label={q.question}
        orientation="vertical"
        value={choice}
        disabled={Boolean(result) || busy}
        onChange={setChoice}
        options={q.options.map((text, i) => ({ value: String(i), label: text }))}
      />
      {!result && (
        <Button
          label={t('learnAnswer')}
          icon="done"
          disabled={choice === '' || busy}
          onPress={() => void answer()}
        />
      )}
      {error ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}

      <View accessibilityLiveRegion="polite" style={{ gap: 8 }}>
        {result && (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon
                name={result.correct ? 'ok' : 'warning'}
                color={result.correct ? colors.success : colors.danger}
              />
              <AppText
                style={{
                  fontWeight: '700',
                  color: result.correct ? colors.success : colors.danger,
                }}
              >
                {result.correct ? t('learnRight') : t('dailyWrong')}
              </AppText>
            </View>
            {result.options.map((o, i) =>
              i === result.choice || o.correct ? (
                <Card key={i} style={{ gap: 4 }}>
                  <AppText style={{ fontWeight: '600' }}>
                    {o.correct ? t('learnCorrectAnswer') : t('learnYourAnswer')}: {o.text}
                  </AppText>
                  <ManaText text={o.why} />
                </Card>
              ) : null,
            )}
            <AppText muted>{t('dailyComeBack')}</AppText>
          </>
        )}
      </View>

      {lesson && (
        <Button
          label={t('learnReview', { lesson: lesson.title })}
          variant="secondary"
          onPress={() =>
            router.push({ pathname: '/aprender/[licao]', params: { licao: lesson.id } })
          }
        />
      )}

      <Card style={{ gap: 8 }}>
        <AppText accessibilityRole="header" style={styles.sectionTitle}>
          {t('dailyRankingTitle')}
        </AppText>
        <AppText muted>{t('dailyRankingIntro')}</AppText>
        {view.ranking.length === 0 ? (
          <AppText>{t('dailyRankingEmpty')}</AppText>
        ) : (
          view.ranking.map((p, i) => (
            <AppText key={p.userId}>
              {t('dailyRankingRow', {
                position: i + 1,
                name: p.name,
                correct: p.correct,
                answered: p.answered,
              })}
              {p.userId === session?.user.id ? ` ${t('dailyYou')}` : ''}
            </AppText>
          ))
        )}
      </Card>

      <Card style={{ gap: 8 }}>
        <AppText accessibilityRole="header" style={styles.sectionTitle}>
          {t('dailyHistoryTitle')}
        </AppText>
        {view.history.length === 0 ? (
          <AppText muted>{t('dailyHistoryEmpty')}</AppText>
        ) : (
          view.history.map((h) => (
            <View
              key={h.day}
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}
            >
              <AppText muted>{formatDate(new Date(`${h.day}T12:00:00Z`))}</AppText>
              <AppText style={{ flex: 1, minWidth: 140 }}>
                {h.title ?? t('dailyHistoryGone')}
              </AppText>
              <Icon
                name={h.correct ? 'ok' : 'warning'}
                color={h.correct ? colors.success : colors.danger}
              />
              <AppText style={{ color: h.correct ? colors.success : colors.danger }}>
                {h.correct ? t('dailyHistoryRight') : t('dailyHistoryWrong')}
              </AppText>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}
