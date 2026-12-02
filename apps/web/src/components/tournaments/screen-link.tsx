import { getTranslations } from 'next-intl/server';
import { Icon } from '../icons';

/** "Abrir telão" (9.6): a tela do torneio para projetar no evento, numa aba nova. */
export async function ScreenLink({ tournamentId }: { tournamentId: string }) {
  const [t, tc] = await Promise.all([
    getTranslations('tournaments.screen'),
    getTranslations('common'),
  ]);
  return (
    <div className="space-y-1">
      <a
        href={`/torneio/${tournamentId}/telao`}
        target="_blank"
        rel="noreferrer"
        className="btn-secondary self-start"
      >
        <Icon name="fullscreen" />
        {t('open')}
        <span className="sr-only"> {tc('newTab')}</span>
      </a>
      <p className="muted text-sm">{t('openHint')}</p>
    </div>
  );
}
