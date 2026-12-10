import { getDeckCovers, getDeckRatings, getWantsView, listDecks } from '@boramarcar/db';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { DeckGrid } from '@/components/deck-grid';
import { Icon } from '@/components/icons';
import { requireUser } from '@/server/current-user';
import { getDb } from '@/server/db';
import { navMetadata } from '@/server/metadata';
import { EmptyState } from '@/components/empty-state';
import { MissingCards } from '@/components/missing-cards';

export const generateMetadata = navMetadata('decks');

export default async function DecksPage() {
  const user = await requireUser();
  const db = getDb();
  const decks = await listDecks(db, user.id);
  const ids = decks.map((d) => d.id);
  const [covers, ratings, wants] = await Promise.all([
    getDeckCovers(db, ids),
    getDeckRatings(db, ids),
    getWantsView(db, user.id),
  ]);
  const t = await getTranslations('decks');
  const tw = await getTranslations('wants');

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">{t('title')}</h1>
          <p className="muted">{t('subtitle', { count: decks.length })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/decks/novo" className="btn-primary">
            <Icon name="add" />
            {t('new')}
          </Link>
          <Link href="/decks/importar" className="btn-secondary">
            <Icon name="upload" />
            {t('import')}
          </Link>
        </div>
      </div>
      {decks.length === 0 ? (
        <EmptyState sigil="deck">{t('empty')}</EmptyState>
      ) : (
        <DeckGrid decks={decks} covers={covers} ratings={ratings} />
      )}
      {wants.wants.length > 0 && (
        <section className="card space-y-3" aria-labelledby="missing-title">
          <h2 id="missing-title" className="section-title mb-0">
            {tw('missingTitle')}
          </h2>
          <MissingCards cards={wants.wants} showDecks sharing={wants.sharing} />
        </section>
      )}
    </>
  );
}
