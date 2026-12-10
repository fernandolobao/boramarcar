import {
  getEventDetail,
  getBetaBanner,
  getDailyView,
  getOnboardingChecklist,
  getGroupRanking,
  getGroupStats,
  listEvents,
  listNewAchievements,
  listPartnerHints,
  suggestGameWindows,
  TABLE_SIZE,
} from '@boramarcar/db';
import Image from 'next/image';
import Link from 'next/link';
import { StackSections } from '@/components/stack-sections';
import type { ReactNode } from 'react';

/** Junta as seções que existem em pares (as linhas da grade em telas largas). */
function pairs(sections: ReactNode[]): ReactNode[][] {
  const present = sections.filter(Boolean);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < present.length; i += 2) rows.push(present.slice(i, i + 2));
  return rows;
}
import { getFormatter, getLocale, getTimeZone, getTranslations } from 'next-intl/server';
import { CreateEventFromWindowButton } from '@/components/availability-forms';
import { CardNames } from '@/components/card-dialog';
import { Icon } from '@/components/icons';
import { PlayerLink, PlayerLinks } from '@/components/player-link';
import { getDb } from '@/server/db';
import { navMetadata } from '@/server/metadata';
import { requireUserAndGroup } from '@/server/require-group';
import { EmptyState } from '@/components/empty-state';
import { BETA_WEEKS } from '@boramarcar/core';
import { isNewMember, recapYear, rivalriesFor } from '@boramarcar/core/integration';
import { utcToZonedLocalInput } from '@boramarcar/core/time';
import { BetaBanner } from '@/components/beta-banner';
import { FirstSteps } from '@/components/first-steps';
import { NewAchievements } from '@/components/new-achievements';
import { Stat } from '@/components/ds/stat';
import { HeroArt } from '@/components/hero-art';
import { AvatarImage } from '@/components/avatar-image';

export const generateMetadata = navMetadata('dashboard');

const DAY = 24 * 60 * 60 * 1000;

/** Fotos de quem confirmou (ou as iniciais, sem foto); decorativas: os nomes estão em texto ao lado. */
function Avatars({
  people,
  max = 6,
}: {
  people: readonly { name: string; image?: string | null }[];
  max?: number;
}) {
  const shown = people.slice(0, max);
  return (
    <span className="flex -space-x-2" aria-hidden="true">
      {shown.map((p, i) => (
        <span
          key={`${p.name}-${i}`}
          className="relative inline-flex size-9 items-center justify-center overflow-hidden rounded-full bg-pergaminho text-xs font-bold text-arcano ring-2 ring-arcano"
        >
          <AvatarImage name={p.name} image={p.image} sizes="36px" />
        </span>
      ))}
      {people.length > max && (
        <span className="inline-flex size-9 items-center justify-center rounded-full bg-eter text-xs font-bold text-white ring-2 ring-arcano">
          +{people.length - max}
        </span>
      )}
    </span>
  );
}

