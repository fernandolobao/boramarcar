import type { DeckPerformance } from '@boramarcar/api-client';
import { View } from 'react-native';
import { RecentForm } from '@/components/dashboard';
import { CardNameButton } from '@/components/deck/card-name';
import { AppText, Card, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { formatPercent, t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useAsync } from '@/lib/use-async';

type Matchup = DeckPerformance['best'][number];

/** Um confronto: cada comandante abre a carta; o placar em texto. */
function MatchupRow({ m }: { m: Matchup }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
      {m.commander.split(' & ').map((name, i) => (
        <View key={name} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {i > 0 && <AppText>&</AppText>}
          <CardNameButton name={name} />
        </View>
      ))}
      <AppText muted>
        {t('perfVsRecord', { wins: m.wins, games: m.games, rate: formatPercent(m.winRate) })}
      </AppText>
    </View>
  );
}

/** Um número com rótulo e dica (como o `Stat` do site). */
function Tile({ label, value, hint }: { label: string; value: string; hint: string }) {
  const colors = useColors();
  return (
    <View
      style={{
        flexBasis: '47%',
        flexGrow: 1,
        borderRadius: 12,
        padding: 10,
        gap: 2,
        backgroundColor: colors.background,
      }}
      accessible
      accessibilityLabel={`${label}: ${value}. ${hint}`}
    >
      <AppText muted style={{ fontSize: 13 }}>
        {label}
      </AppText>
      <AppText style={{ fontSize: 22, fontWeight: '700' }}>{value}</AppText>
      <AppText muted style={{ fontSize: 12 }}>
        {hint}
      </AppText>
    </View>
  );
}

/**
 * Desempenho do deck nas partidas (17.9, como no site): vitórias contra o esperado pelo tamanho
 * das mesas, turno das vitórias, começando ou não, últimos resultados e os confrontos. Some
 * quando o deck ainda não jogou nos grupos de quem vê.
 */
export function DeckPerformanceCard({ deckId }: { deckId: string }) {
  const perf = useAsync(() => api.decks.performance(deckId), [deckId]);
  const p = perf.data;
  if (!p || p.games === 0) return null;
  const diff = p.winRate - p.expectedWinRate;
  const verdict =
    Math.abs(diff) < 0.03 ? t('perfEven') : diff > 0 ? t('perfAbove') : t('perfBelow');
  return (
    <>
      <Card style={{ gap: 12 }}>
        <AppText accessibilityRole="header" style={styles.sectionTitle}>
          {t('perfTitle')}
        </AppText>
        <AppText muted>{t('perfIntro')}</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Tile
            label={t('perfWins')}
            value={formatPercent(p.winRate)}
            hint={t('perfWinsHint', { wins: p.wins, games: p.games })}
          />
          <Tile label={t('perfExpected')} value={formatPercent(p.expectedWinRate)} hint={verdict} />
          <Tile
            label={t('perfAverageWinTurn')}
            value={p.averageWinTurn === null ? '—' : String(p.averageWinTurn)}
            hint={p.fastestWin ? t('perfFastest', { turn: p.fastestWin }) : t('perfNoTurn')}
          />
          <Tile
            label={t('perfOnThePlay')}
            value={p.onThePlay.games ? formatPercent(p.onThePlay.winRate) : '—'}
            hint={
              p.onThePlay.games || p.onTheDraw.games
                ? t('perfOnTheDrawHint', {
                    play: p.onThePlay.games,
                    draw: p.onTheDraw.games ? formatPercent(p.onTheDraw.winRate) : '—',
                  })
                : t('perfNoFirst')
            }
          />
        </View>
        {/* Vitórias por mulligan (17.9): só partidas com os mulligans registrados. */}
        {p.byMulligans.length > 0 && (
          <View style={{ gap: 4 }}>
            <AppText accessibilityRole="header" style={{ fontWeight: '700' }}>
              {t('perfByMulligans')}
            </AppText>
            {p.byMulligans.map((m) => (
              <AppText key={m.mulligans}>
                <AppText style={{ fontWeight: '600' }}>
                  {t(
                    m.mulligans === 0
                      ? 'perfMulligan0'
                      : m.mulligans === 1
                        ? 'perfMulligan1'
                        : 'perfMulligan2',
                  )}
                  :{' '}
                </AppText>
                {t('perfMulliganRecord', {
                  rate: formatPercent(m.winRate),
                  wins: m.wins,
                  games: m.games,
                })}
              </AppText>
            ))}
          </View>
        )}
        {(p.best.length > 0 || p.worst.length > 0) && (
          <View style={{ gap: 10 }}>
            <View style={{ gap: 4 }}>
              <AppText accessibilityRole="header" style={{ fontWeight: '700' }}>
                {t('perfBest')}
              </AppText>
              {p.best.length ? (
                p.best.map((m) => <MatchupRow key={m.commander} m={m} />)
              ) : (
                <AppText muted>{t('perfNone')}</AppText>
              )}
            </View>
            <View style={{ gap: 4 }}>
              <AppText accessibilityRole="header" style={{ fontWeight: '700' }}>
                {t('perfWorst')}
              </AppText>
              {p.worst.length ? (
                p.worst.map((m) => <MatchupRow key={m.commander} m={m} />)
              ) : (
                <AppText muted>{t('perfNone')}</AppText>
              )}
            </View>
          </View>
        )}
        <AppText muted style={{ fontSize: 12 }}>
          {t('perfNote')}
        </AppText>
      </Card>
      <RecentForm recent={p.recent} />
    </>
  );
}
