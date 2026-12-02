import type { LiveTableSummary } from '@boramarcar/db';
import { isGameFormat } from '@boramarcar/core';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Icon } from './icons';

/**
 * Destaque do modo mesa no topo do encontro (mesmo visual do destaque do painel): convida a
 * começar uma partida e lista as que estão acontecendo, com quem joga. "Retomar" só aparece para
 * quem está na partida (o servidor também confere).
 */
export async function TableCta({
  eventId,
  tables,
  now,
}: {
  eventId: string;
  tables: readonly LiveTableSummary[];
  now: Date;
}) {
  const t = await getTranslations('table.cta');
  const tf = await getTranslations('formats');
  const format = await getFormatter();
  const mine = tables.some((x) => x.canResume);
  const others = tables.some((x) => !x.canResume);
  const startClass = mine
    ? 'btn bg-white/10 px-5 text-base text-pergaminho ring-1 ring-white/30 hover:bg-white/20'
    : 'btn bg-accent px-5 text-base text-on-accent hover:bg-gold-300';

  return (
    <section
      aria-labelledby="encontro-mesa"
      className="relative isolate overflow-hidden rounded-3xl bg-arcano p-6 text-pergaminho sm:p-8"
    >
      <div
        aria-hidden="true"
        className="absolute -inset-24 -z-10 opacity-70 blur-3xl"
        style={{
          background:
            'radial-gradient(closest-side at 85% 15%, var(--color-eter), transparent), radial-gradient(closest-side at 10% 100%, var(--color-teal-800), transparent)',
        }}
      />
      <p className="text-sm font-semibold tracking-wide text-gold-300 uppercase">{t('eyebrow')}</p>
      <div className="mt-1 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="space-y-1">
          <h2 id="encontro-mesa" className="font-display text-2xl font-semibold sm:text-3xl">
            {tables.length ? t('titlePlaying', { count: tables.length }) : t('title')}
          </h2>
          <p className="max-w-xl text-ink-200">{t('hint')}</p>
        </div>
        <Link href={`/mesa/${eventId}`} className={startClass}>
          <Icon name="table" />
          {t('start')}
        </Link>
      </div>

      {tables.length > 0 && (
        <ul className="mt-6 space-y-2">
          {tables.map((table) => {
            const names = table.players.map((p) => p.name).join(', ');
            return (
              <li
                key={table.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/10 p-3 ring-1 ring-white/20"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{names}</p>
                  <p className="text-sm text-ink-200">
                    {tf(isGameFormat(table.format) ? table.format : 'other')} ·{' '}
                    {t('started', { when: format.relativeTime(table.startedAt, now) })}
                  </p>
                </div>
                {table.canResume && (
                  <Link
                    href={`/mesa/${eventId}?partida=${table.id}`}
                    className="btn bg-accent px-4 text-on-accent hover:bg-gold-300"
                    aria-label={t('resumeLabel', { players: names })}
                  >
                    <Icon name="play" />
                    {t('resume')}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {others && <p className="mt-3 text-sm text-ink-200">{t('onlyPlayers')}</p>}
    </section>
  );
}
