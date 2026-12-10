'use client';

import { ligaMagicCardUrl } from '@boramarcar/core';
import Image from 'next/image';
import { HoloLayers } from './holo-effects';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useLayoutEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { api } from '@/lib/api';
import { Icon } from './icons';
import { GlossaryText } from './glossary-text';
import { ManaCost } from './mana';
import { printLabel } from './print-picker';
import { useLightDismiss } from './use-light-dismiss';
import { flipCard } from './card-flip';
import { openerImage, zoom } from './card-zoom';
import { isOwnEvent } from '@/lib/own-close';
import { ManaOrb } from './mana-orb';

/** O que o diálogo precisa saber de uma carta (os campos vêm do cache do Scryfall). */
export interface DialogCard {
  name: string;
  typeLine: string;
  manaCost?: string | null;
  imageUri?: string | null;
  backImageUri?: string | null;
  backName?: string | null;
  setCode?: string | null;
  setName?: string | null;
  collectorNumber?: string | null;
  priceUsd?: string | null;
  /** Carta no Oracle (a mesma em qualquer edição): busca o texto impresso em português. */
  oracleId?: string | null;
  /** Texto de regras (Oracle), em inglês, como o Scryfall manda. */
  oracleText?: string | null;
  power?: string | null;
  toughness?: string | null;
  /** Faces de cartas de duas ou mais faces (aventura, dividida, transformar, MDFC). */
  faces?:
    | {
        name: string;
        typeLine: string;
        oracleText: string | null;
        power?: string | null;
        toughness?: string | null;
      }[]
    | null;
}

/** Texto de uma face: regras (com os símbolos de mana) e poder/resistência. */
function FaceText({
  text,
  power,
  toughness,
}: {
  text?: string | null;
  power?: string | null;
  toughness?: string | null;
}) {
  return (
    <>
      {text && (
        <div className="space-y-1 text-sm whitespace-pre-line">
          {/* Palavras-chave e termos com a definição ao passar o mouse, focar ou tocar. */}
          <GlossaryText text={text} />
        </div>
      )}
      {power != null && toughness != null && (
        <p className="text-sm font-semibold tabular-nums">
          {power}/{toughness}
        </p>
      )}
    </>
  );
}

/** A carta tem algo para ler (texto ou poder/resistência, nela ou nas faces)? */
const hasCardText = (card: DialogCard) =>
  [card, ...(card.faces ?? [])].some((c) => Boolean(c.oracleText) || c.power != null);

/**
 * O texto da carta para ler ao lado da imagem. Transformar/MDFC: a face que está à mostra
 * (acompanha "Frente"/"Verso"). Aventura e dividida (uma imagem só): todas as faces, com o nome.
 */
function CardText({ card, back }: { card: DialogCard; back: boolean }) {
  const faces = card.faces ?? [];
  if (faces.length > 1 && card.backImageUri) {
    const face = faces[back ? 1 : 0]!;
    return <FaceText text={face.oracleText} power={face.power} toughness={face.toughness} />;
  }
  if (faces.length > 1)
    return (
      <div className="space-y-3">
        {faces.map((face) => (
          <div key={face.name} className="space-y-1">
            <p className="text-sm font-semibold">
              {face.name} <span className="muted font-normal">· {face.typeLine}</span>
            </p>
            <FaceText text={face.oracleText} power={face.power} toughness={face.toughness} />
          </div>
        ))}
      </div>
    );
  return <FaceText text={card.oracleText} power={card.power} toughness={card.toughness} />;
}

interface PrintedTranslation {
  name: string;
  typeLine: string | null;
  text: string | null;
  faces: { name: string; typeLine: string | null; text: string | null }[] | null;
}

/** Textos em português já buscados nesta página (por `oracleId`; `null` = não há impressão). */
const translations = new Map<string, Promise<PrintedTranslation | null>>();

/**
 * A carta impressa em português, para quem usa o site em português (as cartas da Wizards em
 * português pararam em 2024: as mais novas ficam em inglês). Uma busca por carta por página, só no
 * banco do ArcanaKin.
 */
