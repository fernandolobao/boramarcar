import { isGameFormat } from '@boramarcar/core';
import { getGroupSettings, listEvents, listMembers } from '@boramarcar/db';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { TournamentForm } from '@/components/tournaments/tournament-form';
import { getDb } from '@/server/db';
import { requireUserAndGroup } from '@/server/require-group';
import { pageMetadata } from '@/server/seo';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('tournaments');
  return pageMetadata({
    section: 'group',
    path: '/torneios/novo',
    title: t('newTitle'),
    description: t('newMetaDescription'),
  });
}

type Props = { searchParams: Promise<{ encontro?: string }> };

/** Novo torneio (dono e admins): num encontro do grupo, que pode vir do link do encontro. */
export default async function NewTournamentPage({ searchParams }: Props) {
  const { user, group } = await requireUserAndGroup();
  const db = getDb();
  const [members, events, settings, t, query] = await Promise.all([
    listMembers(db, group.id),
    listEvents(db, { groupId: group.id, userId: user.id }),
    getGroupSettings(db, { groupId: group.id, userId: user.id }),
    getTranslations('tournaments'),
    searchParams,
  ]);
  const role = members.find((m) => m.userId === user.id)?.role;
  if (role !== 'owner' && role !== 'admin') redirect('/torneios');
  // Primeiro os próximos (o mais perto no topo), depois os que já aconteceram (o mais recente
  // primeiro). O padrão é o próximo encontro; sem nenhum marcado, o formulário cria um junto.
  const now = new Date().getTime();
  const live = events.filter((e) => e.status !== 'cancelled');
  const upcoming = live
    .filter((e) => e.startsAt.getTime() >= now)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const past = live
    .filter((e) => e.startsAt.getTime() < now)
    .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
  const options = [...upcoming, ...past].map((e) => ({
    id: e.id,
    title: e.title,
    startsAt: e.startsAt.toISOString(),
    past: e.startsAt.getTime() < now,
  }));
  const preset = options.some((e) => e.id === query.encontro) ? query.encontro! : null;

  return (
    <>
      <h1 className="page-title">{t('newTitle')}</h1>
      <section className="card mt-4">
        <TournamentForm
          groupId={group.id}
          events={options}
          defaultEventId={preset ?? upcoming[0]?.id ?? null}
          defaultFormat={
            isGameFormat(settings.defaultFormat) ? settings.defaultFormat : 'commander'
          }
        />
      </section>
    </>
  );
}
