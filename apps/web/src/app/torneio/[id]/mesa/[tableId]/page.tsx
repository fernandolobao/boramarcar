import { listDismissedTips } from '@boramarcar/db';
import { themes } from '@boramarcar/tokens';
import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { TableMode } from '@/components/table/table-mode';
import { requireUser } from '@/server/current-user';
import { getDb } from '@/server/db';
import { canChooseTableColors } from '@/server/features';
import { pageMetadata } from '@/server/seo';
import { getTournamentTableSetup } from '@/server/table-setup';

type Props = { params: Promise<{ id: string; tableId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, tableId } = await params;
  return pageMetadata({
    section: 'table',
    path: `/torneio/${id}/mesa/${tableId}`,
    title: (await getTranslations('table'))('title'),
  });
}

/** Ocupa a tela toda e pinta as barras do sistema de escuro, como o modo mesa do encontro. */
export const viewport: Viewport = { viewportFit: 'cover', themeColor: themes.dark.canvas };

/**
 * Modo mesa da mesa do torneio sem encontro de grupo (torneio de loja, 9.6): quem está sentado
 * na mesa usa o próprio celular; a vida vai ao telão e o resultado volta para o torneio.
 */
export default async function TournamentTablePage({ params }: Props) {
  const { id, tableId } = await params;
  const user = await requireUser();
  const setup = await getTournamentTableSetup(getDb(), {
    tournamentId: id,
    tableId,
    userId: user.id,
  });
  if (!setup) notFound();
  const dismissed = await listDismissedTips(getDb(), { userId: user.id });
  return (
    <TableMode
      eventId={setup.storageId}
      players={setup.players}
      defaultFormat={setup.defaultFormat}
      showTip={!dismissed.includes('table')}
      tournament={setup.tournament}
      canChooseColors={await canChooseTableColors(user)}
    />
  );
}
