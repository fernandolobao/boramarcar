import { cardsForDialog, getMonthlyRecap, type MonthlyRecapView } from '@boramarcar/db';
import { CardNames, DeckPrintsProvider } from '@/components/card-dialog';
import { PublicTopBar } from '@/components/public-top-bar';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Icon } from '@/components/icons';
import { ShareButtons } from '@/components/share-buttons';
import { getDb } from '@/server/db';
import { canSeeMonthlyRecap, monthlyKey, monthlyUrl } from '@/server/monthly-link';
import { pageMetadata } from '@/server/seo';
import { getSessionUser } from '@/server/session';

type Props = {
  params: Promise<{ groupId: string; month: string }>;
  searchParams: Promise<{ k?: string }>;
};

/**
 * Só com o código do mês no endereço (`?k=`) ou para quem é do grupo e está logado; senão, a
 * página não existe (nem no título da aba).
 */
async function load(groupId: string, month: string, key: string | undefined) {
  const userId = await getSessionUser(await headers())
    .then((u) => u?.id ?? null)
    .catch(() => null);
  if (!(await canSeeMonthlyRecap(getDb(), { groupId, month, key, userId }))) return null;
  return getMonthlyRecap(getDb(), { groupId, month }).catch(() => null);
}

async function texts(view: MonthlyRecapView) {
  const [t, format] = await Promise.all([getTranslations('monthly'), getFormatter()]);
  // Retrospectiva do ano (17.1): o rótulo é o próprio ano.
  const label = view.year
    ? view.month
    : format.dateTime(view.from, { month: 'long', year: 'numeric', timeZone: view.timeZone });
  const r = view.recap;
  const summary =
    r.games === 0
      ? t(view.year ? 'emptyYear' : 'empty')
      : t('summary', { games: r.games, nights: r.nights, players: r.players.length });
  return { t, format, label, summary };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { groupId, month } = await params;
  const path = `/retrospectiva/${groupId}/${month}`;
  const view = await load(groupId, month, (await searchParams).k);
  if (!view) return pageMetadata({ section: 'recap', path });
  const { t, label, summary } = await texts(view);
  return pageMetadata({
    section: 'recap',
    path,
    title: t('metaTitle', { month: label }),
    description: summary,
  });
}

/**
 * Retrospectiva do mês (8.12) ou do ano (17.1, com "AAAA" no lugar do mês) do grupo, para quem tem o link com o código do mês (ou é do grupo):
 * só primeiros nomes, títulos dos encontros e números (nada de nome do grupo, local ou e-mail).
 */
