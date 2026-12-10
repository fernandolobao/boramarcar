'use client';

import type { ScoredRole } from '@boramarcar/core';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { CardName } from './card-dialog';
import { useConfirmUnlink } from './deck-source-link';
import { Icon } from './icons';
import { ManaCost } from './mana';
import { ManaOrb } from './mana-orb';
import { FormError } from './use-api-action';

interface Owned {
  name: string;
  manaCost: string | null;
  typeLine: string;
  imageUri: string | null;
  free: number;
  owned: number;
}
interface RoleUpgrade {
  role: ScoredRole;
  have: number;
  target: number;
  cards: Owned[];
}
interface Cheap {
  name: string;
  manaCost: string | null;
  priceUsd: string | null;
  priceBrl?: number | null;
}

/**
 * "Melhore com o que você já tem" (17.2): para cada função abaixo da meta (remoção, compra, ramp,
 * varredura), as cartas da sua coleção que fazem a função e cabem no deck, com "Adicionar ao deck";
 * depois, se quiser, as mais baratas para comprar, em reais. Só o dono do deck vê.
 */
export function DeckUpgrades({ deckId }: { deckId: string }) {
  const t = useTranslations('analysis.upgrades');
  const ta = useTranslations('analysis');
  const te = useTranslations('errors');
  const [state, setState] = useState<
    | { kind: 'idle' | 'loading' }
    | { kind: 'done'; roles: RoleUpgrade[] }
    | { kind: 'error'; message: string }
  >({ kind: 'idle' });
  const load = () => {
    setState({ kind: 'loading' });
    api<{ roles: RoleUpgrade[] }>(`/api/v1/decks/${deckId}/upgrades`)
      .then((r) => setState({ kind: 'done', roles: r.roles }))
      .catch(() => setState({ kind: 'error', message: te('internal_error') }));
  };
  return (
    <section className="space-y-3" aria-labelledby="melhorar-titulo">
      <h2 id="melhorar-titulo" className="section-title mb-0">
        {t('title')}
      </h2>
      <p className="muted text-sm">{t('hint')}</p>
      {state.kind === 'idle' && (
        <button type="button" className="btn-primary" onClick={load}>
          <Icon name="collection" />
          {t('load')}
        </button>
      )}
      <div aria-live="polite" className="space-y-4">
        {state.kind === 'loading' && (
          <p className="muted flex items-center gap-2 text-sm">
            <ManaOrb size={28} />
            {t('loading')}
          </p>
        )}
        {state.kind === 'error' && <FormError message={state.message} />}
        {state.kind === 'done' &&
          (state.roles.length === 0 ? (
            <p>{t('allGood')}</p>
          ) : (
            state.roles.map((r) => (
              <RoleBlock
                key={r.role}
                deckId={deckId}
                upgrade={r}
                roleName={ta(`roles.${r.role}`)}
              />
            ))
          ))}
      </div>
    </section>
  );
}

