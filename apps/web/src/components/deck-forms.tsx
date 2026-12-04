'use client';

import {
  DECK_VISIBILITIES,
  defaultCollectionPick,
  formatRules,
  GAME_FORMATS,
  type DeckBoard,
  type DeckVisibility,
  type GameFormat,
} from '@boramarcar/core';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { FormError, useApiAction } from './use-api-action';
import { Icon } from './icons';
import { Checkbox } from '@/components/ds/checkbox';
import { Choices } from '@/components/ds/choices';
import { Select } from '@/components/ds/select';
import { CardSearch } from './card-search';
import { ModalButton } from './modal-button';

interface MoxfieldBlocked {
  url: string;
}

/** O servidor sinaliza quando o Moxfield recusou a importação automática. */
function moxfieldBlockedFrom(error: unknown): MoxfieldBlocked | null {
  if (!(error instanceof ApiError) || error.code !== 'upstream_error') return null;
  const details = error.details as { source?: string; url?: string } | undefined;
  return details?.source === 'moxfield' && details.url ? { url: details.url } : null;
}

export function DeckImportForm() {
  const t = useTranslations('decks');
  const tc = useTranslations('common');
  const tf = useTranslations('formats');
  const router = useRouter();
  const [format, setFormat] = useState<GameFormat | 'auto'>('auto');
  const { run, error, pending } = useApiAction();
  const [mode, setMode] = useState<'url' | 'text'>('url');
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [notFound, setNotFound] = useState<string[]>([]);
  const [draft, setDraft] = useState(false);
  const [moxfieldBlocked, setMoxfieldBlocked] = useState<MoxfieldBlocked | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Ao cair no plano B do Moxfield, leva o foco ao campo de texto (usuários de teclado/leitor de tela).
  useEffect(() => {
    if (moxfieldBlocked && mode === 'text') textRef.current?.focus();
  }, [moxfieldBlocked, mode]);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setNotFound([]);
        const chosen = format === 'auto' ? undefined : format;
        const body =
          mode === 'url'
            ? { kind: 'url', url, name: name || undefined, format: chosen, draft }
            : { kind: 'text', name: name || undefined, text, format: chosen, draft };
        void run(
          async () => {
            try {
              return await api<{ deck: { id: string }; notFound: string[] }>('/api/v1/decks', {
                method: 'POST',
                body,
              });
            } catch (e) {
              const blocked = moxfieldBlockedFrom(e);
              if (!blocked) throw e;
              setMoxfieldBlocked(blocked);
              setMode('text');
              return null;
            }
          },
          (result) => {
            if (!result) return;
            if (result.notFound.length) setNotFound(result.notFound);
            router.push(`/decks/${result.deck.id}`);
          },
        );
      }}
    >
      {moxfieldBlocked && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
        >
          <p className="font-semibold">{t('moxfieldBlocked.title')}</p>
          <p>{t('moxfieldBlocked.intro')}</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              <a href={moxfieldBlocked.url} target="_blank" rel="noreferrer" className="underline">
                {t('moxfieldBlocked.step1')}
                <span className="sr-only"> {tc('newTab')}</span>
              </a>
            </li>
            <li>{t('moxfieldBlocked.step2')}</li>
            <li>{t('moxfieldBlocked.step3')}</li>
          </ol>
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label={t('importMode')}>
        {(['url', 'text'] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            className={mode === value ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setMode(value)}
          >
            <Icon name={value === 'url' ? 'fromUrl' : 'fromText'} />
            {value === 'url' ? t('fromUrl') : t('fromText')}
          </button>
        ))}
      </div>

      {mode === 'url' ? (
        <div>
          <label className="label" htmlFor="deck-url">
            {t('fromUrl')}
          </label>
          <input
            id="deck-url"
            type="url"
            className="input"
            required
            placeholder="https://archidekt.com/decks/123456"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </div>
      ) : (
        <div>
          <label className="label" htmlFor="deck-text">
            {t('list')}
          </label>
          <textarea
            ref={textRef}
            id="deck-text"
            className="input min-h-64 py-2 font-mono"
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              'Commander\n1 Omnath, Locus of Mana\n\nDeck\n1 Sol Ring\n1 Cultivate #proxy\n35 Forest'
            }
          />
          <p className="muted mt-1">{t('listHint')}</p>
        </div>
      )}

      <div>
        <label className="label" htmlFor="deck-name">
          {t('name')} <span className="muted">({tc('optional')})</span>
        </label>
        <input
          id="deck-name"
          className="input"
          aria-describedby="deck-name-hint"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <p id="deck-name-hint" className="muted mt-1">
          {t('nameHint')}
        </p>
      </div>

      <div>
        <Select
          label={t('format')}
          id="deck-import-format"
          description={t('formatHint')}
          value={String(format)}
          onChange={(v) => setFormat(v as GameFormat | 'auto')}
          options={[
            { value: 'auto', label: t('formatAuto') },
            ...GAME_FORMATS.map((f) => ({ value: String(f), label: tf(f) })),
          ]}
        />
      </div>

      <Checkbox
        label={t('draft.label')}
        description={t('draft.importHint')}
        checked={draft}
        onChange={setDraft}
      />

      <button className="btn-primary" disabled={pending}>
        <Icon name="upload" />
        {t('import')}
      </button>
      <FormError message={error} />
      {notFound.length > 0 && (
        <p className="muted">{t('notFound', { names: notFound.join(', ') })}</p>
      )}
    </form>
  );
}

