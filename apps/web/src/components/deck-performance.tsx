import type { DeckPerformance, VsCommander } from '@boramarcar/core';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Fragment } from 'react';
import { CardName } from './card-dialog';
import { Stat } from './ds/stat';

/** "Atraxa & Kraum": cada comandante abre a carta. */
function Commanders({ label }: { label: string }) {
  return label.split(' & ').map((name, i) => (
    <Fragment key={name}>
      {i > 0 && ' & '}
      <CardName name={name} />
    </Fragment>
  ));
}

/**
 * Desempenho do deck nas partidas (17.9), na página do deck: vitórias comparadas com o esperado
 * pelo tamanho das mesas, turno das vitórias, começando ou não, últimos resultados e os
 * comandantes contra quem vai melhor ou pior. Só partidas dos grupos de quem vê.
 */
export async function DeckPerformanceSection({ performance: p }: { performance: DeckPerformance }) {
  const t = await getTranslations('deckPerformance');
  const tf = await getTranslations('dashboard');
  const format = await getFormatter();
  const percent = (v: number) => format.number(v, { style: 'percent', maximumFractionDigits: 0 });
  const diff = p.winRate - p.expectedWinRate;
  const verdict = Math.abs(diff) < 0.03 ? 'even' : diff > 0 ? 'above' : 'below';
  const matchups = (list: VsCommander[]) => (
    <ul className="space-y-1 text-sm">
      {list.map((m) => (
        <li key={m.commander}>
          <Commanders label={m.commander} />{' '}
          <span className="muted">
            {t('vsRecord', { wins: m.wins, games: m.games, rate: percent(m.winRate) })}
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="card space-y-4" aria-labelledby="deck-desempenho">
      <div className="space-y-1">
        <h2 id="deck-desempenho" className="section-title mb-0">
          {t('title')}
        </h2>
        <p className="muted text-sm">{t('intro')}</p>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat
          label={t('wins')}
          value={percent(p.winRate)}
          hint={t('winsHint', { wins: p.wins, games: p.games })}
        />
        <Stat
          label={t('expected')}
          value={percent(p.expectedWinRate)}
          hint={t(`verdict.${verdict}`)}
        />
        <Stat
          label={t('averageWinTurn')}
          value={p.averageWinTurn === null ? '—' : format.number(p.averageWinTurn)}
          hint={p.fastestWin ? t('fastest', { turn: p.fastestWin }) : t('noTurn')}
        />
        <Stat
          label={t('onThePlay')}
          value={p.onThePlay.games ? percent(p.onThePlay.winRate) : '—'}
          hint={
            p.onThePlay.games || p.onTheDraw.games
              ? t('onTheDrawHint', {
                  play: p.onThePlay.games,
                  draw: p.onTheDraw.games ? percent(p.onTheDraw.winRate) : '—',
                })
              : t('noFirst')
          }
        />
      </dl>
      {/* Vitórias por mulligan (17.9): só partidas com os mulligans registrados. */}
      {p.byMulligans.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="font-semibold">{t('byMulligans')}</h3>
          <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {p.byMulligans.map((m) => (
              <li key={m.mulligans}>
                <span className="font-medium">{t(`mulligan${m.mulligans}`)}: </span>
                {t('mulliganRecord', {
                  rate: percent(m.winRate),
                  wins: m.wins,
                  games: m.games,
                })}
              </li>
            ))}
          </ul>
        </div>
      )}
      {p.recent.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-semibold">{t('recent')}</h3>
          <ol className="flex flex-wrap gap-1.5" aria-label={t('recentLabel')}>
            {p.recent.map((r, i) => (
              <li
                key={i}
                className={`inline-flex size-8 items-center justify-center rounded-lg text-sm font-bold ${
                  r === 'win'
                    ? 'bg-primary text-on-primary'
                    : r === 'draw'
                      ? 'bg-accent text-on-accent'
                      : 'bg-surface-muted text-fg'
                }`}
              >
                <span aria-hidden="true">{tf(`formShort.${r}`)}</span>
                <span className="sr-only">{tf(`formLong.${r}`)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {(p.best.length > 0 || p.worst.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <h3 className="font-semibold">{t('best')}</h3>
            {p.best.length ? matchups(p.best) : <p className="muted text-sm">{t('none')}</p>}
          </div>
          <div className="space-y-1.5">
            <h3 className="font-semibold">{t('worst')}</h3>
            {p.worst.length ? matchups(p.worst) : <p className="muted text-sm">{t('none')}</p>}
          </div>
        </div>
      )}
      <p className="muted text-xs">{t('note')}</p>
    </section>
  );
}
