import type { GameWindow, GroupStats, PartnerHint } from '@boramarcar/api-client';
import { isNewMember, recapYear, rivalriesFor } from '@boramarcar/core/integration';
import { openMonthlyRecap, openYearRecap } from '@/lib/monthly';
import { router } from 'expo-router';
import { Image, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Aura } from '@/components/aura';
import { BetaBanner } from '@/components/beta-banner';
import { NewAchievements } from '@/components/new-achievements';
import { NoGroup } from '@/components/no-group';
import { AppText, Button, Card, ErrorState, Loading, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth';
import { DailyCard } from '@/components/daily';
import { useGroup } from '@/lib/group';
import { formatDate, formatDateTime, formatPercent, locale, t } from '@/lib/i18n';
import { Stat } from '@/components/ds/stat';
import { useColors } from '@/lib/theme';
import { useAsync, useRefreshOnFocus } from '@/lib/use-async';
import { DashboardHero, NumberTiles, Podium, RecentForm } from '@/components/dashboard';
import { SplitColumns } from '@/components/split-columns';
import { useLayout } from '@/lib/layout';

function Windows({ windows }: { windows: GameWindow[] | null }) {
  const top = windows?.slice(0, 3) ?? [];
  return (
    <Card style={{ gap: 8 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t('dashBestWindows')}
      </AppText>
      {top.length === 0 ? (
        <AppText muted>{t('availNoWindows')}</AppText>
      ) : (
        top.map((w) => (
          <View key={`${w.start.toISOString()}-${w.locationId ?? ''}`}>
            <AppText style={{ fontWeight: '600' }}>{formatDateTime(w.start)}</AppText>
            <AppText muted>
              {w.locationName ?? t('dashAnyLocation')} · {w.players.map((p) => p.name).join(', ')}
            </AppText>
          </View>
        ))
      )}
      <Button
        label={t('availTitle')}
        variant="secondary"
        onPress={() => router.push('/disponibilidade')}
      />
    </Card>
  );
}

function Commanders({ stats }: { stats: GroupStats | null }) {
  const colors = useColors();
  const top = stats?.commanders.slice(0, 4) ?? [];
  return (
    <Card style={{ gap: 10 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t('dashHotCommanders')}
      </AppText>
      {top.length === 0 ? (
        <AppText muted>{t('dashNoCommanders')}</AppText>
      ) : (
        top.map((c) => (
          <View
            key={c.name}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
            accessible
            accessibilityLabel={`${c.name}: ${t('dashCommanderStats', { games: c.games, rate: formatPercent(c.winRate) })}, ${c.players.map((p) => p.name).join(', ')}`}
          >
            <View
              style={{
                width: 56,
                height: 40,
                borderRadius: 8,
                overflow: 'hidden',
                backgroundColor: colors.surfaceMuted,
              }}
            >
              {c.artUri && <Image source={{ uri: c.artUri }} style={{ width: 56, height: 40 }} />}
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontWeight: '600' }}>{c.name}</AppText>
              <AppText muted>
                {t('dashCommanderStats', { games: c.games, rate: formatPercent(c.winRate) })} ·{' '}
                {c.players.map((p) => p.name).join(', ')}
              </AppText>
            </View>
          </View>
        ))
      )}
    </Card>
  );
}

const monthLabel = (month: string) =>
  new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(
    new Date(`${month}-15T12:00:00Z`),
  );

/**
 * Atividade do grupo (como no site): partidas por mês desde o primeiro mês com jogo, em barras
 * (decorativas; o leitor de tela ouve os números) e os cartões de partidas, turno médio da vitória
 * e duração média.
 */
function Activity({ stats }: { stats: GroupStats | null }) {
  const colors = useColors();
  if (!stats) return null;
  const first = stats.activity.findIndex((m) => m.games > 0);
  const activity = first < 0 ? [] : stats.activity.slice(first);
  const max = Math.max(1, ...activity.map((m) => m.games));
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return (
    <Card style={{ gap: 12 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t('dashActivity')}
      </AppText>
      {activity.length >= 2 && (
        <View
          accessible
          accessibilityLabel={`${t('dashActivityCaption')}: ${activity
            .map((m) => t('dashActivityMonth', { month: monthLabel(m.month), count: m.games }))
            .join(', ')}`}
          style={{ height: 140, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}
        >
          {activity.map((m) => (
            <View
              key={m.month}
              style={{
                flex: 1,
                height: '100%',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 4,
              }}
            >
              <AppText style={{ fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] }}>
                {m.games}
              </AppText>
              <View
                style={{
                  width: '100%',
                  maxWidth: 40,
                  height: `${(m.games / max) * 70}%`,
                  minHeight: m.games ? 4 : 0,
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                  backgroundColor: colors.brand,
                }}
              />
              <AppText muted style={{ fontSize: 12, textTransform: 'capitalize' }}>
                {monthLabel(m.month)}
              </AppText>
            </View>
          ))}
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Stat label={t('dashActivityGames')} value={String(stats.totalGames)} />
        <Stat
          label={t('dashActivityTurn')}
          value={stats.averageWinningTurn != null ? number.format(stats.averageWinningTurn) : '—'}
        />
        <Stat
          label={t('dashActivityDuration')}
          value={
            stats.averageDurationMinutes != null
              ? t('dashActivityMinutes', { count: Math.round(stats.averageDurationMinutes) })
              : '—'
          }
        />
      </View>
    </Card>
  );
}

/**
 * Retrospectiva do ano (17.1), como no painel do site: de dezembro (o ano em andamento) a janeiro,
 * se o grupo jogou. Abre a página do site no navegador (a mesma que se compartilha).
 */
function YearRecap({ groupId, hasGames }: { groupId: string; hasGames: boolean }) {
  const now = new Date();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const year = hasGames ? recapYear(now, timeZone) : null;
  if (!year) return null;
  const current = String(now.getFullYear()) === year;
  return (
    <Card style={{ gap: 10 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t('yearlyLink', { year })}
      </AppText>
      <AppText muted>{t(current ? 'yearlyPanelTextPartial' : 'yearlyPanelText')}</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button
          label={t('yearlyPanelCta')}
          icon="events"
          onPress={() => void openMonthlyRecap(groupId, year)}
        />
        {/* O ano de cada pessoa, em todos os grupos dela (página do site). */}
        <Button
          label={t('yearlyMine')}
          icon="profile"
          variant="secondary"
          onPress={() => void openYearRecap(year)}
        />
      </View>
    </Card>
  );
}

/** "Com quem você ainda não jogou" (como no site): até 3 pessoas, primeiro quem vai no próximo. */
function Partners({ hints }: { hints: PartnerHint[] | null }) {
  if (!hints || hints.length === 0) return null;
  return (
    <Card style={{ gap: 8 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t('partnersTitle')}
      </AppText>
      <AppText muted>{t('partnersHint')}</AppText>
      {hints.map((h) => {
        const text = h.lastPlayedAt
          ? t('partnersSince', { name: h.name, date: formatDate(h.lastPlayedAt) })
          : t('partnersNever', { name: h.name });
        return (
          <Pressable
            key={h.userId}
            accessibilityRole="link"
            accessibilityLabel={h.confirmedNext ? `${text} ${t('partnersGoingNext')}` : text}
            onPress={() => router.push({ pathname: '/jogadores/[id]', params: { id: h.userId } })}
            style={({ pressed }) => ({
              opacity: pressed ? 0.7 : 1,
              minHeight: 44,
              justifyContent: 'center',
            })}
          >
            <AppText>{text}</AppText>
            {h.confirmedNext && <AppText muted>{t('partnersGoingNext')}</AppText>}
          </Pressable>
        );
      })}
    </Card>
  );
}

/** Rivalidades (8.11): maior rival e freguês, com no mínimo 3 partidas juntos. */
function Rivalries({ stats, userId }: { stats: GroupStats | null; userId: string }) {
  if (!stats?.headToHead) return null;
  const { rival, prey } = rivalriesFor(stats.headToHead, userId);
  if (!rival && !prey) return null;
  const nameOf = (id: string) => stats.players.find((p) => p.userId === id)?.name ?? '';
  const items = [
    rival
      ? {
          id: rival.opponentId,
          text: t('rivalryRival', {
            name: nameOf(rival.opponentId),
            losses: rival.losses,
            games: rival.games,
          }),
        }
      : null,
    prey
      ? {
          id: prey.opponentId,
          text: t('rivalryPrey', {
            name: nameOf(prey.opponentId),
            wins: prey.wins,
            games: prey.games,
          }),
        }
      : null,
  ].filter((x): x is { id: string; text: string } => x !== null);
  return (
    <Card style={{ gap: 8 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t('rivalriesTitle')}
      </AppText>
      <AppText muted>{t('rivalriesHint')}</AppText>
      {items.map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="link"
          accessibilityLabel={item.text}
          onPress={() => router.push({ pathname: '/jogadores/[id]', params: { id: item.id } })}
          style={({ pressed }) => ({
            opacity: pressed ? 0.7 : 1,
            minHeight: 44,
            justifyContent: 'center',
          })}
        >
          <AppText>{item.text}</AppText>
        </Pressable>
      ))}
    </Card>
  );
}

/** Painel (paridade com /painel do site): próximo encontro, seus números, pódio, horários e comandantes. */
export default function DashboardScreen() {
  const layout = useLayout();
  const { group, loading: loadingGroup, error: groupError, reload } = useGroup();
  const { data: session } = authClient.useSession();
  const events = useAsync(
    () => (group ? api.events.list(group.id, 'upcoming') : Promise.resolve([])),
    [group?.id],
  );
  const ranking = useAsync(
    () => (group ? api.ranking.get(group.id) : Promise.resolve(null)),
    [group?.id],
  );
  const stats = useAsync(
    () => (group ? api.stats.get(group.id) : Promise.resolve(null)),
    [group?.id],
  );
  const windows = useAsync(
    () => (group ? api.availability.windows(group.id) : Promise.resolve(null)),
    [group?.id],
  );
  // Detalhe do próximo encontro (quem confirmou e a sua resposta), para o destaque.
  const nextId = events.data?.[0]?.id ?? null;
  const nextDetail = useAsync(
    () => (nextId ? api.events.get(nextId) : Promise.resolve(null)),
    [nextId],
  );
  const partners = useAsync(
    () => (group ? api.groups.partners(group.id) : Promise.resolve(null)),
    [group?.id],
  );
  const refresh = () => {
    void Promise.all([
      events.refresh(),
      nextDetail.refresh(),
      ranking.refresh(),
      stats.refresh(),
      windows.refresh(),
      partners.refresh(),
    ]);
  };
  useRefreshOnFocus(refresh);

  if (loadingGroup) return <Loading />;
  if (groupError) return <ErrorState error={groupError} onRetry={() => void reload()} />;
  if (!group) return <NoGroup />;
  if (events.loading || ranking.loading) return <Loading />;
  if (events.error) return <ErrorState error={events.error} onRetry={refresh} />;
  const upcoming = events.data ?? [];
  const firstName = session?.user.name?.split(' ')[0] ?? '';
  const userId = session?.user.id ?? '';
  const me = ranking.data?.standings.find((st) => st.userId === userId) ?? null;
  const mine = stats.data?.players.find((p) => p.userId === userId) ?? null;

  return (
    <>
      <Aura />
      {/* Conquistas ganhas desde a última visita (abre sozinha). */}
      <NewAchievements />
      <ScrollView
        contentContainerStyle={[layout.contentStyle, { gap: 12 }]}
        refreshControl={
          <RefreshControl
            refreshing={events.refreshing || ranking.refreshing || stats.refreshing}
            onRefresh={refresh}
          />
        }
      >
        <DashboardHero
          groupName={group.name}
          firstName={firstName}
          welcome={isNewMember(group.joinedAt, new Date()) ? t('dashWelcomeNew') : undefined}
          art={stats.data?.commanders.find((c) => c.artUri)?.artUri ?? null}
          event={upcoming[0]}
          detail={nextDetail.data ?? null}
          userId={userId}
        />
        <BetaBanner groupId={group.id} />
        <YearRecap groupId={group.id} hasGames={(stats.data?.totalGames ?? 0) > 0} />
        <AppText accessibilityRole="header" style={[styles.sectionTitle, { fontSize: 21 }]}>
          {t('dashYourNumbers')}
        </AppText>
        <NumberTiles
          me={me}
          playerCount={ranking.data?.standings.length ?? 0}
          streak={mine?.currentStreak ?? 0}
          bestStreak={mine?.bestStreak ?? 0}
        />
        <RecentForm recent={mine?.recent ?? []} />
        {/* Tablet: duas colunas; celular: a mesma ordem, uma embaixo da outra. */}
        <SplitColumns
          left={
            <>
              <Podium ranking={ranking.data} />
              {/* Desafio do dia (17.6). */}
              <DailyCard />
              <Rivalries stats={stats.data} userId={userId} />
              <Partners hints={partners.data} />
              <Activity stats={stats.data} />
            </>
          }
          right={
            <>
              <Windows windows={windows.data} />
              <Commanders stats={stats.data} />
              {upcoming.length > 1 && (
                <Card style={{ gap: 8 }}>
                  <AppText accessibilityRole="header" style={styles.sectionTitle}>
                    {t('dashMoreEvents')}
                  </AppText>
                  {upcoming.slice(1, 4).map((e) => (
                    <Pressable
                      key={e.id}
                      accessibilityRole="link"
                      accessibilityLabel={`${e.title}, ${formatDateTime(e.startsAt)}`}
                      onPress={() =>
                        router.push({ pathname: '/encontros/[id]', params: { id: e.id } })
                      }
                      style={({ pressed }) => ({ minHeight: 44, opacity: pressed ? 0.8 : 1 })}
                    >
                      <AppText style={{ fontWeight: '600' }}>{e.title}</AppText>
                      <AppText muted>{formatDateTime(e.startsAt)}</AppText>
                    </Pressable>
                  ))}
                </Card>
              )}
            </>
          }
        />
      </ScrollView>
    </>
  );
}
