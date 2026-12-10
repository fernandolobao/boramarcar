'use client';

import {
  COLLECTION_CMCS,
  COLLECTION_COLORS,
  COLLECTION_RARITIES,
  COLLECTION_SORTS,
  COLLECTION_TYPES,
  collectionFacets,
  collectionTotals,
  filterCollection,
  releaseYear,
  sortCollection,
  unitPriceUsd,
  type CardData,
  type CollectionColor,
  type CollectionFilters,
  type CollectionSort,
  type CollectionType,
} from '@boramarcar/core';
import Image from 'next/image';
import { HoloLayers } from './holo-effects';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api } from '@/lib/api';
import { CardDialog, type CardNavigation } from './card-dialog';
import { CardSearch } from './card-search';
import { CardScanButton } from './card-scanner';
import { Icon } from './icons';
import { ManaSymbol, useColorName } from './mana';
import { fetchPrints, printLabel, PrintPicker } from './print-picker';
import { FormError, useApiAction } from './use-api-action';
import { EmptyState } from './empty-state';
import { Modal, ModalButton } from './modal-button';
import { CollectionImport } from './collection-import';
import { NumberField } from './ds/number-field';
import { Choices } from './ds/choices';
import { Select } from '@/components/ds/select';
import { ConfirmDialog } from './ds/confirm-dialog';
import { Checkbox } from '@/components/ds/checkbox';

export interface CollectionViewEntry {
  id: string;
  name: string;
  scryfallId: string | null;
  quantity: number;
  foil: boolean;
  card: CardData | null;
  addedAt: string;
  decks: { deckId: string; deckName: string; quantity: number; proxies: number }[];
}

/** Quantas linhas aparecem de cada vez (muitas imagens de uma vez pesam no celular). */
const PAGE = 120;

const EMPTY: CollectionFilters = { colorMode: 'any', foil: 'all', inDeck: 'all' };

function activeCount(f: CollectionFilters) {
  return [
    f.text?.trim(),
    f.colors?.length,
    f.cmcs?.length,
    f.types?.length,
    f.set,
    f.year,
    f.artist?.trim(),
    f.rarity,
    f.foil !== 'all',
    f.inDeck !== 'all',
  ].filter(Boolean).length;
}

const toggle = <T,>(list: readonly T[] | undefined, value: T) =>
  list?.includes(value) ? list.filter((v) => v !== value) : [...(list ?? []), value];

/**
 * Coleção pessoal: totais e valor, adicionar cartas, filtros (cor, custo, tipo, edição, ano,
 * ilustrador, raridade, foil, em deck), ordem e duas visualizações densas (galeria e lista).
 * Filtra no navegador: a coleção vem inteira do servidor.
 */
