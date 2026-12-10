'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { CardName } from './card-dialog';
import { CardSearch } from './card-search';
import { Switch } from './ds/switch';
import { Icon } from './icons';
import { FormError } from './use-api-action';

export interface WantsView {
  sharing: boolean;
  wants: {
    id: string;
    name: string;
    quantity: number;
    haves: { userId: string; name: string; free: number }[];
  }[];
  iHave: { name: string; free: number; wantedBy: { userId: string; name: string }[] }[];
}

/**
 * Procuro / Tenho (17.5): as cartas que você procura, com quem dos seus grupos tem cópias livres
 * (entre quem compartilha), e as que o grupo procura e você tem. Compartilhar é opcional e
 * desligado por padrão; mostra só as cartas que alguém procura, nunca a coleção inteira.
 */
export function WantsPanel({ view }: { view: WantsView }) {
  const t = useTranslations('wants');
  const te = useTranslations('errors');
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState('');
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
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'not_found' ? t('notFound') : te('internal_error'),
      );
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

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const card = name.trim();
          if (!card) return;
          void call(
            () => api('/api/v1/me/wants', { method: 'POST', body: { name: card } }),
            t('added', { name: card }),
          ).then(() => setName(''));
        }}
      >
        <div className="min-w-0 flex-[1_1_16rem]">
          <CardSearch id={`${id}-card`} label={t('cardLabel')} value={name} onChange={setName} />
        </div>
        <button className="btn-primary" disabled={busy || !name.trim()}>
          <Icon name="add" />
          {t('add')}
        </button>
      </form>
      <p role="status" className="text-sm">
        {status}
      </p>
      <FormError message={error} />

      <div className="space-y-2">
        <h3 className="font-semibold">{t('mineTitle')}</h3>
        {view.wants.length === 0 ? (
          <p className="muted text-sm">{t('mineEmpty')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {view.wants.map((w) => (
              <li key={w.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
                <div className="min-w-0 flex-[1_1_14rem] space-y-0.5">
                  <p className="font-medium">
                    <CardName name={w.name} />
                    {w.quantity > 1 && <span className="muted"> × {w.quantity}</span>}
                  </p>
                  <p className="muted text-sm">
                    {w.haves.length
                      ? t('haves', {
                          list: w.haves
                            .map((h) => t('haveItem', { name: h.name, count: h.free }))
                            .join(', '),
                        })
                      : t('nobody')}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-secondary min-h-9 px-3 text-xs"
                  disabled={busy}
                  aria-label={t('removeLabel', { name: w.name })}
                  onClick={() =>
                    void call(
                      () => api(`/api/v1/me/wants/${w.id}`, { method: 'DELETE' }),
                      t('removed', { name: w.name }),
                    )
                  }
                >
                  <Icon name="delete" />
                  {t('remove')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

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
