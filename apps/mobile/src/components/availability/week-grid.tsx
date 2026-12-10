import { buildWeekGrid, weekStartFor } from '@boramarcar/core/availability';
import { zonedLocalToUtc } from '@boramarcar/core/time';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppText, Button, Card, Loading, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { locale, t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useAsync } from '@/lib/use-async';

const DAY = 86_400_000;
const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
const dayDate = (day: string) => new Date(`${day}T12:00:00Z`);
const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });

type Mine = 'none' | 'once' | 'weekly';

/**
 * Grade da semana (como no site): 7 dias × horas, cada célula com quantas pessoas podem jogar.
 * Tocar marca ou desmarca a própria disponibilidade naquela hora (as da regra semanal não mudam
 * aqui). O toque muda a célula na hora; cada toque grava sozinho (os da mesma célula em fila) e a
 * semana recarrega quando não sobra pedido.
 */
export function WeekGrid({
  groupId,
  userId,
  timeZone,
  onChanged,
}: {
  groupId: string;
  userId: string;
  timeZone: string;
  /** Depois de gravar: recarrega o resto da tela (horários em que a mesa fecha). */
  onChanged: () => void;
}) {
  const colors = useColors();
  const currentWeek = weekStartFor(new Date(), timeZone);
  const [weekStart, setWeekStart] = useState(currentWeek);
  const week = useAsync(async () => {
    const from = zonedLocalToUtc(`${weekStart}T00:00`, timeZone);
    const to = zonedLocalToUtc(`${addDays(weekStart, 7)}T00:00`, timeZone);
    const [slots, members, settings] = await Promise.all([
      api.availability.list(groupId, { from, to }),
      api.groups.members(groupId),
      api.groups.settings(groupId),
    ]);
    const grid = buildWeekGrid({
      weekStart,
      timeZone,
      currentUserId: userId,
      slots: slots.map((s) => ({
        userId: s.userId,
        start: s.startsAt,
        end: s.endsAt,
        kind: s.kind,
      })),
    });
    return {
      weekStart,
      grid,
      names: new Map(members.map((m) => [m.userId, m.name])),
      min: settings.tableSize,
    };
  }, [groupId, weekStart, timeZone, userId]);

  const [optimistic, setOptimistic] = useState<Map<string, Mine>>(() => new Map());
  const [error, setError] = useState('');
  const queues = useRef(new Map<string, Promise<unknown>>());
  const inFlight = useRef(0);

  // Só a semana pedida (ao trocar de semana, a anterior não fica tocável enquanto carrega).
  const grid = week.data?.weekStart === weekStart ? week.data.grid : undefined;
  const mineOf = (d: number, h: number): Mine =>
    optimistic.get(`${weekStart}:${d}:${h}`) ?? grid!.cells[d]![h]!.mine;

  const toggle = (d: number, h: number) => {
    if (!grid) return;
    const cell = grid.cells[d]![h]!;
    const mine = mineOf(d, h);
    if (mine === 'weekly') return;
    const key = `${weekStart}:${d}:${h}`;
    const next: Mine = mine === 'none' ? 'once' : 'none';
    setError('');
    setOptimistic((m) => new Map(m).set(key, next));
    inFlight.current += 1;
    const previous = queues.current.get(key) ?? Promise.resolve();
    const request = previous
      .catch(() => undefined)
      .then(() =>
        api.availability.setRange(groupId, {
          start: cell.start,
          end: cell.end,
          available: next === 'once',
        }),
      )
      .catch(() => {
        // Falhou: a célula volta ao que era e o erro aparece embaixo da grade.
        setOptimistic((m) => new Map(m).set(key, mine));
        setError(t('loadError'));
      })
      .finally(() => {
        inFlight.current -= 1;
        if (queues.current.get(key) === request) queues.current.delete(key);
        if (inFlight.current === 0) {
          void week.refresh().then(() => setOptimistic(new Map()));
          onChanged();
        }
      });
    queues.current.set(key, request);
  };

  const go = (start: string) => {
    setOptimistic(new Map());
    setError('');
    setWeekStart(start);
  };

  return (
    <Card style={{ gap: 10 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t('availGridTitle')}
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button
          label={t('availGridPrevious')}
          icon="previous"
          variant="secondary"
          onPress={() => go(addDays(weekStart, -7))}
        />
        {weekStart !== currentWeek && (
          <Button
            label={t('availGridThisWeek')}
            variant="secondary"
            onPress={() => go(currentWeek)}
          />
        )}
        <Button
          label={t('availGridNext')}
          icon="next"
          variant="secondary"
          onPress={() => go(addDays(weekStart, 7))}
        />
      </View>
      <AppText muted>{t('availGridHint')}</AppText>
      {week.data && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 }}>
          <Legend
            swatch={{ backgroundColor: colors.brand }}
            label={t('availGridFull', { min: week.data.min })}
          />
          <Legend
            swatch={{ borderWidth: 2, borderColor: colors.text }}
            label={t('availGridMine')}
          />
          <Legend symbol="↻" label={t('availGridWeekly')} />
        </View>
      )}
      {!grid || !week.data ? (
        week.error ? (
          <AppText accessibilityRole="alert">{t('loadError')}</AppText>
        ) : (
          <Loading />
        )
      ) : (
        <View
          accessibilityLabel={t('availGridCaption', {
            start: fmt({ day: '2-digit', month: 'short' }).format(dayDate(grid.days[0]!)),
            end: fmt({ day: '2-digit', month: 'short' }).format(dayDate(grid.days[6]!)),
          })}
          style={{ gap: 3 }}
        >
          <View style={{ flexDirection: 'row', gap: 3 }}>
            <View style={{ width: 34 }} />
            {grid.days.map((day) => (
              <View
                key={day}
                style={{ flex: 1, alignItems: 'center' }}
                importantForAccessibility="no-hide-descendants"
                accessibilityElementsHidden
              >
                <AppText style={{ fontSize: 12, fontWeight: '600', textTransform: 'capitalize' }}>
                  {fmt({ weekday: 'short' }).format(dayDate(day)).replace('.', '')}
                </AppText>
                <AppText muted style={{ fontSize: 11 }}>
                  {fmt({ day: '2-digit', month: '2-digit' }).format(dayDate(day))}
                </AppText>
              </View>
            ))}
          </View>
          {grid.hours.map((hour, h) => (
            <View key={hour} style={{ flexDirection: 'row', gap: 3, alignItems: 'center' }}>
              <AppText
                muted
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={{
                  width: 34,
                  fontSize: 12,
                  textAlign: 'right',
                  fontVariant: ['tabular-nums'],
                }}
              >
                {`${String(hour).padStart(2, '0')}h`}
              </AppText>
              {grid.days.map((day, d) => {
                const cell = grid.cells[d]![h]!;
                const mine = mineOf(d, h);
                // Contagem com o toque ainda não confirmado (±1 da própria pessoa).
                const count =
                  cell.userIds.length +
                  (cell.mine === 'none' && mine !== 'none'
                    ? 1
                    : cell.mine !== 'none' && mine === 'none'
                      ? -1
                      : 0);
                const full = count >= week.data!.min;
                const names = cell.userIds.map((id) => week.data!.names.get(id) ?? id).join(', ');
                const label = t('availGridCell', {
                  day: fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(dayDate(day)),
                  time: `${String(hour).padStart(2, '0')}h`,
                  people:
                    count === 0
                      ? t('availGridNobody')
                      : count === 1
                        ? t('availGridOne')
                        : t('availGridMany', { count }),
                  names: count && names ? ` (${names})` : '',
                  mine: t(
                    mine === 'once'
                      ? 'availGridMineOnce'
                      : mine === 'weekly'
                        ? 'availGridMineWeekly'
                        : 'availGridMineNone',
                  ),
                });
                return (
                  <Pressable
                    key={day}
                    accessibilityRole="togglebutton"
                    accessibilityLabel={label}
                    accessibilityState={{ checked: mine !== 'none', disabled: mine === 'weekly' }}
                    onPress={() => toggle(d, h)}
                    style={({ pressed }) => ({
                      flex: 1,
                      height: 32,
                      borderRadius: 6,
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexDirection: 'row',
                      gap: 1,
                      opacity: pressed ? 0.7 : 1,
                      backgroundColor: full
                        ? colors.brand
                        : count
                          ? colors.brandSoft
                          : colors.surfaceMuted,
                      borderWidth: mine !== 'none' ? 2 : 0,
                      borderColor: colors.text,
                    })}
                  >
                    <AppText
                      style={{
                        fontSize: 12,
                        fontWeight: full ? '700' : '500',
                        fontVariant: ['tabular-nums'],
                        color: full
                          ? colors.brandText
                          : count
                            ? colors.brandSoftText
                            : colors.muted,
                      }}
                    >
                      {count ? String(count) : ''}
                      {mine === 'weekly' ? '↻' : ''}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      )}
      {error ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger, fontWeight: '600' }}>
          {error}
        </AppText>
      ) : null}
    </Card>
  );
}

function Legend({ label, swatch, symbol }: { label: string; swatch?: object; symbol?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {symbol ? (
        <AppText accessibilityElementsHidden importantForAccessibility="no">
          {symbol}
        </AppText>
      ) : (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[{ width: 12, height: 12, borderRadius: 3 }, swatch]}
        />
      )}
      <AppText style={{ fontSize: 12 }}>{label}</AppText>
    </View>
  );
}