function usePrintedTranslation(oracleId: string | null | undefined) {
  const portuguese = useLocale() === 'pt-BR';
  const [state, setState] = useState<{ id: string; value: PrintedTranslation | null } | null>(null);
  useEffect(() => {
    if (!portuguese || !oracleId) return;
    let alive = true;
    let pending = translations.get(oracleId);
    if (!pending) {
      pending = api<{ translation: PrintedTranslation | null }>(
        `/api/v1/cards/translation?${new URLSearchParams({ oracleId })}`,
      )
        .then((r) => r.translation)
        .catch(() => null);
      translations.set(oracleId, pending);
    }
    void pending.then((value) => {
      if (alive) setState({ id: oracleId, value });
    });
    return () => {
      alive = false;
    };
  }, [portuguese, oracleId]);
  return portuguese && oracleId && state?.id === oracleId ? state.value : null;
}

/** A carta com nome, tipo e texto impressos em português (poder/resistência continuam). */
function inPortuguese(card: DialogCard, tr: PrintedTranslation): DialogCard {
  return {
    ...card,
    name: tr.name,
    typeLine: tr.typeLine ?? card.typeLine,
    oracleText: tr.text ?? card.oracleText,
    faces:
      tr.faces && card.faces && tr.faces.length === card.faces.length
        ? card.faces.map((f, i) => ({
            ...f,
            name: tr.faces![i]!.name || f.name,
            typeLine: tr.faces![i]!.typeLine ?? f.typeLine,
            oracleText: tr.faces![i]!.text ?? f.oracleText,
          }))
        : card.faces,
  };
}

export interface CardNavigation {
  /** Posição na ordem atual (1 em diante) e o total. */
  index: number;
  total: number;
  /** Nome da carta anterior/próxima (para o nome dos botões); `null` = não há. */
  prev: string | null;
  next: string | null;
  onPrev: () => void;
  onNext: () => void;
}

/** O foco está num campo de texto (setas do teclado são do campo, não do carrossel)? */
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
    target.closest('[role="spinbutton"],[role="slider"],[role="listbox"]') !== null);

/** Quanto a carta anda e gira ao trocar (como o giro do mouse sobre a carta). */
const SLIDE = (dir: number) => `translateX(${dir * 55}%) rotateY(${-dir * 28}deg)`;

/**
 * Diálogo da carta (o mesmo do deck): imagem grande, frente e verso, tipo, custo, edição, preço
 * e link para a LigaMagic. Esc fecha e o foco volta para quem abriu.
 */