export function CollectionView({
  entries,
  brlRate,
  rateDate,
  canScan = false,
  aside,
}: {
  entries: CollectionViewEntry[];
  /** Ao lado do resumo em telas largas (o cartão do Procuro / Tenho). */
  aside?: ReactNode;
  /** Leitura pela câmera liberada (flag `card-scanner`). */
  canScan?: boolean;
  /** Cotação USD→BRL; sem ela, só dólar. */
  brlRate: number | null;
  rateDate: string | null;
}) {
  const t = useTranslations('collection');
  const format = useFormatter();
  const [filters, setFilters] = useState<CollectionFilters>(EMPTY);
  const [sort, setSort] = useState<CollectionSort>('name');
  const [view, setView] = useState<'gallery' | 'list'>('gallery');
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const usd = (v: number) => format.number(v, { style: 'currency', currency: 'USD' });
  const brl = (v: number) => format.number(v, { style: 'currency', currency: 'BRL' });
  const money = (v: number) => (brlRate ? `${brl(v * brlRate)} (${usd(v)})` : usd(v));

  const totals = useMemo(() => collectionTotals(entries), [entries]);
  const facets = useMemo(() => collectionFacets(entries), [entries]);
  const visible = useMemo(
    () => sortCollection(filterCollection(entries, filters), sort),
    [entries, filters, sort],
  );
  const shownTotals = useMemo(() => collectionTotals(visible), [visible]);
  const page = visible.slice(0, limit);
  const resultsText = t('results', {
    shown: visible.length,
    total: entries.length,
    copies: shownTotals.copies,
    value: money(shownTotals.valueUsd),
  });
  const current = openId ? (entries.find((e) => e.id === openId) ?? null) : null;
  /** Carrossel na janela da carta: a ordem e os filtros da página (todas as linhas visíveis). */
  const navigationFor = (id: string): CardNavigation | undefined => {
    const index = visible.findIndex((e) => e.id === id);
    if (index < 0) return undefined;
    const prev = visible[index - 1] ?? null;
    const next = visible[index + 1] ?? null;
    return {
      index: index + 1,
      total: visible.length,
      prev: prev?.name ?? null,
      next: next?.name ?? null,
      onPrev: () => prev && setOpenId(prev.id),
      onNext: () => next && setOpenId(next.id),
    };
  };

  const update = (patch: Partial<CollectionFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setLimit(PAGE);
  };
  const open = (entry: CollectionViewEntry, el: HTMLElement) => {
    opener.current = el;
    setOpenId(entry.id);
  };

  return (
    <div className="space-y-6">
      {/* Resumo (cópias, valor e "Adicionar cartas") ao lado do Procuro / Tenho em telas largas;
          a lista começa logo abaixo. */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="colecao-totais"
          className={`card flex flex-col gap-4 ${aside ? 'lg:col-span-5' : 'lg:col-span-12'}`}
        >
          <h2 id="colecao-totais" className="sr-only">
            {t('value')}
          </h2>
          <div>
            <p className="font-display text-3xl font-semibold tabular-nums">
              {t('copies', { count: totals.copies })}
            </p>
            <p className="muted text-sm">{t('unique', { count: totals.unique })}</p>
          </div>
          <div>
            <p className="muted text-sm">{t('value')}</p>
            <p className="text-2xl font-bold tabular-nums" data-testid="collection-value">
              {brlRate ? brl(totals.valueUsd * brlRate) : usd(totals.valueUsd)}
              {brlRate && (
                <span className="muted ms-2 text-base font-medium">{usd(totals.valueUsd)}</span>
              )}
            </p>
            <p className="muted text-xs">
              {t('valueHint', {
                brl: brlRate ? 'yes' : 'none',
                date: rateDate
                  ? format.dateTime(new Date(`${rateDate}T12:00:00Z`), { dateStyle: 'short' })
                  : '',
              })}
              {totals.unpriced > 0 && ` ${t('unpriced', { count: totals.unpriced })}`}
            </p>
          </div>
          {entries.length > 0 && (
            <div className="mt-auto flex flex-wrap gap-2">
              <ModalButton label={t('addTitle')} icon="add" variant="primary">
                <AddToCollection canScan={canScan} />
              </ModalButton>
              {/* A lista inteira de uma vez (planilha ou texto), ao lado de adicionar uma a uma. */}
              <ModalButton label={t('importTitle')} icon="upload">
                <CollectionImport />
              </ModalButton>
            </div>
          )}
        </section>
        {aside && <div className="lg:col-span-7">{aside}</div>}
      </div>

      {entries.length === 0 && (
        <section className="card space-y-4" aria-labelledby="colecao-adicionar">
          <h2 id="colecao-adicionar" className="section-title mb-0">
            {t('addTitle')}
          </h2>
          <AddToCollection canScan={canScan} />
          {/* Coleção vazia: a lista inteira de uma vez também (planilha ou texto). */}
          <ModalButton label={t('importTitle')} icon="upload">
            <CollectionImport />
          </ModalButton>
        </section>
      )}

      {entries.length === 0 ? (
        <EmptyState sigil="collection">{t('empty')}</EmptyState>
      ) : (
        <>
          {/* Uma linha só: busca, filtros (numa janela), ordem e o modo de ver. */}
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1 basis-60">
              <label className="label" htmlFor="colecao-busca">
                {t('search')}
              </label>
              <input
                id="colecao-busca"
                type="search"
                className="input"
                value={filters.text ?? ''}
                onChange={(e) => update({ text: e.target.value })}
              />
            </div>
            <Filters
              filters={filters}
              update={update}
              reset={() => {
                setFilters(EMPTY);
                setLimit(PAGE);
              }}
              facets={facets}
              results={resultsText}
            />
            <div>
              <Select
                label={t('sort')}
                id="colecao-ordem"
                value={String(sort)}
                onChange={(v) => setSort(v as CollectionSort)}
                options={[
                  ...COLLECTION_SORTS.map((s) => ({
                    value: String(s),
                    label: t(`sorts.${s}`),
                  })),
                ]}
              />
            </div>
            <div role="group" aria-label={t('view')} className="flex gap-1">
              {(['gallery', 'list'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  className={view === v ? 'btn-primary' : 'btn-secondary'}
                  onClick={() => setView(v)}
                >
                  <Icon name={v} />
                  {t(v)}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p role="status" className="text-sm font-medium">
              {resultsText}
            </p>
            {activeCount(filters) > 0 && (
              <button
                type="button"
                className="text-sm font-medium text-link underline underline-offset-2"
                onClick={() => {
                  setFilters(EMPTY);
                  setLimit(PAGE);
                }}
              >
                {t('clearFilters', { count: activeCount(filters) })}
              </button>
            )}
          </div>

          {view === 'gallery' ? (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8">
              {page.map((entry) => (
                <li key={entry.id}>
                  <GalleryTile entry={entry} onOpen={open} />
                </li>
              ))}
            </ul>
          ) : (
            <CollectionTable entries={page} onOpen={open} />
          )}

          {visible.length > limit && (
            <button
              type="button"
              className="btn-secondary w-full"
              onClick={() => setLimit((l) => l + PAGE)}
            >
              {t('showMore', { count: Math.min(PAGE, visible.length - limit) })}
            </button>
          )}
        </>
      )}

      {current && (
        <EntryDialog
          entry={current}
          money={money}
          navigation={navigationFor(current.id)}
          onClose={() => {
            setOpenId(null);
            opener.current?.focus();
          }}
        />
      )}
    </div>
  );
}

function GalleryTile({
  entry,
  onOpen,
}: {
  entry: CollectionViewEntry;
  onOpen: (entry: CollectionViewEntry, el: HTMLElement) => void;
}) {
  const t = useTranslations('collection');
  const td = useTranslations('decks');
  const image = entry.card?.imageUri;
  return (
    <div className="space-y-1">
      {/* Imagem e selos num bloco só: os cantos são os da carta, não os da legenda. */}
      <div className="relative">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`${t('open', { name: entry.name })} (${t('copies', { count: entry.quantity })}${entry.foil ? `, ${td('foil')}` : ''})`}
          className={`relative block aspect-[488/680] w-full overflow-hidden rounded-[4.5%/3.2%] bg-surface-muted shadow-sm ${
            entry.foil && image ? 'holo' : ''
          }`}
          onClick={(e) => onOpen(entry, e.currentTarget)}
        >
          {image ? (
            <Image
              src={image}
              alt=""
              fill
              unoptimized
              loading="lazy"
              sizes="(min-width: 1280px) 12vw, (min-width: 768px) 16vw, 33vw"
              className="object-cover"
            />
          ) : (
            <span className="absolute inset-0 grid place-items-center p-1 text-center text-xs font-medium">
              {entry.name}
            </span>
          )}
          {entry.foil && image && <span aria-hidden="true" className="foil-sheen" />}
          {entry.foil && image && <HoloLayers foil />}
        </button>
        {/* Fora do botão (o nome dele já diz as cópias), para o texto visível bater com o nome. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 left-1 rounded-md bg-noite/85 px-1.5 py-0.5 text-xs font-bold text-pergaminho tabular-nums"
        >
          ×{entry.quantity}
        </span>
        {/* Selo de foil no canto inferior esquerdo (o mesmo lugar da galeria do deck e do app), para as legendas terem o mesmo
            espaço em todas as cartas; o "foil" já está no nome do botão. */}
        {entry.foil && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[6%] left-1.5 rounded-md bg-teal-100 px-1.5 py-0.5 text-xs font-bold text-teal-900"
          >
            ✦ {td('foil')}
          </span>
        )}
      </div>
      <p className="flex flex-wrap items-center gap-1 text-xs">
        {/* Mesmo tamanho, peso e cor nos dois casos: o texto já diz se está em algum deck. */}
        <span className="inline-flex items-center gap-0.5 font-medium text-fg-muted">
          <Icon name="decks" className="size-3.5 shrink-0" />
          {entry.decks.length > 0 ? t('inDecks', { count: entry.decks.length }) : t('notInDecks')}
        </span>
      </p>
    </div>
  );
}

function CollectionTable({
  entries,
  onOpen,
}: {
  entries: CollectionViewEntry[];
  onOpen: (entry: CollectionViewEntry, el: HTMLElement) => void;
}) {
  const t = useTranslations('collection');
  const td = useTranslations('decks');
  const format = useFormatter();
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full min-w-[44rem] text-sm">
        <thead className="bg-surface-muted text-left">
          <tr>
            {(['colName', 'colSet', 'colRarity', 'colYear', 'colArtist'] as const).map((c) => (
              <th key={c} scope="col" className="px-3 py-2 font-semibold">
                {t(c)}
              </th>
            ))}
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              {t('colQuantity')}
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              {t('colPrice')}
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              {t('colDecks')}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const price = unitPriceUsd(entry);
            const rarity = entry.card?.rarity;
            return (
              <tr key={entry.id} className="border-t border-line">
                <td className="px-3 py-1.5">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    className="cursor-pointer text-left font-medium underline decoration-fg-muted/60 decoration-dotted underline-offset-2 hover:decoration-solid"
                    onClick={(e) => onOpen(entry, e.currentTarget)}
                  >
                    {entry.name}
                  </button>
                  {entry.foil && (
                    <span className="ms-1 text-xs font-medium">
                      <span aria-hidden="true">✦</span> {td('foil')}
                    </span>
                  )}
                  {!entry.card && <span className="muted text-xs"> ({t('unknownCard')})</span>}
                </td>
                <td className="px-3 py-1.5">{printLabel(entry.card) ?? '—'}</td>
                <td className="px-3 py-1.5">
                  {rarity && (COLLECTION_RARITIES as readonly string[]).includes(rarity)
                    ? t(`rarities.${rarity as (typeof COLLECTION_RARITIES)[number]}`)
                    : '—'}
                </td>
                <td className="px-3 py-1.5 tabular-nums">{releaseYear(entry) ?? '—'}</td>
                <td className="px-3 py-1.5">{entry.card?.artist ?? '—'}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{entry.quantity}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">
                  {price === null
                    ? t('noPrice')
                    : format.number(price * entry.quantity, { style: 'currency', currency: 'USD' })}
                </td>
                <td className="px-3 py-1.5">
                  {entry.decks.length ? entry.decks.map((d) => d.deckName).join(', ') : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Filters({
  filters,
  update,
  reset,
  facets,
  results,
}: {
  filters: CollectionFilters;
  update: (patch: Partial<CollectionFilters>) => void;
  reset: () => void;
  facets: ReturnType<typeof collectionFacets>;
  /** "N de M cartas…": o efeito dos filtros aparece na própria janela. */
  results: string;
}) {
  const t = useTranslations('collection');
  const colorName = useColorName();
  const id = useId();
  const active = activeCount(filters);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={opener}
        type="button"
        className="btn-secondary"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Icon name="filter" />
        {t('filtersTitle')}
        {active > 0 && (
          <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold text-on-primary tabular-nums">
            <span aria-hidden="true">{active}</span>
            <span className="sr-only">({t('activeFilters', { count: active })})</span>
          </span>
        )}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('filtersTitle')}
        returnFocus={opener}
      >
        {/* Na janela, um grupo embaixo do outro: textos numa linha, botões que quebram linha. */}
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
            <div>
              <label className="label" htmlFor={`${id}-artist`}>
                {t('artist')}
              </label>
              <input
                id={`${id}-artist`}
                type="search"
                className="input"
                list={`${id}-artists`}
                value={filters.artist ?? ''}
                onChange={(e) => update({ artist: e.target.value })}
              />
              <datalist id={`${id}-artists`}>
                {facets.artists.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </div>
            <div className="contents">
              <div>
                <Select
                  label={t('set')}
                  id={`${id}-set`}
                  value={String(filters.set ?? '')}
                  onChange={(v) => update({ set: v || undefined })}
                  options={[
                    { value: '', label: t('any') },
                    ...facets.sets.map((s) => ({
                      value: String(s.code),
                      label: `${s.name} (${s.code.toUpperCase()})`,
                    })),
                  ]}
                />
              </div>
              <div>
                <Select
                  label={t('year')}
                  id={`${id}-year`}
                  value={String(filters.year ?? '')}
                  onChange={(v) => update({ year: v ? Number(v) : undefined })}
                  options={[
                    { value: '', label: t('any') },
                    ...facets.years.map((y) => ({ value: String(y), label: String(y) })),
                  ]}
                />
              </div>
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="label">{t('colors')}</legend>
            <div className="flex flex-wrap gap-1.5">
              {COLLECTION_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={Boolean(filters.colors?.includes(c))}
                  className={`${filters.colors?.includes(c) ? 'btn-primary' : 'btn-secondary'} px-2`}
                  onClick={() => update({ colors: toggle<CollectionColor>(filters.colors, c) })}
                >
                  <ManaSymbol symbol={c} />
                  <span className="text-xs">{colorName(c)}</span>
                </button>
              ))}
            </div>
            <Choices
              label={t('colorMode')}
              hideLabel
              value={filters.colorMode ?? 'any'}
              onChange={(mode) => update({ colorMode: mode })}
              options={[
                { value: 'any', label: t('colorModeAny') },
                { value: 'exact', label: t('colorModeExact') },
              ]}
            />
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="label">{t('cost')}</legend>
            <div className="flex flex-wrap gap-1.5">
              {COLLECTION_CMCS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={Boolean(filters.cmcs?.includes(n))}
                  className={`${filters.cmcs?.includes(n) ? 'btn-primary' : 'btn-secondary'} min-w-10 px-2 tabular-nums`}
                  onClick={() => update({ cmcs: toggle(filters.cmcs, n) })}
                >
                  {n === 7 ? t('cmcPlus') : n}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="label">{t('types')}</legend>
            <div className="flex flex-wrap gap-1.5">
              {COLLECTION_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={Boolean(filters.types?.includes(type))}
                  className={`${filters.types?.includes(type) ? 'btn-primary' : 'btn-secondary'} px-2 text-sm`}
                  onClick={() => update({ types: toggle<CollectionType>(filters.types, type) })}
                >
                  {t(`typesList.${type}`)}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Select
                label={t('rarity')}
                id={`${id}-rarity`}
                value={String(filters.rarity ?? '')}
                onChange={(v) => update({ rarity: v || undefined })}
                options={[
                  { value: '', label: t('any') },
                  ...COLLECTION_RARITIES.map((r) => ({
                    value: String(r),
                    label: t(`rarities.${r}`),
                  })),
                ]}
              />
            </div>
            <div>
              <Select
                label={t('foil')}
                id={`${id}-foil`}
                value={filters.foil ?? 'all'}
                onChange={(v) => update({ foil: v as CollectionFilters['foil'] })}
                options={[
                  { value: 'all', label: t('foilAll') },
                  { value: 'foil', label: t('foilOnly') },
                  { value: 'nonfoil', label: t('nonFoil') },
                ]}
              />
            </div>
            <div>
              <Select
                label={t('inDeck')}
                id={`${id}-deck`}
                value={filters.inDeck ?? 'all'}
                onChange={(v) => update({ inDeck: v as CollectionFilters['inDeck'] })}
                options={[
                  { value: 'all', label: t('inDeckAll') },
                  { value: 'yes', label: t('inDeckYes') },
                  { value: 'no', label: t('inDeckNo') },
                ]}
              />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-sm font-medium">{results}</p>
          <div className="flex flex-wrap gap-2">
            {active > 0 && (
              <button type="button" className="btn-secondary" onClick={reset}>
                <Icon name="close" />
                {t('clear')}
              </button>
            )}
            <button type="button" className="btn-primary" onClick={() => setOpen(false)}>
              <Icon name="done" />
              {t('showResults')}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

/** Edição escolhida para adicionar ou separar cópias: código, número, nome e imagem. */
interface ChosenPrint {
  scryfallId: string;
  setCode: string;
  setName: string;
  collectorNumber: string;
  imageUri: string | null;
}

function PrintSummary({ print }: { print: ChosenPrint }) {
  return (
    <span className="flex items-center gap-3">
      {print.imageUri && (
        <Image
          src={print.imageUri}
          alt=""
          width={44}
          height={61}
          unoptimized
          className="h-[61px] w-[44px] rounded-[4.5%/3.2%] object-cover"
        />
      )}
      <span className="text-sm">
        <span className="block font-medium">{print.setName}</span>
        <span className="muted block">
          {print.setCode.toUpperCase()} #{print.collectorNumber}
        </span>
      </span>
    </span>
  );
}

/**
 * Adicionar cartas: nome, **edição** (escolhida antes de adicionar, como na mesa: cada edição é
 * uma pilha), cópias e foil. Sem resposta do Scryfall para as edições, dá para adicionar sem
 * escolher (fica a impressão padrão) e trocar depois.
 */
function AddToCollection({ canScan }: { canScan: boolean }) {
  const t = useTranslations('collection');
  const ts = useTranslations('scan');
  const router = useRouter();
  const id = useId();
  const { run, error, pending } = useApiAction();
  const [name, setName] = useState('');
  /** `default`: o Scryfall não listou as edições e a pessoa seguiu com a impressão padrão. */
  const [print, setPrint] = useState<ChosenPrint | 'default' | null>(null);
  const [quantity, setQuantity] = useState<number | null>(1);
  const [foil, setFoil] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const trimmed = name.trim();
  const chosen = print && print !== 'default' ? print : null;
  /** Nome atual, para ignorar a resposta das edições se a pessoa já trocou de carta. */
  const currentName = useRef(trimmed);
  useEffect(() => {
    currentName.current = trimmed;
  }, [trimmed]);
  return (
    <div>
      {canScan && (
        <div>
          <CardScanButton
            onAdd={async (cards) => {
              // Uma por vez: cada carta é uma edição (pilha) da coleção.
              for (const c of cards) {
                await api('/api/v1/collection', {
                  method: 'POST',
                  body: { name: c.name, scryfallId: c.scryfallId, quantity: 1, foil: c.foil },
                });
              }
              setDone(ts('added', { count: cards.length }));
              router.refresh();
            }}
          />
        </div>
      )}
      <form
        className={`${canScan ? 'mt-4 ' : ''}space-y-4`}
        aria-label={t('addTitle')}
        onSubmit={(e) => {
          e.preventDefault();
          if (!trimmed || !print) return;
          setDone(null);
          void run(
            () =>
              api<{ name: string }>('/api/v1/collection', {
                method: 'POST',
                body: {
                  name: trimmed,
                  ...(chosen ? { scryfallId: chosen.scryfallId } : {}),
                  quantity: quantity ?? 1,
                  foil,
                },
              }),
            (r) => {
              setDone(
                t('addedPrint', {
                  name: r.name,
                  count: quantity ?? 1,
                  print: chosen
                    ? `${chosen.setCode.toUpperCase()} #${chosen.collectorNumber}`
                    : t('addPrintDefault'),
                }),
              );
              setName('');
              setPrint(null);
              setQuantity(1);
              setFoil(false);
            },
          );
        }}
      >
        <CardSearch
          id={`${id}-name`}
          label={t('addCard')}
          value={name}
          onChange={(value) => {
            setName(value);
            // Outra carta: a edição escolhida não vale mais.
            if (value.trim().toLowerCase() !== trimmed.toLowerCase()) setPrint(null);
          }}
          onPick={(picked) => {
            // Carta com uma edição só: já fica escolhida (não há o que escolher no seletor).
            fetchPrints(picked)
              .then((prints) => {
                const only = prints.length === 1 ? prints[0]! : null;
                if (!only || currentName.current.toLowerCase() !== picked.toLowerCase()) return;
                setPrint((current) =>
                  current
                    ? current
                    : {
                        scryfallId: only.scryfallId,
                        setCode: only.setCode,
                        setName: only.setName,
                        collectorNumber: only.collectorNumber,
                        imageUri: only.imageUri ?? null,
                      },
                );
              })
              .catch(() => {});
          }}
        />
        <div>
          <p className="label" id={`${id}-print-label`}>
            {t('addPrint')}
          </p>
          <div
            className="flex flex-wrap items-center gap-3"
            role="group"
            aria-labelledby={`${id}-print-label`}
          >
            {chosen ? (
              <PrintSummary print={chosen} />
            ) : (
              <span className="muted text-sm">
                {print === 'default'
                  ? t('addPrintDefault')
                  : trimmed
                    ? t('addPrintNone')
                    : t('addPrintFirst')}
              </span>
            )}
            {trimmed && (
              <PrintPicker
                key={trimmed.toLowerCase()}
                line={{
                  name: trimmed,
                  board: 'collection',
                  quantity: 1,
                  scryfallId: null,
                  foil,
                  card: null,
                }}
                selected={chosen?.scryfallId ?? null}
                openLabel={print ? t('addPrintChange') : t('addPrintChoose')}
                saveLabel={t('addPrintUse')}
                onSkip={{ label: t('addPrintSkip'), run: () => setPrint('default') }}
                onSelect={(p) =>
                  setPrint({
                    scryfallId: p.scryfallId,
                    setCode: p.setCode,
                    setName: p.setName,
                    collectorNumber: p.collectorNumber,
                    imageUri: p.imageUri ?? null,
                  })
                }
              />
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <NumberField
              id={`${id}-q`}
              label={t('addQuantity')}
              value={quantity}
              onChange={setQuantity}
              min={1}
              max={999}
            />
          </div>
          <Checkbox label={t('addFoil')} checked={foil} onChange={setFoil} className="font-medium">
            <span aria-hidden="true">✦</span>
          </Checkbox>
          <button type="submit" className="btn-primary" disabled={pending || !trimmed || !print}>
            <Icon name="add" />
            {t('add')}
          </button>
        </div>
        <p role="status" className="text-sm text-success">
          {done ?? ''}
        </p>
        <FormError message={error} />
      </form>
    </div>
  );
}

/**
 * Separar ou mudar cópias de uma pilha: quantas, para qual edição e com qual acabamento. As que
 * mudam formam outra pilha (ou somam numa que já existe); o resto fica onde está.
 */
/** O que muda numa carta da coleção que está em decks (a mensagem de cada caso). */
type InDecksChange = 'print' | 'quantity' | 'remove';

/**
 * Carta da coleção que está em decks: toda alteração passa por uma confirmação simples (janela),
 * dizendo quais decks e o que acontece com eles. Fora de decks, a ação vai direto.
 */
function useInDecksConfirm(entry: CollectionViewEntry) {
  const t = useTranslations('collection.inDecksConfirm');
  const [pending, setPending] = useState<{
    kind: InDecksChange;
    action: () => void;
    cancel?: () => void;
  } | null>(null);
  const inDecks = entry.decks.length > 0;
  const decks = entry.decks.map((d) => `${d.deckName} (${d.quantity})`).join(', ');
  const ask = (kind: InDecksChange, action: () => void, cancel?: () => void) => {
    if (inDecks) setPending({ kind, action, cancel });
    else action();
  };
  const dialog = (
    <ConfirmDialog
      open={pending !== null}
      title={t('title')}
      confirmLabel={t('confirm')}
      cancelLabel={t('cancel')}
      onConfirm={() => {
        const action = pending?.action;
        setPending(null);
        action?.();
      }}
      onCancel={() => {
        const cancel = pending?.cancel;
        setPending(null);
        cancel?.();
      }}
    >
      <p>{pending ? t(pending.kind, { name: entry.name, decks }) : ''}</p>
    </ConfirmDialog>
  );
  return { ask, dialog, inDecks };
}

function SplitCopies({
  entry,
  ask,
}: {
  entry: CollectionViewEntry;
  ask: ReturnType<typeof useInDecksConfirm>['ask'];
}) {
  const t = useTranslations('collection');
  const id = useId();
  const { run, error, pending } = useApiAction();
  const [copies, setCopies] = useState<number | null>(Math.min(1, entry.quantity));
  const [print, setPrint] = useState<ChosenPrint | null>(null);
  const [foil, setFoil] = useState(entry.foil);
  const [message, setMessage] = useState<string | null>(null);
  const amount = copies ?? 0;
  const validAmount = amount >= 1 && amount <= entry.quantity;
  const target = print?.scryfallId ?? entry.scryfallId;
  const changes = target !== entry.scryfallId || foil !== entry.foil;
  const current = printLabel(entry.card);

  return (
    <form
      className="space-y-3 rounded-xl border border-line p-3"
      aria-labelledby={`${id}-title`}
      onSubmit={(e) => {
        e.preventDefault();
        if (!validAmount || !changes) return;
        setMessage(null);
        // Em decks: a troca de edição/foil vale também nas cópias dos decks; confirma antes.
        ask(
          'print',
          () =>
            void run(
              () =>
                api(`/api/v1/collection/${entry.id}`, {
                  method: 'PATCH',
                  body: {
                    ...(print ? { scryfallId: print.scryfallId } : {}),
                    ...(foil !== entry.foil ? { foil } : {}),
                    copies: amount,
                  },
                }),
              () => setMessage(t('splitDone', { count: amount })),
            ),
        );
      }}
    >
      <div>
        <h3 id={`${id}-title`} className="text-sm font-semibold">
          {t('splitTitle')}
        </h3>
        <p className="muted text-xs">{t('splitHint')}</p>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <NumberField
            id={`${id}-n`}
            label={t('splitCopies', { total: entry.quantity })}
            value={copies}
            onChange={setCopies}
            min={1}
            max={entry.quantity}
          />
        </div>
        <Checkbox label={t('splitFoil')} checked={foil} onChange={setFoil} className="font-medium">
          <span aria-hidden="true">✦</span>
        </Checkbox>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm">
          {print ? (
            <PrintSummary print={print} />
          ) : (
            t('splitSamePrint', { print: current ?? t('splitDefaultPrint') })
          )}
        </span>
        <PrintPicker
          line={{
            name: entry.name,
            board: 'collection',
            quantity: entry.quantity,
            scryfallId: entry.scryfallId,
            foil,
            card: entry.card,
          }}
          selected={print?.scryfallId ?? entry.scryfallId}
          openLabel={t('splitChoosePrint')}
          saveLabel={t('addPrintUse')}
          onSelect={(p) =>
            setPrint(
              p.scryfallId === entry.scryfallId
                ? null
                : {
                    scryfallId: p.scryfallId,
                    setCode: p.setCode,
                    setName: p.setName,
                    collectorNumber: p.collectorNumber,
                    imageUri: p.imageUri ?? null,
                  },
            )
          }
        />
      </div>
      <button type="submit" className="btn-primary" disabled={pending || !validAmount || !changes}>
        <Icon name="save" />
        {validAmount ? t('splitSave', { count: amount }) : t('splitInvalid')}
      </button>
      {!changes && <p className="muted text-xs">{t('splitNothing')}</p>}
      <p role="status" className="text-sm text-success">
        {message ?? ''}
      </p>
      <FormError message={error} />
    </form>
  );
}

/** Espera depois do último toque na quantidade antes de gravar (junta os toques no −/+). */
const QUANTITY_SAVE_DELAY_MS = 700;

function EntryDialog({
  entry,
  money,
  onClose,
  navigation,
}: {
  entry: CollectionViewEntry;
  money: (usd: number) => string;
  onClose: () => void;
  /** Carrossel: a anterior e a próxima na ordem e nos filtros da página. */
  navigation?: CardNavigation;
}) {
  const t = useTranslations('collection');
  const id = useId();
  const [back, setBack] = useState(false);
  const { run, error, pending } = useApiAction();
  const [quantity, setQuantity] = useState<number | null>(entry.quantity);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // Carrossel: outra carta na mesma janela. Os campos recomeçam com os dados dela (ajuste de
  // estado na renderização, sem efeito).
  const [shownId, setShownId] = useState(entry.id);
  if (shownId !== entry.id) {
    setShownId(entry.id);
    setQuantity(entry.quantity);
    setBack(false);
    setConfirming(false);
    setMessage(null);
  }
  const price = unitPriceUsd(entry);
  const confirm = useInDecksConfirm(entry);
  const remove = () =>
    void run(() => api(`/api/v1/collection/${entry.id}`, { method: 'DELETE' }), onClose);

  const patch = (body: { quantity: number }) =>
    run(
      () => api(`/api/v1/collection/${entry.id}`, { method: 'PATCH', body }),
      () => setMessage(t('saved', { name: entry.name })),
    );
  const commitQuantity = (n: number | null) => {
    if (n === null || n < 1 || n > 999 || n === entry.quantity) return;
    void patch({ quantity: n });
  };
  /**
   * Fora de decks, a quantidade grava 0,7 s depois do último toque, como no editor do deck: vários
   * toques no −/+ (ou setas) viram uma gravação só e o campo não trava esperando o servidor.
   * Antes, cada toque gravava na hora e travava o campo; os toques durante a gravação se perdiam e
   * o campo ficava com um número diferente do salvo. Fechar a janela antes disso grava na hora.
   */
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queued = useRef<number | null>(null);
  const flush = useRef(() => {});
  useLayoutEffect(() => {
    flush.current = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      const next = queued.current;
      if (next === null) return;
      // Gravação anterior ainda em curso: tenta de novo daqui a pouco (senão o toque se perderia).
      if (pending) {
        timer.current = setTimeout(() => flush.current(), QUANTITY_SAVE_DELAY_MS);
        return;
      }
      queued.current = null;
      commitQuantity(next);
    };
  });
  const schedule = (n: number | null) => {
    if (n === null) return;
    queued.current = n;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => flush.current(), QUANTITY_SAVE_DELAY_MS);
  };
  useEffect(() => () => flush.current(), []);

  return (
    <CardDialog
      navigation={
        navigation && {
          ...navigation,
          // Grava a quantidade pendente desta carta antes de passar para outra.
          onPrev: () => {
            flush.current();
            navigation.onPrev();
          },
          onNext: () => {
            flush.current();
            navigation.onNext();
          },
        }
      }
      open
      name={entry.name}
      card={entry.card ? { ...entry.card, name: entry.name } : null}
      back={back}
      onBackChange={setBack}
      foil={entry.foil}
      onClose={onClose}
      price={
        <p className="text-sm">
          {price === null
            ? t('noPrice')
            : `${t('unitPrice', { price: money(price) })} · ${money(price * entry.quantity)}`}
        </p>
      }
    >
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold">{t('decksTitle')}</h3>
          {entry.decks.length ? (
            <ul className="mt-1 space-y-0.5 text-sm">
              {entry.decks.map((d) => (
                <li key={d.deckId}>
                  <Link
                    href={`/decks/${d.deckId}`}
                    className="text-link underline underline-offset-2"
                  >
                    {t('deckUse', { deck: d.deckName, quantity: d.quantity, proxies: d.proxies })}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted text-sm">{t('notInDecks')}</p>
          )}
        </div>
        {/* Mesma caixa de "Separar ou mudar cópias": título dentro, mesma borda e espaçamento. */}
        <fieldset className="space-y-3 rounded-xl border border-line p-3">
          <legend className="float-left mb-3 w-full text-sm font-semibold">{t('edit')}</legend>
          <div className="clear-both flex flex-wrap items-end gap-x-4 gap-y-3">
            <div>
              <NumberField
                id={`${id}-q`}
                label={t('quantity')}
                value={quantity}
                min={1}
                max={999}
                onChange={(v) => {
                  setQuantity(v);
                  // Em decks, a quantidade só vai com "Salvar quantidade" (e a confirmação):
                  // salvar a cada toque abriria uma confirmação por toque.
                  if (!confirm.inDecks) schedule(v);
                }}
              />
            </div>
            {confirm.inDecks &&
              quantity !== null &&
              quantity >= 1 &&
              quantity <= 999 &&
              quantity !== entry.quantity && (
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={pending}
                  onClick={() =>
                    confirm.ask(
                      'quantity',
                      () => commitQuantity(quantity),
                      () => setQuantity(entry.quantity),
                    )
                  }
                >
                  <Icon name="save" />
                  {t('saveQuantity')}
                </button>
              )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={`${confirming ? 'btn-danger border border-danger' : 'btn-danger'} ms-auto`}
              disabled={pending}
              onBlur={() => setConfirming(false)}
              onClick={() => {
                // Em decks: a confirmação vem na janela (com os decks), sem o segundo clique.
                if (confirm.inDecks) return confirm.ask('remove', remove);
                if (!confirming) return setConfirming(true);
                setConfirming(false);
                remove();
              }}
            >
              <Icon name="delete" />
              {confirming ? t('confirmRemove') : t('remove')}
            </button>
          </div>
        </fieldset>
        <SplitCopies key={entry.id} entry={entry} ask={confirm.ask} />
        {confirm.dialog}
        <p role="status" className="text-sm text-success">
          {message ?? ''}
        </p>
        <FormError message={error} />
      </div>
    </CardDialog>
  );
}
