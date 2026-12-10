import { listEvents, listLocations } from '@boramarcar/db';
import { Icon } from '@/components/icons';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { NewEventForm } from '@/components/event-forms';
import { EventStatusBadge } from '@/components/event-manage';
import { getDb } from '@/server/db';
import { navMetadata } from '@/server/metadata';
import { requireUserAndGroup } from '@/server/require-group';
import { StackSections } from '@/components/stack-sections';
import { EmptyState } from '@/components/empty-state';

export const generateMetadata = navMetadata('events');

export default async function EventsPage() {
  const { user, group } = await requireUserAndGroup();
  const db = getDb();
  const now = new Date();
  const [upcoming, past, locations] = await Promise.all([
    listEvents(db, { groupId: group.id, userId: user.id, when: 'upcoming', now }),
    listEvents(db, { groupId: group.id, userId: user.id, when: 'past', now }),
    listLocations(db, group.id),
  ]);
  const t = await getTranslations('events');
  const tt9 = await getTranslations('tournaments');
  const th = await getTranslations('history');
  const tc = await getTranslations('common');
  const format = await getFormatter();

  // `live`: só na lista de próximos. Um encontro nos anteriores já acabou (passou do fim + folga),
  // mesmo sem ter sido marcado como finalizado, e não pode aparecer como "Acontecendo agora".
  const list = (events: typeof upcoming, live = false) =>
    events.length === 0 ? (
      <EmptyState sigil="event">{t('empty')}</EmptyState>
    ) : (
      <ul className="divide-y divide-ink-200 dark:divide-ink-800">
        {events.map((event) => (
          <li key={event.id}>
            <Link href={`/eventos/${event.id}`} className="block py-3 hover:opacity-80">
              <p className="flex items-center gap-2 font-medium">
                {event.title}{' '}
                {event.status !== 'scheduled' && <EventStatusBadge status={event.status} />}
                {live && event.status === 'scheduled' && event.startsAt <= now && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
                    {t('happeningNow')}
                  </span>
                )}
              </p>
              <p className="muted">
                {format.dateTime(event.startsAt, { dateStyle: 'full', timeStyle: 'short' })} ·{' '}
                {event.locationName ?? tc('locationTbd')}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">{t('title')}</h1>
        {/* Torneios do grupo (9.1): cada um pertence a um encontro. */}
        <Link href="/torneios" className="btn-secondary">
          <Icon name="ranking" />
          {tt9('listLink')}
        </Link>
      </div>
      <StackSections>
        <section className="card">
          <h2 className="section-title">{t('new')}</h2>
          <NewEventForm
            groupId={group.id}
            locations={locations.map((l) => ({ id: l.id, name: l.name }))}
          />
        </section>
        <section className="card">
          <h2 className="section-title">{t('upcoming')}</h2>
          {list(upcoming, true)}
        </section>
        <section className="card">
          <h2 className="section-title">{t('past')}</h2>
          {list(past.slice(0, 5))}
          <p className="mt-3">
            <Link href="/eventos/historico" className="inline-flex items-center gap-1 underline">
              {th('seeAll')}
              <Icon name="next" />
            </Link>
          </p>
        </section>
      </StackSections>
    </>
  );
}