/**
 * Deck do zero (11.1): nome, tipo de jogo e, se quiser, o comandante; as cartas entram pelo editor
 * na página do deck. Começa como rascunho (11.2): as cartas ficam fora da coleção até publicar.
 */
export function DeckCreateForm() {
  const t = useTranslations('decks');
  const tc = useTranslations('common');
  const tf = useTranslations('formats');
  const router = useRouter();
  const { run, error, pending } = useApiAction();
  const [name, setName] = useState('');
  const [format, setFormat] = useState<GameFormat>('commander');
  const [commander, setCommander] = useState('');
  const [draft, setDraft] = useState(true);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void run(
          () =>
            api<{ deck: { id: string } }>('/api/v1/decks', {
              method: 'POST',
              body: {
                kind: 'empty',
                name,
                format,
                commander:
                  formatRules(format).usesCommander && commander.trim() ? commander : undefined,
                draft,
              },
            }),
          (result) => router.push(`/decks/${result.deck.id}`),
        );
      }}
    >
      <div>
        <label className="label" htmlFor="new-deck-name">
          {t('name')}
        </label>
        <input
          id="new-deck-name"
          className="input"
          required
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <Select
        label={t('format')}
        id="new-deck-format"
        value={String(format)}
        onChange={(v) => setFormat(v as GameFormat)}
        options={GAME_FORMATS.map((f) => ({ value: String(f), label: tf(f) }))}
      />
      {/* Só nos formatos com comandante (Commander, Brawl, Oathbreaker…); os outros não têm. */}
      {formatRules(format).usesCommander && (
        <div>
          <CardSearch
            id="new-deck-commander"
            label={`${t('create.commander')} (${tc('optional')})`}
            value={commander}
            onChange={setCommander}
            required={false}
          />
          <p className="muted mt-1 text-sm">{t('create.commanderHint')}</p>
        </div>
      )}
      <Checkbox
        label={t('draft.label')}
        description={t('draft.createHint')}
        checked={draft}
        onChange={setDraft}
      />
      <button className="btn-primary" disabled={pending}>
        <Icon name="add" />
        {t('create.submit')}
      </button>
      <FormError message={error} />
    </form>
  );
}

/** Carta do rascunho com cópias livres na coleção: a escolha na janela de publicar. */
export interface PublishCandidate {
  key: string;
  name: string;
  board: DeckBoard;
  fromScryfallId: string | null;
  /** A carta do deck é foil (para começar escolhida a mesma cópia da coleção). */
  fromFoil: boolean;
  /** Edição da linha no deck ("CMM #400"), ou `null` se não informada. */
  fromLabel: string | null;
  options: {
    scryfallId: string | null;
    foil: boolean;
    free: number;
    /** Edição da cópia da coleção ("LTC #12"). */
    label: string | null;
  }[];
}

