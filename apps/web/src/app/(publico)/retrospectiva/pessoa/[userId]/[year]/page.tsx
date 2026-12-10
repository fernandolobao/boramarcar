import { cardsForDialog, getPersonalYearRecap, type PersonalYearRecapView } from '@boramarcar/db';
import { CardNames, DeckPrintsProvider } from '@/components/card-dialog';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Icon } from '@/components/icons';
import { ManaText } from '@/components/mana';
import { PublicTopBar } from '@/components/public-top-bar';
import { ShareButtons } from '@/components/share-buttons';
import { getDb } from '@/server/db';
import { canSeePersonalRecap, personalKey, personalUrl } from '@/server/monthly-link';
import { pageMetadata } from '@/server/seo';
import { getSessionUser } from '@/server/session';

type Props = {
  params: Promise<{ userId: string; year: string }>;
  searchParams: Promise<{ k?: string }>;
};

/** Só com o código da pessoa e do ano (`?k=`) ou para a própria pessoa logada. */
async function load(userId: string, year: string, key: string | undefined) {
  const viewerId = await getSessionUser(await headers())
    .then((u) => u?.id ?? null)
    .catch(() => null);
  if (!canSeePersonalRecap({ userId, year, key, viewerId })) return null;
  const view = await getPersonalYearRecap(getDb(), { userId, year }).catch(() => null);
  return view ? { view, own: viewerId === userId, signedIn: viewerId !== null } : null;
}

async function texts(view: PersonalYearRecapView, userId: string) {
  const [t, format] = await Promise.all([getTranslations('personal'), getFormatter()]);
  const r = view.recap;
  const name = view.names[userId] ?? t('someone');
  const summary =
    r.games === 0
      ? t('empty')
      : t('summary', {
          games: r.games,
          wins: r.wins,
          rate: format.number(r.winRate ?? 0, { style: 'percent', maximumFractionDigits: 0 }),
          nights: r.nights,
          groups: r.groups,
        });
  return { t, format, name, summary, title: t('title', { name, year: view.year }) };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { userId, year } = await params;
  const path = `/retrospectiva/pessoa/${userId}/${year}`;
  const loaded = await load(userId, year, (await searchParams).k);
  if (!loaded) return pageMetadata({ section: 'recap', path });
  const { title, summary } = await texts(loaded.view, userId);
  return pageMetadata({ section: 'recap', path, title, description: summary });
}

/**
 * Retrospectiva de cada pessoa (17.1): o ano dela em todos os grupos. Para a própria pessoa ou
 * para quem tem o link com o código: só primeiros nomes (dela e do rival), sem nome de grupo,
 * local ou e-mail.
 */
export default async function PersonalRecapPage({ params, searchParams }: Props) {
  const { userId, year } = await params;
  const loaded = await load(userId, year, (await searchParams).k);
  if (!loaded) notFound();
  const { view, own, signedIn } = loaded;
  const { t, format, summary, title } = await texts(view, userId);
  const r = view.recap;
  const other = (id: string) => view.names[id] ?? t('someone');
  const monthName = (m: string) =>
    format.dateTime(new Date(`${m}-15T12:00:00Z`), { month: 'long', timeZone: 'UTC' });
  const monthShort = (m: string) =>
    format.dateTime(new Date(`${m}-15T12:00:00Z`), { month: 'short', timeZone: 'UTC' });
  const maxMonth = Math.max(1, ...r.activity.map((m) => m.games));
  const url = personalUrl(userId, year);
  // A página é pública: os dados do comandante vão prontos para a janela da carta.
  const commanderCards = await cardsForDialog(
    getDb(),
    r.topDeck?.commanders.split(' & ') ?? [],
  ).catch(() => []);
  const imageUrl = `/retrospectiva/pessoa/${userId}/${year}/imagem?k=${personalKey(userId, year)}`;

  const highlights: { key: string; title: string; body: React.ReactNode }[] = [];
  if (r.topDeck)
    highlights.push({
      key: 'deck',
      title: t('deck'),
      body: t.rich('deckText', {
        card: () => <CardNames names={r.topDeck!.commanders.split(' & ')} separator=" & " />,
        games: r.topDeck.games,
        wins: r.topDeck.wins,
      }),
    });
  if (r.colors.length)
    highlights.push({
      key: 'colors',
      title: t('colors'),
      body: (
        <>
          {t('colorsText')} <ManaText text={r.colors.map((c) => `{${c.color}}`).join('')} />
        </>
      ),
    });
  if (r.rival)
    highlights.push({
      key: 'rival',
      title: t('rival'),
      body: t('rivalText', {
        name: other(r.rival.userId),
        games: r.rival.games,
        myWins: r.rival.myWins,
        theirWins: r.rival.theirWins,
      }),
    });
  if (r.bestMonth)
    highlights.push({
      key: 'month',
      title: t('bestMonth'),
      body: t('bestMonthText', { month: monthName(r.bestMonth.month), wins: r.bestMonth.wins }),
    });
  if (r.longestStreak)
    highlights.push({
      key: 'streak',
      title: t('streak'),
      body: t('streakText', { count: r.longestStreak }),
    });
  if (r.fastestWin !== null)
    highlights.push({
      key: 'fastest',
      title: t('fastest'),
      body: t('fastestText', { turn: r.fastestWin }),
    });
  if (view.decksBuilt)
    highlights.push({
      key: 'decks',
      title: t('decksBuilt'),
      body: t('decksBuiltText', { count: view.decksBuilt }),
    });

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
            {t('eyebrow')}
          </p>
          <h1 className="page-title">{title}</h1>
          <p className="text-lg">{summary}</p>
          {view.partial && <p className="muted">{t('partial')}</p>}
        </div>

        {highlights.length > 0 && (
          <section className="card space-y-3" aria-labelledby="pessoa-destaques">
            <h2 id="pessoa-destaques" className="section-title mb-0">
              {t('highlights')}
            </h2>
            <ul className="space-y-3">
              {highlights.map((h) => (
                <li key={h.key}>
                  <p className="font-semibold">{h.title}</p>
                  <p>{h.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Mês a mês: barras decorativas; os números estão na tabela. */}
        {r.games > 0 && (
          <section className="card space-y-3" aria-labelledby="pessoa-meses">
            <h2 id="pessoa-meses" className="section-title mb-0">
              {t('months')}
            </h2>
            <div className="flex h-32 items-end gap-1" aria-hidden="true">
              {r.activity.map((m) => (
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
              <caption>{t('monthsCaption', { year })}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('month')}</th>
                  <th scope="col">{t('games')}</th>
                </tr>
              </thead>
              <tbody>
                {r.activity.map((m) => (
                  <tr key={m.month}>
                    <th scope="row">{monthName(m.month)}</th>
                    <td>{m.games}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Compartilhar: só a própria pessoa (quem recebeu o link não repassa o código). */}
        {own && r.games > 0 && (
          <section className="card space-y-3" aria-labelledby="pessoa-compartilhar">
            <h2 id="pessoa-compartilhar" className="section-title mb-0">
              {t('share')}
            </h2>
            <ShareButtons text={t('shareText', { summary, url })} url={url} title={title} />
            <div className="space-y-1">
              <a href={imageUrl} download={`meu-ano-${year}.png`} className="btn-secondary">
                <Icon name="download" />
                {t('image')}
              </a>
              <p className="muted text-sm">{t('imageHint')}</p>
            </div>
          </section>
        )}

        {!signedIn && (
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
