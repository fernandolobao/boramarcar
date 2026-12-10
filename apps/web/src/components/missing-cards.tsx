'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CardName } from './card-dialog';

export interface MissingCard {
  name: string;
  missing: number;
  decks: { id: string; name: string; missing: number }[];
  haves: { userId: string; name: string; free: number }[];
}

/**
 * O que falta nos decks (17.5): cada carta (o nome abre a carta), quantas faltam, em quais decks
 * (no resumo) e quem dos grupos tem cópia livre (entre quem participa do Procuro / Tenho).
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
  return (
    <div className="space-y-2">
      <p className="muted text-sm">{t('missingIntro')}</p>
      <ul className="divide-y divide-line">
        {cards.map((c) => (
          <li key={c.name} className="space-y-0.5 py-2">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-medium">
                <CardName name={c.name} />
              </span>
              <span className="muted text-sm">{t('missingCount', { count: c.missing })}</span>
            </p>
            {showDecks && (
              <p className="muted text-sm">
                {t.rich('missingIn', {
                  decks: () =>
                    c.decks.map((d, i) => (
                      <span key={d.id}>
                        {i > 0 && ', '}
                        <Link href={`/decks/${d.id}`} className="underline underline-offset-2">
                          {d.name}
                        </Link>
                      </span>
                    )),
                })}
              </p>
            )}
            <p className="text-sm">
              {c.haves.length
                ? t('haves', {
                    list: c.haves
                      .map((h) => t('haveItem', { name: h.name, count: h.free }))
                      .join(', '),
                  })
                : t('nobody')}
            </p>
          </li>
        ))}
      </ul>
      {!sharing && <p className="muted text-sm">{t('missingShareHint')}</p>}
    </div>
  );
}
