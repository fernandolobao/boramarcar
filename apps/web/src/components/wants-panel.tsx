'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { api } from '@/lib/api';
import { CardName } from './card-dialog';
import type { MissingCard } from './missing-cards';
import { Switch } from './ds/switch';
import { Icon } from './icons';
import { FormError } from './use-api-action';

export interface WantsView {
  sharing: boolean;
  wants: MissingCard[];
  iHave: { name: string; free: number; wantedBy: { userId: string; name: string }[] }[];
}

/** Quantos itens de "o grupo procura e você tem" aparecem antes de "Ver todas". */
const SHOWN = 6;

/**
 * Procuro / Tenho (17.5) na Coleção, num cartão compacto: o estado (participa ou não) no topo, o
 * interruptor com a explicação curta, o que o grupo procura e você tem livre (com quem procura) e
 * o atalho para o que falta nos decks. O que você procura vem dos decks.
 */
export function WantsPanel({ view }: { view: WantsView }) {
  const t = useTranslations('wants');
  const te = useTranslations('errors');
  const router = useRouter();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [all, setAll] = useState(false);
  const shown = all ? view.iHave : view.iHave.slice(0, SHOWN);

  const setSharing = async (enabled: boolean) => {
    setBusy(true);
    setError('');
    try {
      await api('/api/v1/me/wants/sharing', { method: 'PUT', body: { enabled } });
      setStatus(enabled ? t('sharingOn') : t('sharingOff'));
      router.refresh();
    } catch {
      setError(te('internal_error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card flex h-full flex-col gap-4" aria-labelledby={`${id}-title`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${id}-title`} className="section-title mb-0">
          {t('title')}
        </h2>
        {/* Estado em texto e ícone (não só na cor do interruptor). */}
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
            view.sharing ? 'bg-primary text-on-primary' : 'bg-surface-muted text-fg-muted'
          }`}
        >
          <Icon name={view.sharing ? 'ok' : 'private'} className="size-3.5" />
          {view.sharing ? t('statusOn') : t('statusOff')}
        </span>
      </div>

      <div className="rounded-xl bg-surface-muted px-3 py-2">
        <Switch
          label={t('sharing')}
          description={t('sharingHint')}
          checked={view.sharing}
          disabled={busy}
          onChange={(enabled) => void setSharing(enabled)}
        />
      </div>
      <p role="status" className="sr-only">
        {status}
      </p>
      <FormError message={error} />

      <div className="space-y-2">
        <h3 className="font-semibold">
          {t('iHaveTitle')}
          {view.iHave.length > 0 && (
            <span className="muted font-normal"> ({view.iHave.length})</span>
          )}
        </h3>
        {view.iHave.length === 0 ? (
          <p className="muted text-sm">{t('iHaveEmpty')}</p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {shown.map((h) => (
              <li key={h.name} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">
                  <CardName name={h.name} />
                </span>
                <span className="muted">
                  {t('wantedBy', {
                    names: h.wantedBy.map((p) => p.name).join(', '),
                    count: h.free,
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
        {view.iHave.length > SHOWN && (
          <button
            type="button"
            className="text-sm font-medium text-link underline underline-offset-2"
            aria-expanded={all}
            onClick={() => setAll((v) => !v)}
          >
            {all ? t('showLess') : t('showAll', { count: view.iHave.length })}
          </button>
        )}
        {!view.sharing && view.iHave.length > 0 && (
          <p className="muted text-sm">{t('iHaveHint')}</p>
        )}
      </div>

      <p className="mt-auto border-t border-line pt-3 text-sm">
        <Link href="/decks" className="text-link underline underline-offset-2">
          {view.wants.length ? t('missingLink', { count: view.wants.length }) : t('seeDecks')}
        </Link>
      </p>
    </section>
  );
}
