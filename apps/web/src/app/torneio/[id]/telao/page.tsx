import { isGameFormat } from '@boramarcar/core';
import { screenOrder, tableWinners } from '@boramarcar/core/tournaments';
import { getPublicTournament, getTableLive } from '@boramarcar/db';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AutoRefresh } from '@/components/auto-refresh';
import { TournamentScreen, type ScreenTableView } from '@/components/tournaments/tournament-screen';
import { getDb } from '@/server/db';
import { pageMetadata } from '@/server/seo';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const view = await getPublicTournament(getDb(), id).catch(() => null);
  const t = await getTranslations('tournaments.screen');
  return pageMetadata({
    section: 'tournament',
    path: `/torneio/${id}/telao`,
    title: view ? `${t('title')} · ${view.tournament.name}` : t('title'),
  });
}

/**
 * Telão do torneio (9.6): a página pública do torneio em formato de tela projetada no evento
 * (loja ou grupo). Mesmos dados e a mesma regra de nomes da página pública (só o primeiro nome).
 * Atualiza sozinha a cada 5 segundos enquanto o torneio roda (vida das mesas ao vivo).
 */
export default async function TournamentScreenPage({ params }: Props) {
  const { id } = await params;
  const view = await getPublicTournament(getDb(), id).catch(() => null);
  if (!view) notFound();
  const [t, tf] = await Promise.all([getTranslations('tournaments'), getTranslations('formats')]);
  const tour = view.tournament;
  const running = tour.status === 'running';
  const nameOf = new Map(view.entrants.map((e) => [e.id, e.name]));
  // Etapa 2: números que o modo mesa de cada mesa mandou (vida, veneno, comandante).
  const live = running ? await getTableLive(getDb(), tour.id) : new Map<string, never[]>();
  const seatsOf = (tableId: string, entrants: string[]) => {
    const numbers = new Map((live.get(tableId) ?? []).map((n) => [n.entrantId, n]));
    return entrants.map((eid) => {
      const n = numbers.get(eid);
      return {
        id: eid,
        name: nameOf.get(eid) ?? '—',
        ...(n && {
          live: {
            life: n.life,
            poison: n.poison,
            commanderDamage: n.commanderDamage,
            commanders: n.commanders,
            out: n.out,
          },
        }),
      };
    });
  };

  const roundLabel = (r: (typeof view.rounds)[number]) =>
    r.stageName ? t(`stage.${r.stageName as 'final'}`) : t('round', { number: r.number });
  const rounds = view.rounds.map((r) => ({
    number: r.number,
    label: roundLabel(r),
    tables: r.tables.map((table): ScreenTableView => ({
      id: table.id,
      number: table.number,
      seats: seatsOf(table.id, table.entrants),
      winners: tableWinners(table, tour.table),
      reported: table.reported,
    })),
  }));
  const current = view.rounds.at(-1);
  // Rodadas do suíço que ainda vão acontecer: colunas vazias no caminho.
  const swissPlayed = view.rounds.filter((r) => r.stage === 'swiss').length;
  const upcoming =
    running && tour.structure === 'swiss' && tour.rounds
      ? Array.from({ length: Math.max(0, tour.rounds - swissPlayed) }, (_, i) =>
          t('round', { number: swissPlayed + i + 1 }),
        )
      : [];
  const currentLabel = current
    ? current.stageName
      ? roundLabel(current)
      : tour.rounds && tour.structure === 'swiss'
        ? t('roundOf', { number: current.number, total: tour.rounds })
        : t('round', { number: current.number })
    : null;
  const featured = rounds.at(-1) ? screenOrder(rounds.at(-1)!.tables) : [];

  return (
    <>
      {running && <AutoRefresh seconds={5} />}
      <TournamentScreen
        name={tour.name}
        subtitle={`${tf(isGameFormat(tour.format) ? tour.format : 'other')} · ${t('entrantsCount', { count: view.entrants.length })}`}
        running={running}
        roundLabel={currentLabel}
        startedAt={current ? new Date(current.startedAt).toISOString() : null}
        rounds={rounds}
        upcoming={upcoming}
        featured={featured}
        standings={view.standings.slice(0, 8).map((s) => ({
          rank: s.rank,
          name: nameOf.get(s.entrant) ?? '—',
          points: s.points,
          record: `${s.wins + s.byes}-${s.draws}-${s.losses}`,
        }))}
        champion={view.champion ? (nameOf.get(view.champion) ?? null) : null}
      />
    </>
  );
}
