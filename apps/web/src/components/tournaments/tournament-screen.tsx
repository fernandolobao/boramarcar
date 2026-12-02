'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import { Icon } from '../icons';

export interface ScreenSeat {
  id: string;
  name: string;
  /** Números do modo mesa (etapa 2): só quando a mesa mandou e ainda está em jogo. */
  live?: {
    life: number;
    poison: number;
    commanderDamage: number;
    commanders: string[];
    out: 'conceded' | 'defeated' | null;
  };
}

export interface ScreenTableView {
  id: string;
  number: number;
  seats: ScreenSeat[];
  /** Inscrições que venceram a mesa (vazio: em jogo, ou empate). */
  winners: string[];
  reported: boolean;
}

export interface ScreenRound {
  number: number;
  label: string;
  tables: ScreenTableView[];
}

export interface TournamentScreenProps {
  name: string;
  subtitle: string;
  running: boolean;
  /** "Rodada 2 de 3" ou o nome da etapa (ex.: "Final"). */
  roundLabel: string | null;
  /** Início da rodada atual (ISO), para o relógio. */
  startedAt: string | null;
  rounds: ScreenRound[];
  /** Rodadas planejadas que ainda não começaram (colunas vazias no caminho). */
  upcoming: string[];
  /** Mesas da rodada atual, na ordem do destaque (em jogo primeiro). */
  featured: ScreenTableView[];
  standings: { rank: number; name: string; points: number; record: string }[];
  champion: string | null;
}

/** Segundos de cada mesa no destaque. */
const ROTATE_SECONDS = 8;

