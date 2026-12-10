import { palette, podium } from '@boramarcar/tokens';
import { GAME_FORMATS, type GameFormat } from '@boramarcar/core/games';
import { resolvePeriod } from '@boramarcar/core/stats';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { formatLabel } from '@/components/table/labels';
import { AppText, Card, ErrorState, Loading, styles } from '@/components/ui';
import { deviceTimeZone } from '@/lib/dates';
import { api } from '@/lib/api';
import { useGroup } from '@/lib/group';
import { t } from '@/lib/i18n';
import { useAsync } from '@/lib/use-async';
import { NoGroup } from '@/components/no-group';
import { Choices } from '@/components/ds/choices';
import { Select } from '@/components/ds/select';
import { EmptyState } from '@/components/empty-state';
import { useLayout } from '@/lib/layout';
import { Tip } from '@/components/tip';
import { RankingStats } from '@/components/ranking-stats';
import { EloCard } from '@/components/elo-card';

/** Ranking do grupo ativo: classificação e, abaixo, as estatísticas do mesmo filtro. */

/** Cor de cada medalha (o tom do meio do degradê do pódio do site; número em Noite, AA). */
const MEDAL = [podium.gold[1], podium.silver[1], podium.bronze[1]];

export default function RankingScreen() {
  const layout = useLayout();
  const { group } = useGroup();
  const [period, setPeriod] = useState('all');
  const [format, setFormat] = useState<GameFormat | undefined>();
  const seasons = useAsync(
    () => (group ? api.seasons.list(group.id) : Promise.resolve([])),
    [group?.id],
  );
  const range = resolvePeriod(period, {
    now: new Date(),
    timeZone: deviceTimeZone(),
    seasons: seasons.data ?? [],
  });
  const ranking = useAsync(
    () =>
      group
        ? api.ranking.get(group.id, { from: range.from, to: range.to, format })
        : Promise.resolve(null),
    [group?.id, period, format, seasons.data],
  );
  // Estatísticas do mesmo período e tipo de jogo (abaixo da classificação, como no site).
  const stats = useAsync(
    () =>
      group
        ? api.stats.get(group.id, { from: range.from, to: range.to, format })
        : Promise.resolve(null),
    [group?.id, period, format, seasons.data],
  );
  const periods = [
    { value: 'all', label: t('rankingPeriodAll') },
    { value: 'last30', label: t('rankingPeriodLast30') },
    { value: 'thisYear', label: t('rankingPeriodThisYear') },
    ...(seasons.data ?? []).map((s) => ({
      value: `season:${s.id}`,
      label: t('rankingSeason', { name: s.name }),
    })),
  ];
  if (!group) return <NoGroup />;
  if (ranking.error) return <ErrorState error={ranking.error} onRetry={ranking.refresh} />;
  return (
    <FlatList
      data={ranking.data?.standings ?? []}
      keyExtractor={(s) => s.userId}
      contentContainerStyle={[layout.readableStyle, { gap: 8 }]}
      refreshControl={
        <RefreshControl
          refreshing={ranking.refreshing}
          onRefresh={() => {
            void ranking.refresh();
            void stats.refresh();
          }}
        />
      }
      ListFooterComponent={
        <View style={{ gap: 12, marginTop: 8 }}>
          {/* Força (ELO), só para análise: a ordem acima continua pelos pontos. */}
          <EloCard groupId={group.id} />
          {stats.data ? <RankingStats stats={stats.data} /> : null}
        </View>
      }
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 8 }}>
          <AppText accessibilityRole="header" style={[styles.title, { marginBottom: 0 }]}>
            {t('rankingTitle')}
          </AppText>
          {ranking.data?.points && (
            <AppText muted>{t('rankingPointsRule', ranking.data.points)}</AppText>
          )}
          {/* Como a classificação é feita: pontos e critérios de desempate. */}
          <Tip id="ranking" />
          <View style={{ gap: 6 }}>
            <Choices
              label={t('rankingPeriod')}
              value={period}
              onChange={setPeriod}
              scroll
              options={periods.map((p) => ({ value: p.value, label: p.label }))}
            />
          </View>
          <View style={{ gap: 6 }}>
            {/* Lista longa (13 tipos): Select, não chips. */}
            <Select
              label={t('rankingFormat')}
              // '' = todos os tipos de jogo.
              value={format ?? ''}
              onChange={(v) => setFormat(v === '' ? undefined : v)}
              options={[
                { value: '' as const, label: t('rankingFormatAll') },
                ...GAME_FORMATS.map((f) => ({ value: f, label: formatLabel(f) })),
              ]}
            />
          </View>
          <AppText muted accessibilityLiveRegion="polite">
            {ranking.loading
              ? t('loading')
              : t('rankingGamesCount', { count: ranking.data?.totalGames ?? 0 })}
          </AppText>
        </View>
      }
      ListEmptyComponent={
        ranking.loading ? <Loading /> : <EmptyState sigil="ranking">{t('rankingEmpty')}</EmptyState>
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('rankingRow', {
            position: item.position,
            name: item.name,
            points: item.points,
            wins: item.wins,
            games: item.games,
          })}
          accessibilityHint={t('profileOpen', { name: item.name })}
          onPress={() => router.push({ pathname: '/jogadores/[id]', params: { id: item.userId } })}
          style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
        >
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {/* Pódio: os três primeiros com a medalha (ouro, prata, bronze); o número continua. */}
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: MEDAL[item.position - 1] ?? 'transparent',
              }}
            >
              <AppText
                style={{
                  fontSize: item.position <= 3 ? 16 : 20,
                  fontWeight: '800',
                  ...(item.position <= 3 ? { color: palette.noite } : {}),
                }}
              >
                {item.position}º
              </AppText>
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontWeight: '600' }}>{item.name}</AppText>
              <AppText muted>
                {item.wins} {t('wins')} · {item.games} {t('gamesShort')}
              </AppText>
            </View>
            <AppText style={{ fontWeight: '700' }}>
              {item.points} {t('points')}
            </AppText>
          </Card>
        </Pressable>
      )}
    />
  );
}