function RoleBlock({
  deckId,
  upgrade,
  roleName,
}: {
  deckId: string;
  upgrade: RoleUpgrade;
  roleName: string;
}) {
  const t = useTranslations('analysis.upgrades');
  const te = useTranslations('errors');
  const format = useFormatter();
  const router = useRouter();
  const confirmUnlink = useConfirmUnlink();
  const id = useId();
  const [added, setAdded] = useState<Set<string>>(() => new Set());
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [cheap, setCheap] = useState<
    { kind: 'idle' | 'loading' } | { kind: 'done'; cards: Cheap[] } | { kind: 'error' }
  >({ kind: 'idle' });

  const add = async (name: string) => {
    if (!(await confirmUnlink())) return;
    setBusy(name);
    setError('');
    try {
      await api(`/api/v1/decks/${deckId}/lines`, {
        method: 'POST',
        body: { name, board: 'mainboard', quantity: 1, proxies: 0 },
      });
      setAdded((s) => new Set(s).add(name));
      setStatus(t('added', { name }));
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : te('internal_error'));
    } finally {
      setBusy(null);
    }
  };

  const loadCheap = () => {
    setCheap({ kind: 'loading' });
    api<{ cards: Cheap[] }>(
      `/api/v1/decks/${deckId}/alternatives?role=${upgrade.role}&maxCmc=4&sort=price`,
    )
      .then((r) => setCheap({ kind: 'done', cards: r.cards.slice(0, 6) }))
      .catch(() => setCheap({ kind: 'error' }));
  };
  const price = (c: Cheap) =>
    c.priceBrl != null
      ? format.number(c.priceBrl, { style: 'currency', currency: 'BRL' })
      : c.priceUsd
        ? format.number(Number(c.priceUsd), { style: 'currency', currency: 'USD' })
        : t('noPrice');

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <h3 className="font-semibold">
        {t('roleTitle', { role: roleName, have: upgrade.have, target: upgrade.target })}
      </h3>
      {upgrade.cards.length === 0 ? (
        <p className="text-sm">{t('noneOwned', { role: roleName.toLowerCase() })}</p>
      ) : (
        <>
          <p className="muted text-sm">{t('fromCollection')}</p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {upgrade.cards.map((card) => (
              <li key={card.name} className="space-y-1">
                {card.imageUri && (
                  <div className="relative aspect-[488/680] overflow-hidden rounded-[4.5%/3.2%] bg-surface-muted">
                    <Image
                      src={card.imageUri}
                      alt=""
                      fill
                      unoptimized
                      sizes="(min-width: 1024px) 12rem, 45vw"
                      className="object-cover"
                    />
                  </div>
                )}
                <p className="flex flex-wrap items-center gap-1 text-sm font-medium">
                  <CardName name={card.name} />
                  {card.manaCost && <ManaCost cost={card.manaCost} />}
                </p>
                <p className="muted text-xs">
                  {card.free > 0 ? t('free', { count: card.free }) : t('allInUse')}
                </p>
                {added.has(card.name) ? (
                  <p className="flex items-center gap-1 text-sm font-medium">
                    <Icon name="ok" className="size-4 shrink-0" />
                    {t('inDeck')}
                  </p>
                ) : (
                  <button
                    type="button"
                    className="btn-secondary min-h-9 px-3 text-xs"
                    disabled={busy !== null}
                    aria-label={t('addLabel', { name: card.name })}
                    onClick={() => void add(card.name)}
                  >
                    <Icon name="add" />
                    {t('add')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <p role="status" className="text-sm">
        {status}
      </p>
      <FormError message={error} />
      <div className="space-y-2">
        <button
          type="button"
          className="btn-secondary"
          aria-expanded={cheap.kind !== 'idle'}
          aria-controls={`${id}-cheap`}
          aria-label={cheap.kind === 'idle' ? t('cheapestLabel', { role: roleName }) : undefined}
          onClick={() => (cheap.kind === 'idle' ? loadCheap() : setCheap({ kind: 'idle' }))}
        >
          <Icon name="price" />
          {cheap.kind === 'idle' ? t('cheapest') : t('hideCheapest')}
        </button>
        <div id={`${id}-cheap`} hidden={cheap.kind === 'idle'}>
          {cheap.kind === 'loading' && <p className="muted text-sm">{t('loadingCheap')}</p>}
          {cheap.kind === 'error' && <FormError message={t('cheapError')} />}
          {cheap.kind === 'done' &&
            (cheap.cards.length === 0 ? (
              <p className="text-sm">{t('noCheap')}</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {cheap.cards.map((c) => (
                  <li
                    key={c.name}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <span className="flex flex-wrap items-center gap-1">
                      <CardName name={c.name} />
                      {c.manaCost && <ManaCost cost={c.manaCost} />}
                    </span>
                    <span className="font-medium tabular-nums">{price(c)}</span>
                  </li>
                ))}
              </ul>
            ))}
          {cheap.kind === 'done' && <p className="muted mt-1 text-xs">{t('priceHint')}</p>}
        </div>
      </div>
    </div>
  );
}