function elapsed(since: string, now: number) {
  const total = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/**
 * Telão do torneio (9.6), para projetar no evento: à esquerda o caminho do torneio (uma coluna
 * por rodada, quem venceu cada mesa em dourado) e a classificação; à direita uma mesa por vez,
 * em tamanho grande, trocando a cada 8 segundos (com pausa: WCAG 2.2.2). Sempre no tema escuro
 * (`data-scheme="dark"`), que funciona melhor em projetor.
 */
export function TournamentScreen(props: TournamentScreenProps) {
  const t = useTranslations('tournaments.screen');
  const tt = useTranslations('tournaments');
  const featuredTitle = useId();
  const pathTitle = useId();
  const standingsTitle = useId();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [fullscreen, setFullscreen] = useState(false);

  const featured = props.featured;
  const shown = featured.length ? featured[index % featured.length]! : null;

  // Relógio da rodada e troca da mesa em destaque.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (paused || featured.length < 2) return;
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % featured.length),
      ROTATE_SECONDS * 1000,
    );
    return () => clearInterval(timer);
  }, [paused, featured.length]);
  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const current = props.rounds.at(-1)?.number;

  return (
    <div data-scheme="dark" className="min-h-dvh bg-canvas text-fg">
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto flex min-h-dvh max-w-[120rem] flex-col gap-4 px-4 py-4 focus:outline-none sm:px-6 lg:py-6"
      >
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-bold text-balance lg:text-4xl">
              {props.name}
            </h1>
            <p className="text-fg-muted">{props.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {props.running ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-line-strong px-3 py-1 text-sm font-semibold">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-danger motion-safe:animate-pulse"
                />
                {tt('public.live')}
              </span>
            ) : null}
            {props.roundLabel && (
              <span className="rounded-full border border-line-strong px-3 py-1 text-sm font-semibold">
                {props.roundLabel}
              </span>
            )}
            {props.running && props.startedAt && (
              <span className="rounded-full bg-accent px-3 py-1 text-sm font-bold text-on-accent tabular-nums">
                <span className="sr-only">{t('clock')}: </span>
                {elapsed(props.startedAt, now)}
              </span>
            )}
            <button
              type="button"
              className="btn-secondary min-h-9 px-3 text-sm"
              aria-pressed={paused}
              onClick={() => setPaused((p) => !p)}
            >
              <Icon name={paused ? 'play' : 'pause'} />
              {paused ? t('resume') : t('pause')}
            </button>
            <button
              type="button"
              className="btn-secondary min-h-9 px-3 text-sm"
              onClick={toggleFullscreen}
            >
              <Icon name={fullscreen ? 'exitFullscreen' : 'fullscreen'} />
              {fullscreen ? t('exitFullscreen') : t('fullscreen')}
            </button>
          </div>
        </header>

        {props.champion && (
          <p className="flex items-center gap-3 rounded-2xl bg-accent px-5 py-3 text-xl font-bold text-on-accent">
            <Icon name="winner" className="size-6" />
            {t('champion', { name: props.champion })}
          </p>
        )}

        <div className="grid flex-1 gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="min-w-0 rounded-2xl border border-line bg-surface p-4">
              <h2 id={pathTitle} className="font-display text-xl font-bold">
                {t('path')}
              </h2>
              {/* Rola para o lado quando há muitas rodadas: região com foco pelo teclado. */}
              <div
                role="region"
                aria-labelledby={pathTitle}
                // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- região rolável precisa de foco pelo teclado
                tabIndex={0}
                className="mt-3 flex gap-3 overflow-x-auto rounded-lg pb-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {props.rounds.map((round) => (
                  <div key={round.number} className="flex min-w-40 flex-1 flex-col gap-2">
                    <h3 className="text-xs font-bold tracking-wide text-fg-muted uppercase">
                      {round.label}
                    </h3>
                    <ul className="flex flex-col gap-2">
                      {round.tables.map((table) => (
                        <li
                          key={table.id}
                          className={`rounded-xl border p-2 text-sm ${
                            round.number === current && !table.reported
                              ? 'border-primary ring-2 ring-primary/40'
                              : 'border-line'
                          } bg-surface-muted`}
                        >
                          <p className="text-xs font-semibold text-fg-muted">
                            {tt('table', { number: table.number })}
                          </p>
                          <ul>
                            {table.seats.map((seat) => {
                              const won = table.winners.includes(seat.id);
                              const lost = table.reported && !won && table.winners.length > 0;
                              return (
                                <li
                                  key={seat.id}
                                  className={`flex items-center justify-between gap-2 ${
                                    won ? 'font-bold text-accent-text' : ''
                                  } ${lost ? 'text-fg-muted line-through' : ''}`}
                                >
                                  <span className="truncate">{seat.name}</span>
                                  {seat.live && !table.reported && (
                                    <span
                                      className={`shrink-0 tabular-nums ${seat.live.out ? 'text-fg-muted line-through' : 'font-semibold'}`}
                                    >
                                      <span className="sr-only">{t('life')}: </span>
                                      {seat.live.life}
                                    </span>
                                  )}
                                  {won && (
                                    <>
                                      <Icon name="winner" className="size-4 shrink-0" />
                                      <span className="sr-only">{t('won')}</span>
                                    </>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {props.upcoming.map((label) => (
                  <div key={label} className="flex min-w-40 flex-1 flex-col gap-2">
                    <h3 className="text-xs font-bold tracking-wide text-fg-muted uppercase">
                      {label}
                    </h3>
                    <p className="rounded-xl border border-dashed border-line-strong p-3 text-sm text-fg-muted">
                      {t('notStarted')}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {props.standings.length > 0 && (
              <section
                aria-labelledby={standingsTitle}
                className="rounded-2xl border border-line bg-surface p-4"
              >
                <h2 id={standingsTitle} className="font-display text-xl font-bold">
                  {tt('standings')}
                </h2>
                <table className="mt-2 w-full text-sm tabular-nums lg:text-base">
                  <thead className="text-xs text-fg-muted uppercase">
                    <tr>
                      <th scope="col" className="py-1 pe-2 text-start">
                        #
                      </th>
                      <th scope="col" className="py-1 pe-2 text-start">
                        {t('player')}
                      </th>
                      <th scope="col" className="py-1 pe-2 text-end">
                        {t('record')}
                      </th>
                      <th scope="col" className="py-1 text-end">
                        {t('points')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {props.standings.map((s) => (
                      <tr key={`${s.rank}-${s.name}`}>
                        <td className="py-1 pe-2 font-bold text-fg-muted">{s.rank}º</td>
                        <th scope="row" className="py-1 pe-2 text-start font-medium">
                          {s.name}
                        </th>
                        <td className="py-1 pe-2 text-end">{s.record}</td>
                        <td className="py-1 text-end font-bold">{s.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>

          <section
            aria-labelledby={featuredTitle}
            className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={featuredTitle} className="font-display text-2xl font-bold lg:text-3xl">
                {shown ? tt('table', { number: shown.number }) : t('featured')}
              </h2>
              {shown && (
                <p className="text-sm font-semibold text-fg-muted">
                  {shown.reported ? t('finished') : t('inPlay')} ·{' '}
                  {t('tableOf', { index: (index % featured.length) + 1, total: featured.length })}
                </p>
              )}
            </div>
            {shown ? (
              <ul
                className={`grid flex-1 gap-3 ${shown.seats.length > 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}
              >
                {shown.seats.map((seat) => {
                  const won = shown.winners.includes(seat.id);
                  const live = shown.reported ? undefined : seat.live;
                  const lost =
                    (shown.reported && !won && shown.winners.length > 0) || Boolean(live?.out);
                  return (
                    <li
                      key={seat.id}
                      className={`flex min-h-28 flex-col justify-between gap-2 rounded-2xl border-2 p-4 ${
                        won ? 'border-accent bg-accent/15' : 'border-line bg-surface-muted'
                      } ${lost ? 'opacity-50' : ''}`}
                    >
                      <span className="min-w-0">
                        <span className="block text-xl font-bold break-words lg:text-2xl">
                          {seat.name}
                        </span>
                        {live && live.commanders.length > 0 && (
                          <span className="block truncate text-sm text-fg-muted lg:text-base">
                            {live.commanders.join(' & ')}
                          </span>
                        )}
                      </span>
                      {live && (
                        <span className="flex flex-wrap items-end justify-between gap-2">
                          <span className="font-display text-6xl leading-none font-bold tabular-nums lg:text-8xl">
                            <span className="sr-only">{t('life')}: </span>
                            {live.life}
                          </span>
                          <span className="flex flex-wrap gap-2 text-sm font-semibold tabular-nums">
                            {live.poison > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-surface px-2 py-1">
                                <Icon name="poison" className="size-4" />
                                <span className="sr-only">{t('poison')}: </span>
                                {live.poison}
                              </span>
                            )}
                            {live.commanderDamage > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-surface px-2 py-1">
                                <span aria-hidden="true">⚔</span>
                                <span className="sr-only">{t('commanderDamage')}: </span>
                                {live.commanderDamage}
                              </span>
                            )}
                            {live.out && (
                              <span className="rounded-lg bg-surface px-2 py-1">
                                {t(live.out === 'conceded' ? 'conceded' : 'defeated')}
                              </span>
                            )}
                          </span>
                        </span>
                      )}
                      {won && (
                        <span className="mt-2 inline-flex items-center gap-2 text-lg font-bold text-accent-text">
                          <Icon name="winner" className="size-5" />
                          {t('won')}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-fg-muted">{t('noTables')}</p>
            )}
            {featured.length > 1 && (
              <div aria-hidden="true" className="flex flex-col gap-2">
                <div className="h-1 overflow-hidden rounded-full bg-line">
                  <div
                    key={`${index}-${paused}`}
                    className={`h-full bg-primary ${paused ? 'w-0' : 'screen-progress'}`}
                    style={{ animationDuration: `${ROTATE_SECONDS}s` }}
                  />
                </div>
                <div className="flex justify-center gap-1.5">
                  {featured.map((f, i) => (
                    <span
                      key={f.id}
                      className={`size-2 rounded-full ${i === index % featured.length ? 'bg-primary' : 'bg-line-strong'}`}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