export function CardDialog({
  open,
  name,
  card,
  status = 'ready',
  back = false,
  onBackChange,
  onClose,
  badges,
  price,
  children,
  foil = false,
  navigation,
}: {
  open: boolean;
  name: string;
  card: DialogCard | null;
  status?: 'loading' | 'ready' | 'missing' | 'error';
  /** Mostrando o verso (cartas de duas faces). */
  back?: boolean;
  onBackChange?: (back: boolean) => void;
  onClose: () => void;
  /** Selos extras (proxy, foil…). */
  badges?: ReactNode;
  /** Preço já formatado (ex.: com reais); sem valor, mostra o preço em dólar da carta. */
  price?: ReactNode;
  /** Conteúdo extra no fim (ex.: o editor da linha do deck, para o dono). */
  children?: ReactNode;
  /** Carta foil: brilho na imagem (decorativo). */
  foil?: boolean;
  /**
   * Passar para a carta anterior/próxima sem fechar (carrossel do deck): botões, setas do teclado
   * e deslizar a imagem para o lado. Sem valor, a janela mostra uma carta só.
   */
  navigation?: CardNavigation;
}) {
  const t = useTranslations('decks');
  const tc = useTranslations('common');
  const format = useFormatter();
  const ref = useRef<HTMLDialogElement>(null);
  /** Imagem da carta no diálogo e a de quem abriu (para o zoom de ida e volta). */
  const imageRef = useRef<HTMLDivElement>(null);
  const originRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  /** A área da carta que desliza no carrossel (imagem ou "sem imagem"). */
  const slideRef = useRef<HTMLDivElement>(null);
  /** Direção da troca em andamento (para a entrada da próxima carta) e a animação de saída. */
  const slideDir = useRef(0);
  const slideOut = useRef<Animation | null>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const go = (dir: 1 | -1) => {
    if (!navigation) return;
    const target = dir > 0 ? navigation.next : navigation.prev;
    if (target === null) return;
    const change = dir > 0 ? navigation.onNext : navigation.onPrev;
    const el = slideRef.current;
    const still =
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      !el?.animate;
    if (still || !el) return change();
    slideDir.current = dir;
    slideOut.current?.cancel();
    const out = el.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: SLIDE(-dir), opacity: 0 },
      ],
      { duration: 150, easing: 'ease-in', fill: 'forwards' },
    );
    slideOut.current = out;
    void out.finished.then(change, () => undefined);
  };
  // Setas do teclado trocam de carta (menos quando o foco está num campo, como a quantidade).
  const goRef = useRef(go);
  useLayoutEffect(() => {
    goRef.current = go;
  });
  useEffect(() => {
    const d = ref.current;
    if (!d || !navigation) return;
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      if (e.key === 'ArrowRight') goRef.current(1);
      else if (e.key === 'ArrowLeft') goRef.current(-1);
      else return;
      e.preventDefault();
    };
    // Celular: deslizar para o lado em qualquer lugar da janela troca de carta (menos sobre um
    // campo, como a quantidade); a rolagem vertical continua normal.
    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      swipeStart.current =
        touch && e.touches.length === 1 && !typing(e.target)
          ? { x: touch.clientX, y: touch.clientY }
          : null;
    };
    const onTouchEnd = (e: TouchEvent) => {
      const start = swipeStart.current;
      swipeStart.current = null;
      const touch = e.changedTouches[0];
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) goRef.current(dx < 0 ? 1 : -1);
    };
    d.addEventListener('keydown', onKey);
    d.addEventListener('touchstart', onTouchStart, { passive: true });
    d.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      d.removeEventListener('keydown', onKey);
      d.removeEventListener('touchstart', onTouchStart);
      d.removeEventListener('touchend', onTouchEnd);
    };
  }, [navigation]);
  // A carta nova entra do outro lado (depois de a página trocar a carta).
  useLayoutEffect(() => {
    const dir = slideDir.current;
    if (!dir) return;
    slideDir.current = 0;
    slideOut.current?.cancel();
    slideOut.current = null;
    slideRef.current?.animate(
      [
        { transform: SLIDE(dir), opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 200, easing: 'ease-out' },
    );
  }, [name]);

  /** Fecha com o zoom de volta para a carta de origem (botão, Esc e clique no fundo). */
  const dismiss = () => {
    const d = ref.current;
    if (!d?.open) return;
    zoom(
      imageRef.current,
      () => d.close(),
      () => originRef.current,
    );
  };
  useLightDismiss(ref, dismiss);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      const from = openerImage();
      originRef.current = from;
      zoom(
        from,
        () => d.showModal(),
        () => imageRef.current,
      );
    }
    if (!open && d.open) d.close();
  }, [open]);

  const image = back && card?.backImageUri ? card.backImageUri : card?.imageUri;
  const alt = back && card?.backName ? card.backName : (card?.name ?? name);
  // Em português (quem usa o site em português), com "Ver em inglês" para o texto do Oracle.
  const translation = usePrintedTranslation(card?.oracleId);
  const [english, setEnglish] = useState(false);
  const shown = card && translation && !english ? inPortuguese(card, translation) : card;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Com o carrossel, em telas estreitas a janela fica mais baixa e a barra fixa das setas ocupa
      // o espaço embaixo dela (sem cobrir nada); em telas largas as setas ficam dos lados.
      className={`mx-auto w-[min(96vw,52rem)] overflow-y-auto rounded-2xl bg-surface p-3 text-fg shadow-2xl backdrop:bg-noite/70 sm:p-5 ${
        navigation
          ? 'mt-3 mb-[5rem] max-h-[calc(100dvh-6rem)] touch-pan-y lg:my-auto lg:max-h-[94dvh]'
          : 'my-auto max-h-[94dvh]'
      }`}
      onClose={(e) => {
        if (isOwnEvent(e)) onClose();
      }}
      onCancel={(e) => {
        // Esc numa janela aberta por cima (ex.: confirmação): o React repassa o `cancel` para cá;
        // só esta janela trata o próprio.
        if (!isOwnEvent(e)) return;
        e.preventDefault();
        dismiss();
      }}
    >
      {open && (
        // Celular: uma coluna, carta no topo (com altura limitada para as informações aparecerem
        // logo abaixo). A partir de sm: carta à esquerda, informações e edição à direita.
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6">
          <div className="mx-auto w-full max-w-[min(15rem,38dvh)] space-y-2 sm:max-w-none">
            {/* A área da carta que desliza na troca (o gesto vale para a janela inteira). */}
            <div ref={slideRef} className="[perspective:900px]">
              {status === 'ready' &&
                (image ? (
                  <div
                    ref={imageRef}
                    className="holo relative aspect-[488/680] w-full overflow-hidden rounded-[4.5%/3.2%] shadow-md"
                  >
                    <Image
                      src={image}
                      alt={alt}
                      fill
                      unoptimized
                      sizes="(min-width: 640px) 20rem, 15rem"
                      className="object-cover"
                    />
                    {foil && <span aria-hidden="true" className="foil-sheen" />}
                    <HoloLayers foil={foil} />
                  </div>
                ) : (
                  <p className="muted grid aspect-[488/680] w-full place-items-center rounded-[4.5%/3.2%] bg-surface-muted p-2 text-center text-sm">
                    {t('noImage')}
                  </p>
                ))}
            </div>
            {card?.backImageUri && (
              <div role="group" aria-label={t('faces')} className="flex flex-wrap gap-2">
                {(['front', 'back'] as const).map((face) => {
                  const pressed = face === 'back' ? back : !back;
                  return (
                    <button
                      key={face}
                      type="button"
                      className={`${pressed ? 'btn-primary' : 'btn-secondary'} flex-1 px-2 text-sm`}
                      aria-pressed={pressed}
                      onClick={() => {
                        const toBack = face === 'back';
                        if (toBack === back) return;
                        flipCard(imageRef.current, () => onBackChange?.(toBack), {
                          toBack,
                          preload: toBack ? card.backImageUri : card.imageUri,
                        });
                      }}
                    >
                      {t(face === 'front' ? 'faceFront' : 'faceBack')}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="min-w-0 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <h2 id={titleId} className="text-lg leading-tight font-semibold">
                {shown?.name ?? name}
                {shown && card && shown.name !== card.name && (
                  // O nome em inglês (o das listas e da busca), embaixo.
                  <span className="muted block text-sm font-normal" lang="en">
                    {card.name}
                  </span>
                )}
              </h2>
              {navigation && (
                // Telas largas: a posição fica no topo (as setas estão dos lados da janela).
                <p
                  className="muted ms-auto hidden self-center text-sm tabular-nums lg:block"
                  aria-live="polite"
                >
                  {t('carouselPosition', { index: navigation.index, total: navigation.total })}
                </p>
              )}
              <button
                type="button"
                className="btn-secondary shrink-0 px-2 sm:px-3"
                onClick={dismiss}
              >
                <Icon name="close" />
                <span className="sr-only sm:not-sr-only">{t('close')}</span>
              </button>
            </div>
            {status === 'loading' && (
              <p role="status" className="muted flex items-center gap-3">
                <ManaOrb size={40} />
                {t('cardLoading')}
              </p>
            )}
            {(status === 'missing' || status === 'error') && (
              <p role="alert" className="muted">
                {status === 'missing' ? t('cardMissing') : t('cardError')}
              </p>
            )}
            {shown && (
              <p className="muted flex flex-wrap items-center gap-2 text-sm">
                {shown.typeLine}
                <ManaCost cost={shown.manaCost} />
              </p>
            )}
            {/* Texto da carta para ler sem depender da imagem (letra pequena, carta em outro
                idioma, leitor de tela). */}
            {shown && hasCardText(shown) && (
              <section
                aria-label={t('cardText')}
                lang={translation && !english ? 'pt-BR' : 'en'}
                className="rounded-xl border border-line bg-surface-muted/50 p-3"
              >
                <CardText card={shown} back={back} />
              </section>
            )}
            {translation && (
              // O texto impresso pode estar desatualizado: o Oracle (inglês) é o que vale no jogo.
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <button
                  type="button"
                  className="text-sm text-link underline underline-offset-2"
                  aria-pressed={english}
                  onClick={() => setEnglish((e) => !e)}
                >
                  {english ? t('showPortuguese') : t('showEnglish')}
                </button>
                {!english && <p className="muted text-xs">{t('printedTextNote')}</p>}
              </div>
            )}
            {card?.setName && (
              <p className="text-sm">
                {t('printOf', { set: card.setName, print: printLabel(card) ?? '' })}
              </p>
            )}
            {badges}
            {price ??
              (card?.priceUsd && (
                <p className="text-sm">
                  {t('cardPrice', {
                    usd: format.number(Number(card.priceUsd), {
                      style: 'currency',
                      currency: 'USD',
                    }),
                  })}
                </p>
              ))}
            <a
              href={ligaMagicCardUrl(card?.name ?? name)}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary w-full text-sm"
            >
              <Icon name="externalLink" />
              {t('ligaMagic')}
              <span className="sr-only"> {tc('newTab')}</span>
            </a>
            {children}
          </div>
        </div>
      )}
      {open && navigation && <CarouselControls navigation={navigation} onGo={go} />}
    </dialog>
  );
}

/** Cartas do deck aberto, pelo nome em minúsculas (nome inteiro e 1ª face). */
const DeckPrints = createContext<Map<string, DialogCard> | null>(null);

/**
 * Na página de um deck: os nomes de carta (análise, funções, combos…) abrem a carta na edição
 * usada no deck, em vez da impressão padrão do Scryfall. Com várias versões da mesma carta,
 * vale a primeira da lista.
 */
export function DeckPrintsProvider({
  cards,
  children,
}: {
  cards: { name: string; card: Omit<DialogCard, 'name'> | null }[];
  children: ReactNode;
}) {
  const map = useMemo(() => {
    const m = new Map<string, DialogCard>();
    for (const { name, card } of cards) {
      if (!card) continue;
      const full = { ...card, name };
      for (const key of [name, name.split(' // ')[0]!]) {
        if (!m.has(key.toLowerCase())) m.set(key.toLowerCase(), full);
      }
    }
    return m;
  }, [cards]);
  return <DeckPrints.Provider value={map}>{children}</DeckPrints.Provider>;
}

/**
 * Nome de carta que abre a carta (busca pelo nome na primeira vez; dentro de um deck, usa a
 * edição do deck). Use onde só o nome aparece
 * escrito (análise, validação, comparação, estatísticas…).
 */
export function CardName({ name, className = '' }: { name: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [back, setBack] = useState(false);
  const [state, setState] = useState<{
    status: 'loading' | 'ready' | 'missing' | 'error';
    card: DialogCard | null;
  } | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const deckCard = useContext(DeckPrints)?.get(name.toLowerCase()) ?? null;

  const show = () => {
    setOpen(true);
    setBack(false);
    if (state?.status === 'ready' || state?.status === 'missing') return;
    if (deckCard) {
      setState({ status: 'ready', card: deckCard });
      return;
    }
    setState({ status: 'loading', card: null });
    api<{ card: DialogCard | null }>(`/api/v1/cards/named?${new URLSearchParams({ name })}`)
      .then(({ card }) => setState({ status: card ? 'ready' : 'missing', card }))
      .catch(() => setState({ status: 'error', card: null }));
  };

  return (
    <>
      <button
        ref={opener}
        type="button"
        aria-haspopup="dialog"
        onClick={show}
        className={`cursor-pointer rounded-sm text-left underline decoration-fg-muted/60 decoration-dotted decoration-1 underline-offset-2 hover:decoration-current hover:decoration-solid ${className}`}
      >
        {name}
      </button>
      {/* O diálogo vai para o <body> (portal) e só existe depois do primeiro clique: o nome
          costuma estar dentro de um <p>, onde um <dialog> quebraria o HTML (e a hidratação). */}
      {state &&
        createPortal(
          <CardDialog
            open={open}
            name={name}
            card={state.card}
            status={state.status}
            back={back}
            onBackChange={setBack}
            onClose={() => {
              setOpen(false);
              opener.current?.focus();
            }}
          />,
          document.body,
        )}
    </>
  );
}

/** Vários nomes de carta (ex.: dupla de comandantes "A & B"), cada um abrindo a sua carta. */
export function CardNames({
  names,
  separator = ', ',
}: {
  names: readonly string[];
  separator?: string;
}) {
  return (
    <>
      {names.map((name, i) => (
        <Fragment key={`${name}-${i}`}>
          {i > 0 && separator}
          <CardName name={name} />
        </Fragment>
      ))}
    </>
  );
}

/**
 * Controles do carrossel fora da caixa da carta, sobre o fundo escurecido, para não mudarem de
 * lugar conforme a altura de cada carta: setas dos lados da janela em telas largas; em telas
 * estreitas (sem espaço ao lado), uma barra fixa embaixo com as setas e a posição.
 */
function CarouselControls({
  navigation,
  onGo,
}: {
  navigation: CardNavigation;
  onGo: (dir: 1 | -1) => void;
}) {
  const t = useTranslations('decks');
  // Botões próprios (sem o "degrau" do hover dos botões do site): parados no lugar, para navegar
  // rápido sem a seta fugir do cursor.
  const arrow = (dir: 1 | -1) => {
    const target = dir > 0 ? navigation.next : navigation.prev;
    const label =
      target === null
        ? t(dir > 0 ? 'carouselNextNone' : 'carouselPrevNone')
        : t(dir > 0 ? 'carouselNext' : 'carouselPrev', { name: target });
    return (
      <button
        type="button"
        className="inline-flex size-12 cursor-pointer items-center justify-center rounded-full border border-line-strong bg-surface text-fg shadow-lg hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-40"
        disabled={target === null}
        aria-label={label}
        title={t('carouselHint')}
        onClick={() => onGo(dir)}
      >
        <Icon name={dir > 0 ? 'next' : 'previous'} />
      </button>
    );
  };
  return (
    <>
      {/* Telas largas: setas dos lados, no meio da altura da tela. */}
      {/* A posição fica no invólucro: o botão não tem transformação que o tire do lugar. */}
      <div className="fixed top-1/2 left-4 z-10 hidden -translate-y-1/2 lg:block xl:left-8">
        {arrow(-1)}
      </div>
      <div className="fixed top-1/2 right-4 z-10 hidden -translate-y-1/2 lg:block xl:right-8">
        {arrow(1)}
      </div>
      {/* Telas estreitas: barra fixa embaixo, com as setas e a posição. */}
      <div className="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 flex justify-center lg:hidden">
        <div className="flex items-center gap-3 rounded-full bg-surface/95 px-2 py-1.5 text-fg shadow-xl">
          {arrow(-1)}
          <p className="min-w-16 px-1 text-center text-sm tabular-nums" aria-live="polite">
            {t('carouselPosition', { index: navigation.index, total: navigation.total })}
          </p>
          {arrow(1)}
        </div>
      </div>
    </>
  );
}
