'use client';

import { glossarySegments, type LearnLocale } from '@boramarcar/core/learn';
import { useLocale } from 'next-intl';
import { useId, useState } from 'react';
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
  const [open, setOpen] = useState(false);
  return (
    <span className="group relative">
      <button
        type="button"
        aria-describedby={id}
        className="cursor-help rounded-sm underline decoration-fg-muted decoration-dotted decoration-1 underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
        // No celular não há "passar o mouse": tocar abre e fecha a definição.
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          // Esc fecha só a definição (não a janela da carta).
          if (e.key === 'Escape' && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
      >
        {text}
      </button>
      <span
        role="tooltip"
        id={id}
        className={`absolute bottom-full left-0 z-20 mb-1 w-64 max-w-[80vw] rounded-lg bg-fg px-3 py-2 text-left text-sm leading-snug font-normal whitespace-normal text-canvas shadow-lg ${
          open ? 'block' : 'hidden group-hover:block group-focus-within:block'
        }`}
      >
        <strong className="font-semibold">{term}:</strong> {definition}
      </span>
    </span>
  );
}
