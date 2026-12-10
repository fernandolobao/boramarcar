'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { api } from '@/lib/api';
import { CardName } from './card-dialog';
import type { MissingCard } from './missing-cards';
import { Switch } from './ds/switch';
import { FormError } from './use-api-action';

export interface WantsView {
  sharing: boolean;
  wants: MissingCard[];
  iHave: { name: string; free: number; wantedBy: { userId: string; name: string }[] }[];
}

/**
 * Procuro / Tenho (17.5) na Coleção: participar (opcional, desligado por padrão) e o que o grupo
 * procura e você tem livre. O que você procura vem dos seus decks e aparece em cada deck e na
 * lista de decks.
 */
export function WantsPanel({ view }: { view: WantsView }) {
  const t = useTranslations('wants');
  const te = useTranslations('errors');
  const router = useRouter();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const call = async (action: () => Promise<unknown>, message?: string) => {
    setBusy(true);
    setError('');
    try {
      await action();
      if (message) setStatus(message);
      router.refresh();
    } catch {
      setError(te('internal_error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card space-y-5" aria-labelledby={`${id}-title`}>
      <div className="space-y-1">
        <h2 id={`${id}-title`} className="section-title mb-0">
          {t('title')}
        </h2>
        <p className="muted text-sm">{t('intro')}</p>
      </div>

      <Switch
        label={t('sharing')}
        description={t('sharingHint')}
        checked={view.sharing}
        disabled={busy}
        onChange={(enabled) =>
          void call(
            () => api('/api/v1/me/wants/sharing', { method: 'PUT', body: { enabled } }),
            enabled ? t('sharingOn') : t('sharingOff'),
          )
        }
      />

      <p className="text-sm">
        <Link href="/decks" className="text-link underline underline-offset-2">
          {t('seeDecks')}
        </Link>
      </p>
      <p role="status" className="text-sm">
        {status}
      </p>
      <FormError message={error} />

      <div className="space-y-2">
        <h3 className="font-semibold">{t('iHaveTitle')}</h3>
        {view.iHave.length === 0 ? (
          <p className="muted text-sm">{t('iHaveEmpty')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {view.iHave.map((h) => (
              <li key={h.name} className="space-y-0.5 py-2">
                <p className="font-medium">
                  <CardName name={h.name} />
                </p>
                <p className="muted text-sm">
                  {t('wantedBy', {
                    names: h.wantedBy.map((p) => p.name).join(', '),
                    count: h.free,
                  })}
                </p>
              </li>
            ))}
          </ul>
        )}
        {!view.sharing && view.iHave.length > 0 && <p className="text-sm">{t('iHaveHint')}</p>}
      </div>
    </section>
  );
}