export default async function MonthlyRecapPage({ params, searchParams }: Props) {
  const { groupId, month } = await params;
  const view = await load(groupId, month, (await searchParams).k);
  if (!view) notFound();
  const [{ t, format, label, summary }, , signedIn] = await Promise.all([
    texts(view),
    getTranslations('common'),
    getSessionUser(await headers())
      .then(Boolean)
      .catch(() => false),
  ]);
  const r = view.recap;
  const name = (id: string) => view.names[id] ?? t('someone');
  const event = (id: string) => view.eventTitles[id] ?? t('event');
  const broken = new Set(r.recordsBroken);
  const commanderNames = r.records.topCommander?.name.split(' & ') ?? [];
  const highlights: { key: string; title: string; text: React.ReactNode; record: boolean }[] = [];
  if (r.records.fastestWin) {
    const x = r.records.fastestWin;
    highlights.push({
      key: 'fastestWin',
      title: t('fastestWin'),
      text: t('fastestWinText', {
        who: format.list(x.winnerIds.map(name), { type: 'conjunction' }),
        count: x.winnerIds.length,
        turn: x.turn,
        event: event(x.eventId),
      }),
      record: broken.has('fastestWin'),
    });
  }
  if (r.records.longestGame) {
    const x = r.records.longestGame;
    highlights.push({
      key: 'longestGame',
      title: t('longestGame'),
      text: t('longestGameText', { minutes: x.minutes, event: event(x.eventId) }),
      record: broken.has('longestGame'),
    });
  }
  if (r.records.longestStreak) {
    const x = r.records.longestStreak;
    highlights.push({
      key: 'longestStreak',
      title: t('longestStreak'),
      text: t('longestStreakText', { who: name(x.userId), length: x.length }),
      record: broken.has('longestStreak'),
    });
  }
  if (r.records.busiestNight) {
    const x = r.records.busiestNight;
    highlights.push({
      key: 'busiestNight',
      title: t('busiestNight'),
      text: t('busiestNightText', { games: x.games, event: event(x.eventId) }),
      record: broken.has('busiestNight'),
    });
  }
  if (r.records.topCommander) {
    highlights.push({
      key: 'topCommander',
      title: t('topCommander'),
      text: t.rich('topCommanderText', {
        card: () => <CardNames names={commanderNames} separator=" & " />,
        wins: r.records.topCommander.wins,
      }),
      record: false,
    });
  }
  const url = monthlyUrl(groupId, month);
  // A página é pública: os dados do comandante vão prontos para a janela da carta.
  const commanderCards = await cardsForDialog(getDb(), commanderNames).catch(() => []);
  const imageUrl = `/retrospectiva/${groupId}/${month}/imagem?k=${monthlyKey(groupId, month)}`;
  const y = view.year;
  const monthName = (m: string) =>
    format.dateTime(new Date(`${m}-15T12:00:00Z`), { month: 'long', timeZone: 'UTC' });
  const monthShort = (m: string) =>
    format.dateTime(new Date(`${m}-15T12:00:00Z`), { month: 'short', timeZone: 'UTC' });
  const maxMonth = Math.max(1, ...view.activity.map((m) => m.games));
  const busiest = view.activity.reduce<(typeof view.activity)[number] | null>(
    (best, m) => (m.games > 0 && (!best || m.games > best.games) ? m : best),
    null,
  );

  return (
    <DeckPrintsProvider cards={commanderCards}>
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 px-4 py-10 focus:outline-none sm:px-6"
      >
        <PublicTopBar />

        <div className="space-y-2">
          <p className="inline-flex rounded-full bg-accent px-3 py-1 text-sm font-medium text-on-accent">
            {t(y ? 'eyebrowYear' : 'eyebrow')}
          </p>
          <h1 className="page-title first-letter:uppercase">{label}</h1>
          <p className="text-lg">{summary}</p>
          {view.partial && y && <p className="muted">{t('partial')}</p>}
          {r.winner && (
            <p className="flex items-start gap-2 font-medium">
              <span className="mt-1 shrink-0 text-accent-text">
                <Icon name="winner" />
              </span>
              <span>
                {t(y ? 'winnerYear' : 'winner', {
                  name: name(r.winner.userId),
                  wins: r.winner.wins,
                  games: r.winner.games,
                })}
              </span>
            </p>
          )}
          {r.debuts.length > 0 && (
            <p>
              {t(y ? 'debutsYear' : 'debuts', {
                names: format.list(r.debuts.map(name), { type: 'conjunction' }),
              })}
            </p>
          )}
        </div>

        {highlights.length > 0 && (
          <section className="card space-y-3" aria-labelledby="mes-destaques">
            <h2 id="mes-destaques" className="section-title mb-0">
              {t(y ? 'highlightsYear' : 'highlights')}
            </h2>
            <ul className="space-y-3">
              {highlights.map((h) => (
                <li key={h.key}>
                  <p className="font-semibold">
                    {h.title}
                    {h.record && (
                      <span className="ms-2 inline-flex rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-on-accent">
                        {t('newRecord')}
                      </span>
                    )}
                  </p>
                  <p>{h.text}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {r.duel && (
          <section className="card space-y-2" aria-labelledby="mes-duelo">
            <h2 id="mes-duelo" className="section-title mb-0">
              {t(y ? 'duelYear' : 'duel')}
            </h2>
            <p>
              {t('duelText', {
                a: name(r.duel.a),
                b: name(r.duel.b),
                aWins: r.duel.aWins,
                bWins: r.duel.bWins,
                games: r.duel.games,
              })}
            </p>
          </section>
        )}

        {/* Mês a mês (só na do ano): barras decorativas; os números estão na tabela. */}
        {y && r.games > 0 && (
          <section className="card space-y-3" aria-labelledby="ano-meses">
            <h2 id="ano-meses" className="section-title mb-0">
              {t('months')}
            </h2>
            <div className="flex h-32 items-end gap-1" aria-hidden="true">
              {view.activity.map((m) => (
                <div
                  key={m.month}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                >
                  <span className="text-xs font-semibold tabular-nums">{m.games || ''}</span>
                  <span
                    className="w-full max-w-8 rounded-t bg-primary"
                    style={{ height: `${(m.games / maxMonth) * 100}%`, minHeight: m.games ? 4 : 0 }}
                  />
                  <span className="muted text-xs capitalize">
                    {monthShort(m.month).slice(0, 3)}
                  </span>
                </div>
              ))}
            </div>
            <table className="sr-only">
              <caption>{t('monthsCaption', { year: month })}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('month')}</th>
                  <th scope="col">{t('games')}</th>
                </tr>
              </thead>
              <tbody>
                {view.activity.map((m) => (
                  <tr key={m.month}>
                    <th scope="row">{monthName(m.month)}</th>
                    <td>{m.games}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {busiest && (
              <p>{t('busiestMonth', { month: monthName(busiest.month), games: busiest.games })}</p>
            )}
          </section>
        )}

        <section className="card space-y-3" aria-labelledby="mes-compartilhar">
          <h2 id="mes-compartilhar" className="section-title mb-0">
            {t('share')}
          </h2>
          <ShareButtons
            text={t('shareText', { month: label, summary, url })}
            url={url}
            title={t('metaTitle', { month: label })}
          />
          {r.games > 0 && (
            <div className="space-y-1">
              <a href={imageUrl} download={`retrospectiva-${month}.png`} className="btn-secondary">
                <Icon name="download" />
                {t('image')}
              </a>
              <p className="muted text-sm">{t('imageHint')}</p>
            </div>
          )}
        </section>

        {signedIn ? (
          <Link href="/grupo#recordes" className="btn-secondary self-start">
            <Icon name="ranking" />
            {t('openRecords')}
          </Link>
        ) : (
          <div className="space-y-2">
            <p>{t('cta')}</p>
            <Link href="/" className="btn-primary">
              {t('ctaButton')}
            </Link>
          </div>
        )}
      </main>
    </DeckPrintsProvider>
  );
}
