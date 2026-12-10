import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Icon } from '@/components/icons';
import { Logo } from '@/components/logo';
import { CardName, CardNames, DeckPrintsProvider } from '@/components/card-dialog';
import { ManaCost } from '@/components/mana';
import { getDb } from '@/server/db';
import { getUsdBrlRate } from '@/server/exchange-rate';
import { getPreconGuide } from '@/server/precon-guides';
import { pageMetadata } from '@/server/seo';
import { headers } from 'next/headers';
import { PublicFooter } from '@/components/public-footer';
import { getSessionUser } from '@/server/session';

/** O guia é recalculado no máximo uma vez por dia (preços e listas mudam devagar). */
export const revalidate = 86400;

type Props = { params: Promise<{ slug: string }> };

const load = (slug: string) => getPreconGuide(getDb(), slug).catch(() => undefined);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const view = await load(slug);
  const t = await getTranslations('guides');
  if (!view) return pageMetadata({ section: 'guides', path: `/guias/${slug}` });
  return pageMetadata({
    section: 'guides',
    path: `/guias/${slug}`,
    title: t('guideTitle', { name: view.name }),
    description: t('intro'),
    index: true,
  });
}

/**
 * Guia de um deck pré-montado (17.3): o que falta (funções abaixo da meta de Commander) e as trocas
 * mais baratas, com o porquê e o preço em reais. Página pública e indexável.
 */
export default async function PreconGuidePage({ params }: Props) {
  const { slug } = await params;
  const view = await load(slug);
  if (view === null) notFound();
  const signedIn = Boolean(await getSessionUser(await headers()).catch(() => null));
  const [t, ta, tc, format, rate] = await Promise.all([
    getTranslations('guides'),
    getTranslations('analysis'),
    getTranslations('common'),
    getFormatter(),
    getUsdBrlRate(),
  ]);
  const money = (usd: number) =>
    rate
      ? format.number(usd * rate.rate, { style: 'currency', currency: 'BRL' })
      : format.number(usd, { style: 'currency', currency: 'USD' });
  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link href="/" className="rounded-lg py-1">
        <Logo title={tc('appName')} className="h-6 w-auto text-arcano dark:text-pergaminho" />
      </Link>
      <Link
        href="/guias"
        className="inline-flex min-h-6 items-center gap-1.5 text-sm font-medium text-link underline-offset-2 hover:underline"
      >
        <Icon name="back" />
        {t('back')}
      </Link>
    </div>
  );
  if (!view) {
    return (
      <>
        <main
          id="conteudo"
          tabIndex={-1}
          className="mx-auto max-w-3xl space-y-8 px-4 py-10 focus:outline-none sm:px-6"
        >
          {header}
          <h1 className="page-title">{t('title')}</h1>
          <p role="alert">{t('guideUnavailable')}</p>
        </main>
        <PublicFooter signedIn={signedIn} />
      </>
    );
  }
  const { guide } = view;
  const role = (r: string) => ta(`roles.${r}` as never);
  return (
    // Os nomes abrem a carta com os dados do guia (a página é pública: sem buscar na API).
    <>
      <DeckPrintsProvider cards={view.cards ?? []}>
        <main
          id="conteudo"
          tabIndex={-1}
          className="mx-auto max-w-3xl space-y-8 px-4 py-10 focus:outline-none sm:px-6"
        >
          {header}
          <header className="space-y-2">
            <h1 className="page-title">{t('guideTitle', { name: view.name })}</h1>
            <p className="muted">
              {t('guideMeta', {
                code: view.code,
                date: format.dateTime(new Date(`${view.releaseDate}T12:00:00Z`), {
                  dateStyle: 'medium',
                  timeZone: 'UTC',
                }),
              })}
            </p>
            {view.commanders.length > 0 && (
              <p>
                {t.rich('commanderRich', {
                  names: () => (
                    <CardNames names={view.commanders.map((c) => c.name)} separator=" & " />
                  ),
                })}
              </p>
            )}
          </header>

          <section className="card space-y-3" aria-labelledby="guia-falta">
            <h2 id="guia-falta" className="section-title mb-0">
              {t('missingTitle')}
            </h2>
            {guide.deficits.length === 0 ? (
              <p>{t('nothingMissing')}</p>
            ) : (
              <>
                <p className="muted text-sm">{t('missingIntro')}</p>
                <ul className="list-disc space-y-1 ps-5">
                  {guide.deficits.map((d) => (
                    <li key={d.role}>
                      {t('missing', { role: role(d.role), have: d.have, target: d.target })}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {guide.swaps.length > 0 && (
            <section className="card space-y-3" aria-labelledby="guia-trocas">
              <h2 id="guia-trocas" className="section-title mb-0">
                {t('swapsTitle')}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">{t('swapsCaption', { name: view.name })}</caption>
                  <thead>
                    <tr className="border-b border-line">
                      <th scope="col" className="py-2 pe-3">
                        {t('out')}
                      </th>
                      <th scope="col" className="py-2 pe-3">
                        {t('in')}
                      </th>
                      <th scope="col" className="py-2 pe-3">
                        {t('role')}
                      </th>
                      <th scope="col" className="py-2 text-end">
                        {t('price')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {guide.swaps.map((s) => (
                      <tr key={s.in.name} className="border-b border-line align-top">
                        <td className="py-2 pe-3">
                          <CardName name={s.out.name} />
                        </td>
                        <td className="py-2 pe-3">
                          <span className="flex flex-wrap items-center gap-1 font-medium">
                            <CardName name={s.in.name} />
                            {s.in.manaCost && <ManaCost cost={s.in.manaCost} />}
                          </span>
                        </td>
                        <td className="py-2 pe-3">{role(s.role)}</td>
                        <td className="py-2 text-end tabular-nums">
                          {s.in.priceUsd ? money(Number(s.in.priceUsd)) : t('noPrice')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="font-medium">
                {t('total', { count: guide.swaps.length, price: money(guide.totalUsd) })}
              </p>
              <p className="muted text-xs">{t('priceNote')}</p>
            </section>
          )}

          <section className="card space-y-2" aria-labelledby="guia-porque">
            <h2 id="guia-porque" className="section-title mb-0">
              {t('why')}
            </h2>
            <p>{t('whyIn')}</p>
            <p>{t('whyOut')}</p>
            <p className="muted">{t('whyNote')}</p>
          </section>

          <div className="space-y-2">
            <p>{t('cta')}</p>
            <Link href="/decks/importar" className="btn-primary">
              <Icon name="upload" />
              {t('ctaButton')}
            </Link>
          </div>
        </main>
      </DeckPrintsProvider>
      <PublicFooter signedIn={signedIn} />
    </>
  );
}
