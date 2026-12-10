import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { getFormatter, getTranslations } from 'next-intl/server';
import { HistoryBackLink } from '@/components/history-back-link';
import { PublicFooter } from '@/components/public-footer';
import { getSessionUser } from '@/server/session';
import { Icon } from '@/components/icons';
import { Logo } from '@/components/logo';
import { getDb } from '@/server/db';
import { listPreconGuides } from '@/server/precon-guides';
import { pageMetadata } from '@/server/seo';

/** A lista muda quando sai deck novo: refeita no máximo uma vez por dia. */
export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('guides');
  return pageMetadata({
    section: 'guides',
    path: '/guias',
    title: t('title'),
    description: t('intro'),
    index: true,
  });
}

/** Guias para melhorar decks pré-montados (17.3): a lista dos decks de Commander recentes. */
export default async function GuidesPage() {
  const [t, tc, format] = await Promise.all([
    getTranslations('guides'),
    getTranslations('common'),
    getFormatter(),
  ]);
  const list = await listPreconGuides(getDb()).catch(() => null);
  const signedIn = Boolean(await getSessionUser(await headers()).catch(() => null));
  return (
    <>
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto max-w-3xl space-y-8 px-4 py-10 focus:outline-none sm:px-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="rounded-lg py-1">
            <Logo title={tc('appName')} className="h-6 w-auto text-arcano dark:text-pergaminho" />
          </Link>
          <HistoryBackLink
            fallback={signedIn ? '/painel' : '/'}
            className="inline-flex min-h-6 items-center gap-1.5 text-sm font-medium text-link underline-offset-2 hover:underline"
          >
            <Icon name="back" />
            {tc('back')}
          </HistoryBackLink>
        </div>
        <header className="space-y-2">
          <h1 className="page-title">{t('title')}</h1>
          <p>{t('intro')}</p>
        </header>
        <section className="card space-y-3" aria-labelledby="guias-lista">
          <h2 id="guias-lista" className="section-title mb-0">
            {t('listTitle')}
          </h2>
          {!list ? (
            <p role="alert">{t('unavailable')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {list.map((p) => (
                <li key={p.fileName} className="py-3">
                  <Link
                    href={`/guias/${p.slug}`}
                    className="flex items-center gap-2 font-medium text-link underline-offset-2 hover:underline"
                  >
                    <Icon name="decks" className="size-4 shrink-0" />
                    {p.name}
                  </Link>
                  <p className="muted text-sm">
                    {p.code} ·{' '}
                    {t('released', {
                      date: format.dateTime(new Date(`${p.releaseDate}T12:00:00Z`), {
                        dateStyle: 'medium',
                        timeZone: 'UTC',
                      }),
                    })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <PublicFooter signedIn={signedIn} />
    </>
  );
}
