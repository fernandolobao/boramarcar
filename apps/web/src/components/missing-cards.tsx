'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Fragment } from 'react';
import { CardName } from './card-dialog';

export interface MissingCard {
  name: string;
  missing: number;
  decks: { id: string; name: string; missing: number }[];
  haves: { userId: string; name: string; free: number }[];
}

/** Os decks onde a carta falta, com link (só no resumo da lista de decks). */
function DeckLinks({ decks }: { decks: MissingCard['decks'] }) {
  return decks.map((d, i) => (
    <Fragment key={d.id}>
      {i > 0 && ', '}
      <Link href={`/decks/${d.id}`} className="underline underline-offset-2">
        {d.name}
      </Link>
    </Fragment>
  ));
}

/**
 * O que falta nos decks (17.5). Em cima, o resumo ("Faltam 47 cartas; 3 delas alguém do grupo tem
 * livre") e, à vista, só as cartas que alguém dos grupos tem (com quem tem): é a parte que dá para
 * resolver. As outras ficam recolhidas numa lista compacta (sem repetir "ninguém tem" em cada
 * uma): servem de lista de compras, mas não ocupam a tela. Todo nome abre a carta.
 */
export function MissingCards({
  cards,
  showDecks,
  sharing,
}: {
  cards: readonly MissingCard[];
  /** No resumo da lista de decks: em quais decks a carta falta (com link). */
  showDecks: boolean;
  sharing: boolean;
}) {
  const t = useTranslations('wants');
  const had = cards.filter((c) => c.haves.length > 0);
  const others = cards.filter((c) => c.haves.length === 0);
  return (
    <div className="space-y-3">
      <p className="muted text-sm">{t('missingIntro')}</p>
      <p className="font-medium">
        {t('missingSummary', { total: cards.length, have: had.length })}
      </p>
      {had.length > 0 && (
        <ul className="divide-y divide-line">
          {had.map((c) => (
            <li key={c.name} className="space-y-0.5 py-2">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">
                  <CardName name={c.name} />
                </span>
                <span className="muted text-sm">{t('missingCount', { count: c.missing })}</span>
              </p>
              {showDecks && (
                <p className="muted text-sm">
                  {t.rich('missingIn', { decks: () => <DeckLinks decks={c.decks} /> })}
                </p>
              )}
              <p className="text-sm">
                {t('haves', {
                  list: c.haves
                    .map((h) => t('haveItem', { name: h.name, count: h.free }))
                    .join(', '),
                })}
              </p>
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        // Recolhido: com o deck todo faltando, a lista seria enorme.
        <details className="rounded-xl border border-line px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium">
            {t(had.length ? 'missingOthers' : 'missingAll', { count: others.length })}
          </summary>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
            {others.map((c) => (
              <li key={c.name}>
                <CardName name={c.name} />
                {c.missing > 1 && <span className="muted"> ×{c.missing}</span>}
                {showDecks && (
                  <span className="muted">
                    {' '}
                    (<DeckLinks decks={c.decks} />)
                  </span>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      {!sharing && <p className="muted text-sm">{t('missingShareHint')}</p>}
    </div>
  );
}
