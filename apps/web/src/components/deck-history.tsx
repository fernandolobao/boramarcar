'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useConfirmUnlink } from './deck-source-link';
import { Icon } from './icons';

interface Metrics {
  score: number | null;
  bracket: number | null;
  totalCards: number;
  lands: number;
  averageCmc: number;
  manaCurve: Record<string, number>;
}

interface Change {
  kind: 'added' | 'removed' | 'quantity' | 'print' | 'foil' | 'proxy';
  name: string;
  board: string;
  from: number;
  to: number;
}

interface Version {
  id: string;
  kind: 'start' | 'create' | 'edit' | 'import' | 'sync' | 'restore';
  restoredFrom: string | null;
  createdAt: string;
  updatedAt: string;
  metrics: Metrics;
  previousMetrics: Metrics | null;
  changes: Change[];
  current: boolean;
}

const BOARDS = ['commander', 'mainboard', 'sideboard', 'maybeboard', 'tokens'] as const;
const CURVE = ['0', '1', '2', '3', '4', '5', '6', '7+'];
/** Mudanças mostradas sem abrir "ver todas". */
const SHOWN = 8;

/**
 * Histórico do deck (só o dono): cada versão com o que mudou em relação à anterior, os números
 * do momento (nota, bracket, cartas, terrenos, CMC médio e curva, com a diferença) e "Voltar
 * para esta versão" (confirmação em dois cliques; vira uma versão nova, dá para desfazer).
 */
