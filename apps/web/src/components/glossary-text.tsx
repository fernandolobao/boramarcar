'use client';

import { glossarySegments, type LearnLocale } from '@boramarcar/core/learn';
import { useLocale } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { ManaText } from './mana';

/**
 * Texto de uma carta com as palavras-chave e os termos do glossário explicados: passar o mouse,
 * focar pelo teclado ou tocar mostra a definição (ex.: "Voar: só pode ser bloqueada por criaturas
 * com voar ou alcance"). Só a primeira vez de cada termo é marcada, para o texto não virar um mar
 * de sublinhados. Os símbolos de mana continuam como símbolos.
 */
export function GlossaryText({ text }: { text: string }) {
  const locale: LearnLocale = useLocale() === 'en' ? 'en' : 'pt-BR';
  return (
    <>
      {glossarySegments(text, locale).map((segment, i) =>
        'id' in segment ? (
          <GlossaryTerm
            key={i}
            text={segment.text}
            term={segment.term}
            definition={segment.definition}
          />
        ) : (
          <ManaText key={i} text={segment.text} />
        ),
      )}
    </>
  );
}

/** Largura do balão (a mesma do `w-64`) e a margem mínima até a borda da tela. */
const TIP_WIDTH = 256;
const EDGE = 8;

/**
 * Onde o balão aparece: acima do termo (ou abaixo, sem espaço em cima), sempre dentro da tela.
 * Posição fixa na tela: assim a janela da carta (que rola) não corta o balão.
 */
function tipPosition(anchor: DOMRect) {
  const width = Math.min(TIP_WIDTH, window.innerWidth - EDGE * 2);
  const left = Math.min(Math.max(anchor.left, EDGE), window.innerWidth - width - EDGE);
  const below = anchor.top < 140;
  return { left, width, below, top: below ? anchor.bottom + 6 : anchor.top - 6 };
}

function GlossaryTerm({
  text,
  term,
  definition,
}: {
  text: string;
  term: string;
  definition: string;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  /** Aberto por toque/clique (fica até tocar de novo, sair do termo ou Esc). */
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const [pos, setPos] = useState<ReturnType<typeof tipPosition> | null>(null);
  const place = () => {
    if (button.current) setPos(tipPosition(button.current.getBoundingClientRect()));
  };
  const visible = pinned || hover;
  // Rolar a janela da carta ou a página move o termo: o balão fecha em vez de ficar solto.
  useEffect(() => {
    if (!visible) return;
    const close = () => {
      setPinned(false);
      setHover(false);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [visible]);
  return (
    <span>
      <button
        ref={button}
        type="button"
        aria-describedby={id}
        className="cursor-help rounded-sm underline decoration-fg-muted decoration-dotted decoration-1 underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
        onPointerEnter={(e) => {
          if (e.pointerType !== 'mouse') return;
          place();
          setHover(true);
        }}
        onPointerLeave={() => setHover(false)}
        onFocus={() => {
          place();
          setHover(true);
        }}
        // No celular não há "passar o mouse": tocar abre e fecha a definição.
        onClick={() => {
          place();
          setPinned((o) => !o);
        }}
        onBlur={() => {
          setPinned(false);
          setHover(false);
        }}
        onKeyDown={(e) => {
          // Esc fecha só a definição (não a janela da carta).
          if (e.key === 'Escape' && visible) {
            e.preventDefault();
            e.stopPropagation();
            setPinned(false);
            setHover(false);
          }
        }}
      >
        {text}
      </button>
      <span
        role="tooltip"
        id={id}
        className={`fixed z-50 rounded-lg bg-fg px-3 py-2 text-left text-sm leading-snug font-normal whitespace-normal text-canvas shadow-lg ${
          visible && pos ? 'block' : 'hidden'
        }`}
        style={
          pos
            ? {
                left: pos.left,
                width: pos.width,
                top: pos.top,
                transform: pos.below ? undefined : 'translateY(-100%)',
              }
            : undefined
        }
      >
        <strong className="font-semibold">{term}:</strong> {definition}
      </span>
    </span>
  );
}