/**
 * Aviso do rascunho na página do deck (dono) e o botão de publicar (11.2). Com cartas que você já
 * tem livres na coleção, publicar abre uma janela para escolher, carta a carta, usar a da coleção
 * (a carta do deck passa para essa edição) ou adicionar uma nova.
 */
export function PublishDeck({
  deckId,
  candidates = [],
}: {
  deckId: string;
  candidates?: PublishCandidate[];
}) {
  const t = useTranslations('decks.draft');
  const td = useTranslations('decks');
  const router = useRouter();
  const { run, error, pending } = useApiAction();
  /** Quem vê o deck depois de publicado (o rascunho é sempre privado). */
  const [visibility, setVisibility] = useState<DeckVisibility>('group');
  /** Por linha: índice da edição da coleção escolhida, ou `null` = adicionar como nova. */
  // Começa escolhida a mesma edição do deck, se ela estiver livre na coleção.
  const [picks, setPicks] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(
      candidates.map((c) => [
        c.key,
        defaultCollectionPick(c.options, { scryfallId: c.fromScryfallId, foil: c.fromFoil }),
      ]),
    ),
  );
  const publish = () =>
    void run(
      () =>
        api(`/api/v1/decks/${deckId}/publish`, {
          method: 'POST',
          body: {
            visibility,
            choices: candidates.map((c) => {
              const pick = picks[c.key];
              const option = pick == null ? null : c.options[pick];
              return {
                name: c.name,
                board: c.board,
                fromScryfallId: c.fromScryfallId,
                use: option ? { scryfallId: option.scryfallId, foil: option.foil } : null,
              };
            }),
          },
        }),
      // A página recarrega sem o aviso; a confirmação vem pelo endereço (anunciada lá).
      () => router.replace(`/decks/${deckId}?publicado=1`),
    );
  const editionOf = (label: string | null) => label ?? t('unknownEdition');

  return (
    <div className="space-y-2 rounded-xl border border-line-strong bg-surface p-4">
      <p className="flex items-center gap-2 font-semibold">
        <Icon name="draft" />
        {t('title')}
      </p>
      <p className="text-sm">{t('body')}</p>
      <ModalButton label={t('publish')} title={t('publishTitle')} icon="publish" variant="primary">
        <div className="space-y-4">
          <Choices
            label={t('publishVisibility')}
            variant="cards"
            name="publish-visibility"
            value={visibility}
            onChange={setVisibility}
            options={DECK_VISIBILITIES.map((v) => ({
              value: v,
              label: td(`visibility.${v}`),
              description: td(`visibilityHint.${v}`),
            }))}
            icons={Object.fromEntries(DECK_VISIBILITIES.map((v) => [v, <Icon key={v} name={v} />]))}
          />
          <p className="text-sm">
            {candidates.length ? t('publishIntro') : t('publishNoCandidates')}
          </p>
          {candidates.map((c) => {
            const pick = picks[c.key] ?? null;
            const set = (value: number | null) => setPicks((p) => ({ ...p, [c.key]: value }));
            return (
              <div key={c.key} className="space-y-2 rounded-xl border border-line p-3">
                <Choices
                  label={c.name}
                  description={t('deckEdition', { edition: editionOf(c.fromLabel) })}
                  variant="cards"
                  orientation="vertical"
                  value={pick === null ? 'new' : 'use'}
                  onChange={(v) => set(v === 'use' ? 0 : null)}
                  options={[
                    { value: 'use', label: t('useCollection') },
                    { value: 'new', label: t('addNew') },
                  ]}
                />
                {pick !== null && (
                  <Select
                    label={t('collectionEdition')}
                    id={`pub-${c.key}-edition`}
                    value={String(pick)}
                    onChange={(v) => set(Number(v))}
                    options={c.options.map((o, i) => ({
                      value: String(i),
                      label: t('option', {
                        edition: editionOf(o.label),
                        foil: String(o.foil),
                        free: o.free,
                      }),
                    }))}
                  />
                )}
              </div>
            );
          })}
          <button type="button" className="btn-primary" disabled={pending} onClick={publish}>
            <Icon name="publish" />
            {t('confirm')}
          </button>
          <FormError message={error} />
        </div>
      </ModalButton>
    </div>
  );
}