export function DeckHistory({ deckId }: { deckId: string }) {
  const t = useTranslations('decks.history');
  const tb = useTranslations('decks.boards');
  const format = useFormatter();
  const router = useRouter();
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [error, setError] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  // Recarrega quando muda (tentar de novo, depois de voltar a uma versão).
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let alive = true;
    api<{ versions: Version[] }>(`/api/v1/decks/${deckId}/versions`)
      .then((r) => {
        if (!alive) return;
        setVersions(r.versions);
        setError(false);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, [deckId, reload]);
  const load = () => setReload((n) => n + 1);

  const confirmUnlink = useConfirmUnlink();
  const restore = async (v: Version) => {
    // Voltar a uma versão muda a lista: num deck importado, desvincula da origem.
    if (!(await confirmUnlink())) return;
    setBusy(true);
    try {
      await api(`/api/v1/decks/${deckId}/versions/${v.id}/restore`, { method: 'POST' });
      setStatus(t('restored', { date: format.dateTime(new Date(v.updatedAt), 'short') }));
      setConfirming(null);
      load();
      router.refresh();
    } catch {
      setStatus(t('restoreError'));
    } finally {
      setBusy(false);
    }
  };

  const boardLabel = (board: string) =>
    (BOARDS as readonly string[]).includes(board) ? tb(board as (typeof BOARDS)[number]) : board;
  const changeText = (c: Change) => {
    const where = c.board === 'mainboard' ? '' : ` (${boardLabel(c.board)})`;
    switch (c.kind) {
      case 'added':
        return t('change.added', { name: c.name, count: c.to }) + where;
      case 'removed':
        return t('change.removed', { name: c.name, count: c.from }) + where;
      case 'quantity':
        return t('change.quantity', { name: c.name, from: c.from, to: c.to }) + where;
      case 'print':
        return t('change.print', { name: c.name }) + where;
      case 'foil':
        return t('change.foil', { name: c.name, from: c.from, to: c.to }) + where;
      default:
        return t('change.proxy', { name: c.name, from: c.from, to: c.to }) + where;
    }
  };

  /** Número com a diferença para a versão anterior: "62 (+4)". */
  const metric = (value: number | null, before: number | null | undefined, digits = 0) => {
    if (value === null) return '—';
    const shown = format.number(value, { maximumFractionDigits: digits });
    if (before === null || before === undefined || before === value) return shown;
    const diff = value - before;
    const sign = diff > 0 ? '+' : '−';
    return `${shown} (${sign}${format.number(Math.abs(diff), { maximumFractionDigits: digits })})`;
  };

  if (error) {
    return (
      <p role="alert" className="text-danger">
        {t('loadError')}{' '}
        <button type="button" className="text-link underline" onClick={load}>
          {t('retry')}
        </button>
      </p>
    );
  }
  if (!versions) return <p className="muted">{t('loading')}</p>;
  if (!versions.length) return <p className="muted">{t('empty')}</p>;

  return (
    <div className="space-y-4">
      <p className="muted text-sm">{t('hint')}</p>
      <p role="status" className="text-sm font-medium">
        {status}
      </p>
      <ol className="space-y-3">
        {versions.map((v) => {
          const m = v.metrics;
          const p = v.previousMetrics;
          const peak = Math.max(1, ...CURVE.map((b) => m.manaCurve[b] ?? 0));
          return (
            <li key={v.id} className="space-y-3 rounded-xl border border-line p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold">
                  {t(`kind.${v.kind}`)}
                  {v.current && (
                    <span className="ms-2 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
                      {t('current')}
                    </span>
                  )}
                </h3>
                <time className="muted text-sm" dateTime={v.updatedAt}>
                  {format.dateTime(new Date(v.updatedAt), {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </time>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-5">
                <div>
                  <dt className="muted">{t('metrics.score')}</dt>
                  <dd className="font-semibold tabular-nums">{metric(m.score, p?.score)}</dd>
                </div>
                <div>
                  <dt className="muted">{t('metrics.bracket')}</dt>
                  <dd className="font-semibold tabular-nums">{metric(m.bracket, p?.bracket)}</dd>
                </div>
                <div>
                  <dt className="muted">{t('metrics.cards')}</dt>
                  <dd className="font-semibold tabular-nums">
                    {metric(m.totalCards, p?.totalCards)}
                  </dd>
                </div>
                <div>
                  <dt className="muted">{t('metrics.lands')}</dt>
                  <dd className="font-semibold tabular-nums">{metric(m.lands, p?.lands)}</dd>
                </div>
                <div>
                  <dt className="muted">{t('metrics.averageCmc')}</dt>
                  <dd className="font-semibold tabular-nums">
                    {metric(m.averageCmc, p?.averageCmc, 2)}
                  </dd>
                </div>
              </dl>

              {/* Curva de mana em miniatura; o texto por extenso vai para leitor de tela. */}
              <div>
                <p className="sr-only">
                  {t('curve', {
                    list: CURVE.map((b) => `${b}: ${m.manaCurve[b] ?? 0}`).join(', '),
                  })}
                </p>
                <div aria-hidden="true" className="flex h-10 items-end gap-1">
                  {CURVE.map((b) => (
                    <div key={b} className="flex w-6 flex-col items-center gap-0.5">
                      <div
                        className="w-full rounded-t bg-primary/70"
                        style={{ height: `${((m.manaCurve[b] ?? 0) / peak) * 28}px` }}
                      />
                      <span className="text-[10px] leading-none text-fg-muted">{b}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Primeira versão: a lista toda "entrou"; basta dizer quantas cartas. */}
              {v.previousMetrics === null ? (
                <p className="muted text-sm">{t('firstVersion', { count: m.totalCards })}</p>
              ) : v.changes.length > 0 ? (
                <div className="text-sm">
                  <ul className="space-y-0.5">
                    {v.changes.slice(0, SHOWN).map((c) => (
                      <li key={`${c.board}-${c.name}-${c.kind}`}>{changeText(c)}</li>
                    ))}
                  </ul>
                  {v.changes.length > SHOWN && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-link">
                        {t('more', { count: v.changes.length - SHOWN })}
                      </summary>
                      <ul className="mt-1 space-y-0.5">
                        {v.changes.slice(SHOWN).map((c) => (
                          <li key={`${c.board}-${c.name}-${c.kind}`}>{changeText(c)}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              ) : (
                <p className="muted text-sm">{t('noChanges')}</p>
              )}

              {!v.current &&
                (confirming === v.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="btn-primary min-h-9 px-3 text-sm"
                      disabled={busy}
                      onClick={() => void restore(v)}
                    >
                      <Icon name="undo" />
                      {t('confirm')}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary min-h-9 px-3 text-sm"
                      onClick={() => setConfirming(null)}
                    >
                      {t('cancel')}
                    </button>
                    <span className="muted text-sm">{t('confirmHint')}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn-secondary min-h-9 px-3 text-sm"
                    aria-label={t('restoreLabel', {
                      date: format.dateTime(new Date(v.updatedAt), {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }),
                    })}
                    onClick={() => setConfirming(v.id)}
                  >
                    <Icon name="undo" />
                    {t('restore')}
                  </button>
                ))}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