/** Anel de aproveitamento (decorativo: o valor está em texto ao lado). */
function Ring({ value }: { value: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 64 64"
      className="hidden size-16 shrink-0 -rotate-90 sm:block"
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r={r} fill="none" strokeWidth="8" className="stroke-surface-muted" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${Math.max(0, Math.min(1, value)) * c} ${c}`}
        className="stroke-primary"
      />
    </svg>
  );
}

function Tile({
  icon,
  label,
  value,
  detail,
  children,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  value: string;
  detail?: string;
  children?: React.ReactNode;
}) {
  return (
    <li className="card relative flex items-center gap-4 overflow-hidden p-3 sm:p-4">
      {/* Ícone grande e apagado no canto: textura, não um "botão" de painel genérico. */}
      <Icon
        name={icon}
        className="pointer-events-none absolute -end-3 -bottom-3 size-20 text-fg opacity-[0.06]"
      />
      {children}
      <div className="relative min-w-0">
        <p className="text-xs font-semibold tracking-wider text-fg-muted uppercase">{label}</p>
        <p className="font-display text-4xl leading-tight font-semibold tabular-nums">{value}</p>
        {detail && <p className="muted text-sm">{detail}</p>}
      </div>
    </li>
  );
}

/**
 * Painel: o próximo encontro em destaque, os seus números (posição, pontos, aproveitamento,
 * sequência e últimas partidas), o pódio, a atividade do grupo, os melhores horários e os
 * comandantes em alta. Nomes de jogadores levam ao perfil; nomes de cartas abrem a carta.
 */
export default async function DashboardPage() {
  const { user, group } = await requireUserAndGroup();
  const db = getDb();
  const now = new Date();
  const timeZone = await getTimeZone();
  const dailyLocale = (await getLocale()) === 'en' ? 'en' : 'pt-BR';
  const [events, windows, ranking, stats, onboarding, beta, partners, fresh, daily] =
    await Promise.all([
      listEvents(db, {
        groupId: group.id,
        userId: user.id,
        when: 'upcoming',
        now,
        includeCancelled: false,
      }),
      suggestGameWindows(db, {
        groupId: group.id,
        userId: user.id,
        from: now,
        to: new Date(now.getTime() + 21 * DAY),
      }),
      getGroupRanking(db, { groupId: group.id, userId: user.id }),
      getGroupStats(db, { groupId: group.id, userId: user.id, now, timeZone }),
      getOnboardingChecklist(db, { userId: user.id, groupId: group.id, now }),
      getBetaBanner(db, { userId: user.id, groupId: group.id, now }),
      listPartnerHints(db, { groupId: group.id, userId: user.id, now }),
      listNewAchievements(db, { userId: user.id, now }),
      // Desafio do dia (17.6): só o resumo; a pergunta fica na página dele.
      getDailyView(db, { userId: user.id, locale: dailyLocale, now }).catch(() => null),
    ]);
  const showFirstSteps = !onboarding.dismissed && onboarding.completed < onboarding.steps.length;
  const next = events[0]
    ? await getEventDetail(db, { eventId: events[0].id, userId: user.id }).catch(() => null)
    : null;
  const t = await getTranslations('dashboard');
  const td = await getTranslations('daily');
  const tc = await getTranslations('common');
  const te = await getTranslations('events');
  const format = await getFormatter();
  const percent = (v: number) => format.number(v, { style: 'percent', maximumFractionDigits: 0 });

  const me = ranking.standings.find((s) => s.userId === user.id) ?? null;
  const mine = stats.players.find((p) => p.userId === user.id) ?? null;
  const confirmed = next?.participants.filter((p) => p.rsvp === 'yes') ?? [];
  const maybe = next?.participants.filter((p) => p.rsvp === 'maybe') ?? [];
  const myRsvp = next?.participants.find((p) => p.userId === user.id)?.rsvp ?? null;
  const podium = ranking.standings.slice(0, 3);
  // Atividade a partir do primeiro mês com partidas: meses zerados antes disso só ocupam espaço.
  const firstActive = stats.activity.findIndex((m) => m.games > 0);
  const activity = firstActive < 0 ? [] : stats.activity.slice(firstActive);
  const maxMonth = Math.max(1, ...activity.map((m) => m.games));
  const monthLabel = (month: string) =>
    format.dateTime(new Date(`${month}-15T12:00:00Z`), { month: 'short', timeZone: 'UTC' });
  // Retrospectiva do ano (17.1): de dezembro (o ano em andamento) a janeiro, se o grupo jogou.
  const year = stats.totalGames > 0 ? recapYear(now, timeZone) : null;
  const tm = await getTranslations('monthly');
  const tp = await getTranslations('personal');
  const recent = mine?.recent ?? [];
  const count = (r: string) => recent.filter((x) => x === r).length;
  const heroArt = stats.commanders.find((c) => c.artUri)?.artUri ?? null;
  const rivalries = rivalriesFor(stats.headToHead, user.id);
  const nameOf = (id: string) => stats.players.find((p) => p.userId === id)?.name ?? '';

  // Pódio.
  const podiumSection = (
    <section className="card" aria-labelledby="painel-podio">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 id="painel-podio" className="section-title mb-0">
          {t('podium')}
        </h2>
        <Link
          href="/ranking"
          className="text-sm font-medium text-link underline-offset-2 hover:underline"
        >
          {t('fullRanking')}
        </Link>
      </div>
      {podium.length === 0 ? (
        <EmptyState sigil="ranking">{t('noRanking')}</EmptyState>
      ) : (
        <ol className="grid grid-cols-3 items-end gap-2 text-center">
          {[podium[1], podium[0], podium[2]].map((s, i) => {
            if (!s) return <li key={`empty-${i}`} aria-hidden="true" />;
            const place = s.position;
            // Ouro, prata e bronze em degradê metálico; o 1º lugar com coroa e um reflexo.
            const style =
              place === 1
                ? 'h-32 podium-gold'
                : place === 2
                  ? 'h-24 podium-silver'
                  : 'h-20 podium-bronze';
            return (
              <li key={s.userId} className="flex flex-col items-center gap-2" style={{ order: i }}>
                {place === 1 && <Icon name="champion" className="size-6 text-accent-text" />}
                <span className="text-sm font-semibold">
                  <PlayerLink userId={s.userId} name={s.name} />
                </span>
                <span className="muted text-xs">{t('pointsShort', { count: s.points })}</span>
                <span
                  className={`flex w-full items-start justify-center rounded-t-xl pt-2 font-display text-3xl font-semibold ${style}`}
                >
                  {place}º
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
  // Desafio do dia (17.6): a pergunta de hoje, se já respondeu e a sequência.
  const dailySection = daily ? (
    <section className="card flex flex-col gap-3" aria-labelledby="painel-desafio">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="painel-desafio" className="section-title mb-0">
          {td('title')}
        </h2>
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Icon name="streak" />
          {td('streak', { count: daily.streak })}
        </p>
      </div>
      {/* A pergunta é o destaque do cartão: o tipo em cima, o título grande. */}
      <div className="space-y-1">
        <p className="muted text-sm">{td(`kind.${daily.question.kind}`)}</p>
        <p className="font-display text-2xl font-semibold leading-tight">{daily.question.title}</p>
      </div>
      <p className="muted text-sm">
        {daily.answer
          ? td('todayDone', { correct: String(daily.answer.correct) })
          : td('todayPending')}
      </p>
      <Link
        href="/aprender/desafio-do-dia"
        className={`${daily.answer ? 'btn-secondary' : 'btn-primary'} mt-auto self-start`}
      >
        <Icon name="learn" />
        {daily.answer ? td('see') : td('play')}
      </Link>
    </section>
  ) : null;
  // Rivalidades (8.11): maior rival e freguês, com no mínimo 3 partidas juntos.
  const rivalriesSection =
    rivalries.rival || rivalries.prey ? (
      <section className="card" aria-labelledby="painel-rivalidades">
        <h2 id="painel-rivalidades" className="section-title">
          {t('rivalries.title')}
        </h2>
        <p className="muted mb-3">{t('rivalries.hint')}</p>
        <ul className="space-y-2">
          {rivalries.rival && (
            <li className="flex items-start gap-2">
              <Icon name="games" className="mt-0.5 shrink-0 text-fg-muted" />
              <span>
                {t.rich('rivalries.rival', {
                  losses: rivalries.rival.losses,
                  games: rivalries.rival.games,
                  name: () => (
                    <PlayerLink
                      userId={rivalries.rival!.opponentId}
                      name={nameOf(rivalries.rival!.opponentId)}
                    />
                  ),
                })}
              </span>
            </li>
          )}
          {rivalries.prey && (
            <li className="flex items-start gap-2">
              <Icon name="winner" className="mt-0.5 shrink-0 text-fg-muted" />
              <span>
                {t.rich('rivalries.prey', {
                  wins: rivalries.prey.wins,
                  games: rivalries.prey.games,
                  name: () => (
                    <PlayerLink
                      userId={rivalries.prey!.opponentId}
                      name={nameOf(rivalries.prey!.opponentId)}
                    />
                  ),
                })}
              </span>
            </li>
          )}
        </ul>
      </section>
    ) : null;
  // Com quem você ainda não jogou: misturar a mesa.
  const partnersSection =
    partners.hints.length > 0 ? (
      <section className="card" aria-labelledby="painel-parceiros">
        <h2 id="painel-parceiros" className="section-title">
          {t('partners.title')}
        </h2>
        <p className="muted mb-3">{t('partners.hint')}</p>
        <ul className="space-y-2">
          {partners.hints.map((h) => (
            <li key={h.userId} className="flex items-start gap-2">
              <Icon name="group" className="mt-0.5 shrink-0 text-fg-muted" />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  {h.lastPlayedAt
                    ? t.rich('partners.since', {
                        when: format.relativeTime(h.lastPlayedAt, now),
                        name: () => <PlayerLink userId={h.userId} name={h.name} />,
                      })
                    : t.rich('partners.never', {
                        name: () => <PlayerLink userId={h.userId} name={h.name} />,
                      })}
                </span>
                {h.confirmedNext && (
                  <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium">
                    {t('partners.goingNext')}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    ) : null;
  // Atividade do grupo.
  const activitySection = (
    <section className="card" aria-labelledby="painel-atividade">
      <h2 id="painel-atividade" className="section-title">
        {t('activity')}
      </h2>
      {/* Barras decorativas (com 2 meses ou mais); os números estão na tabela para leitores de tela. */}
      {activity.length >= 2 && (
        <div className="flex h-36 items-end gap-2" aria-hidden="true">
          {activity.map((m) => (
            <div
              key={m.month}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              title={`${monthLabel(m.month)}: ${t('gamesCount', { count: m.games })}`}
            >
              <span className="text-xs font-semibold tabular-nums">{m.games}</span>
              <span
                className="w-full max-w-10 rounded-t bg-primary"
                style={{ height: `${(m.games / maxMonth) * 100}%`, minHeight: m.games ? 4 : 0 }}
              />
              <span className="muted text-xs capitalize">{monthLabel(m.month)}</span>
            </div>
          ))}
        </div>
      )}
      {activity.length > 0 && (
        <table className="sr-only">
          <caption>{t('activityCaption')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('month')}</th>
              <th scope="col">{t('games')}</th>
            </tr>
          </thead>
          <tbody>
            {activity.map((m) => (
              <tr key={m.month}>
                <th scope="row">{monthLabel(m.month)}</th>
                <td>{m.games}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <dl className={`grid grid-cols-3 gap-2 text-center ${activity.length >= 2 ? 'mt-4' : ''}`}>
        <Stat size="sm" label={t('totalGames')} value={String(stats.totalGames)} />
        <Stat
          size="sm"
          label={t('avgTurn')}
          value={
            stats.averageWinningTurn != null
              ? format.number(stats.averageWinningTurn, { maximumFractionDigits: 1 })
              : '—'
          }
        />
        <Stat
          size="sm"
          label={t('avgDuration')}
          value={
            stats.averageDurationMinutes != null
              ? tc('minutes', { count: Math.round(stats.averageDurationMinutes) })
              : '—'
          }
        />
      </dl>
    </section>
  );
  // Melhores horários.
  const hoursSection = (
    <section className="card" aria-labelledby="painel-horarios">
      <h2 id="painel-horarios" className="section-title">
        {t('bestWindows')}
      </h2>
      {windows.length === 0 ? (
        <EmptyState sigil="event">{t('noWindows')}</EmptyState>
      ) : (
        <ul className="space-y-4">
          {windows.slice(0, 3).map((w) => (
            <li
              key={`${w.start.toISOString()}-${w.locationId}`}
              className="flex flex-col items-start gap-3 border-s-4 border-accent ps-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {format.dateTimeRange(w.start, w.end, {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
                <p className="muted">
                  {w.locationName ?? tc('locationTbd')} · <PlayerLinks players={w.players} />
                </p>
              </div>
              <div className="shrink-0">
                <CreateEventFromWindowButton
                  groupId={group.id}
                  title={te('defaultTitle')}
                  startsAt={w.start.toISOString()}
                  endsAt={w.end.toISOString()}
                  locationId={w.locationId}
                  participantIds={w.userIds}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link href="/disponibilidade" className="btn-secondary mt-4">
        <Icon name="availability" />
        {t('seeAvailability')}
      </Link>
    </section>
  );
  // Comandantes em alta.
  const commandersSection = (
    <section className="card" aria-labelledby="painel-comandantes">
      <h2 id="painel-comandantes" className="section-title">
        {t('hotCommanders')}
      </h2>
      {stats.commanders.length === 0 ? (
        <EmptyState sigil="deck">{t('noCommanders')}</EmptyState>
      ) : (
        <ol className="space-y-3">
          {stats.commanders.slice(0, 4).map((c) => (
            <li key={c.name} className="flex items-center gap-3">
              <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
                {c.artUri && (
                  <Image
                    src={c.artUri}
                    alt=""
                    fill
                    sizes="64px"
                    unoptimized
                    className="object-cover"
                  />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  <CardNames names={c.name.split(' & ')} separator=" & " />
                </p>
                <p className="muted">
                  {t('commanderStats', { games: c.games, rate: percent(c.winRate) })} ·{' '}
                  <PlayerLinks players={c.players} />
                </p>
                <span className="mt-1 block h-1.5 rounded-full bg-surface-muted" aria-hidden="true">
                  <span
                    className="block h-1.5 rounded-full bg-mana"
                    style={{ width: `${Math.round(c.winRate * 100)}%` }}
                  />
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
  const moreEventsSection =
    events.length > 1 ? (
      <section className="card" aria-labelledby="painel-encontros">
        <h2 id="painel-encontros" className="section-title">
          {t('moreEvents')}
        </h2>
        <ul className="divide-y divide-line">
          {events.slice(1, 6).map((event) => (
            <li key={event.id}>
              <Link
                href={`/eventos/${event.id}`}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl p-2 hover:bg-surface-muted"
              >
                <span className="font-medium">{event.title}</span>
                <span className="muted">
                  {format.dateTime(event.startsAt, { dateStyle: 'medium', timeStyle: 'short' })} ·{' '}
                  {event.locationName ?? tc('locationTbd')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <>
      {/* Conquistas ganhas desde a última visita (abre sozinha). */}
      <NewAchievements
        achievements={fresh.map((a) => ({
          id: a.id,
          unlockedAt: a.unlockedAt?.toISOString() ?? null,
        }))}
      />
      {/* Destaque: saudação e o próximo encontro. */}
      <section
        aria-labelledby="painel-titulo"
        className="relative isolate overflow-hidden rounded-3xl bg-arcano p-6 text-pergaminho sm:p-8"
      >
        {/* Arte do comandante em alta no grupo, tingida na cor da marca (só textura: o texto fica
            sobre uma camada escura que garante o contraste com qualquer arte). */}
        {heroArt && <HeroArt src={heroArt} />}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-arcano/80" />
        <div
          aria-hidden="true"
          className="absolute -inset-24 -z-10 opacity-70 blur-3xl"
          style={{
            background:
              'radial-gradient(closest-side at 85% 15%, var(--color-eter), transparent), radial-gradient(closest-side at 10% 100%, var(--color-teal-800), transparent)',
          }}
        />
        <p className="text-sm font-medium text-gold-300">{group.name}</p>
        <h1
          id="painel-titulo"
          className="mt-1 font-display text-4xl font-semibold tracking-tight sm:text-5xl"
        >
          {t('hello', { name: user.name.split(' ')[0] ?? user.name })}
        </h1>
        {/* Quem entrou há menos de 30 dias: boas-vindas e o convite para o próximo encontro. */}
        {isNewMember(group.joinedAt, now) && (
          <p className="mt-2 max-w-xl text-lg text-pergaminho">{t('welcomeNew')}</p>
        )}
        {next ? (
          <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="space-y-2">
              <p className="text-sm font-semibold tracking-wide text-gold-300 uppercase">
                {/* Já começou (e ainda não acabou): "Acontecendo agora", não "há 15 minutos". */}
                {next.startsAt <= now
                  ? t('happeningNow')
                  : `${t('nextEvent')} · ${format.relativeTime(next.startsAt, now)}`}
              </p>
              <h2 className="text-2xl font-bold">
                <Link href={`/eventos/${next.id}`} className="underline-offset-4 hover:underline">
                  {next.title}
                </Link>
              </h2>
              <p className="text-ink-200">
                {format.dateTime(next.startsAt, { dateStyle: 'full', timeStyle: 'short' })} ·{' '}
                {next.location?.name ?? tc('locationTbd')}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Avatars people={confirmed} />
                <p className="text-sm text-ink-200">
                  {t('confirmed', { count: confirmed.length })}
                  {maybe.length > 0 && ` · ${t('maybe', { count: maybe.length })}`}
                  {confirmed.length > 0 && (
                    <span className="sr-only">: {confirmed.map((p) => p.name).join(', ')}</span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/eventos/${next.id}`}
                className="btn bg-accent px-5 text-base text-on-accent hover:bg-gold-300"
              >
                <Icon name="events" />
                {myRsvp ? t('openEvent') : t('answerRsvp')}
              </Link>
              {myRsvp && (
                <span className="inline-flex min-h-10 items-center rounded-xl bg-white/10 px-4 text-sm ring-1 ring-white/25">
                  {t('yourRsvp', { rsvp: te(`rsvp.${myRsvp}`) })}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            <p className="text-lg text-ink-200">{t('noEvents')}</p>
            <Link
              href="/disponibilidade"
              className="btn bg-accent px-5 text-base text-on-accent hover:bg-gold-300"
            >
              <Icon name="availability" />
              {t('seeAvailability')}
            </Link>
          </div>
        )}
      </section>

      {beta && (
        <BetaBanner
          week={beta.week}
          weeks={BETA_WEEKS}
          until={format.dateTime(beta.endsAt, { day: 'numeric', month: 'long' })}
        />
      )}

      {showFirstSteps && (
        <FirstSteps steps={onboarding.steps} members={onboarding.members} tableSize={TABLE_SIZE} />
      )}

      {year && (
        <section
          className="card flex flex-wrap items-center justify-between gap-3"
          aria-labelledby="painel-retrospectiva"
        >
          <div className="min-w-0 flex-[1_1_16rem] space-y-1">
            <h2 id="painel-retrospectiva" className="section-title mb-0">
              {tm('panelTitle', { year })}
            </h2>
            <p className="muted">
              {/* Em dezembro o ano é o corrente (ainda não acabou); em janeiro, o que passou. */}
              {tm(
                year === utcToZonedLocalInput(now, timeZone).slice(0, 4)
                  ? 'panelTextPartial'
                  : 'panelText',
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/retrospectiva/${group.id}/${year}`} className="btn-primary">
              <Icon name="events" />
              {tm('panelCta')}
            </Link>
            {/* O ano de cada pessoa, em todos os grupos dela. */}
            <Link href={`/retrospectiva/pessoa/${user.id}/${year}`} className="btn-secondary">
              <Icon name="profile" />
              {tp('link')}
            </Link>
          </div>
        </section>
      )}

      {/* Os seus números. */}
      <section aria-labelledby="painel-numeros" className="space-y-3">
        <h2 id="painel-numeros" className="section-title mb-0">
          {t('yourNumbers')}
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Tile
            icon="ranking"
            label={t('position')}
            value={me ? `${me.position}º` : '—'}
            detail={me ? t('ofPlayers', { count: ranking.standings.length }) : t('noGamesYet')}
          />
          <Tile
            icon="winner"
            label={t('points')}
            value={me ? String(me.points) : '—'}
            detail={
              me ? t('record', { wins: me.wins, losses: me.losses, draws: me.draws }) : undefined
            }
          />
          <Tile
            icon="games"
            label={t('winRate')}
            value={me && me.games ? percent(me.winRate) : '—'}
            detail={me ? t('winsOf', { wins: me.wins, games: me.games }) : undefined}
          >
            <Ring value={me?.winRate ?? 0} />
          </Tile>
          <Tile
            icon="streak"
            label={t('streak')}
            value={String(mine?.currentStreak ?? 0)}
            detail={t('bestStreak', { count: mine?.bestStreak ?? 0 })}
          />
        </ul>
        {recent.length > 0 && (
          <div className="card flex flex-wrap items-center gap-3 p-4">
            <h3 className="font-semibold">{t('form')}</h3>
            <ol className="flex flex-wrap gap-1.5" aria-label={t('formLabel')}>
              {recent.map((r, i) => (
                <li
                  key={i}
                  className={`inline-flex size-8 items-center justify-center rounded-lg text-sm font-bold ${
                    r === 'win'
                      ? 'bg-primary text-on-primary'
                      : r === 'draw'
                        ? 'bg-accent text-on-accent'
                        : 'bg-surface-muted text-fg'
                  }`}
                >
                  <span aria-hidden="true">{t(`formShort.${r}`)}</span>
                  <span className="sr-only">{t(`formLong.${r}`)}</span>
                </li>
              ))}
            </ol>
            <p className="muted">
              {t('formSummary', {
                wins: count('win'),
                losses: count('loss'),
                draws: count('draw'),
              })}
            </p>
          </div>
        )}
      </section>

      {/* Seções em pilha de cartas: cada uma desliza por cima da anterior ao rolar. */}
      <StackSections>
        {/* Telas largas: pódio e desafio do dia lado a lado; o resto em pares. No celular, uma
            coluna. Cada linha é uma carta da pilha. */}
        <div className="stack-row grid gap-6 lg:grid-cols-12 lg:[&>*:first-child]:col-span-7 lg:[&>*:last-child]:col-span-5 lg:[&>*:only-child]:col-span-12">
          {podiumSection}
          {dailySection}
        </div>
        {pairs([
          rivalriesSection,
          partnersSection,
          activitySection,
          hoursSection,
          commandersSection,
          moreEventsSection,
        ]).map((row, i) => (
          <div
            key={i}
            className="stack-row grid gap-6 lg:grid-cols-2 lg:[&>*:only-child]:col-span-2"
          >
            {row}
          </div>
        ))}
      </StackSections>
    </>
  );
}
