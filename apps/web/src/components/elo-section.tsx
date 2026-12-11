import { ELO_K, ELO_MIN_EVENT_PLAYERS, ELO_PROVISIONAL_GAMES, ELO_START } from '@boramarcar/core';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PERSON_LINK_CLASS } from './player-link';

interface Rated {
  rating: number;
  games: number;
  last: number;
  provisional: boolean;
}

export interface EloView {
  counted: number;
  total: number;
  people: (Rated & { userId: string; name: string })[];
  decks: (Rated & { deckId: string; name: string; ownerId: string; ownerName: string })[];
}

/** "+16" / "−5" / "0": o sinal em texto (não só na cor). */
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/**
 * Rating (ELO) no Ranking, só para análise: a ordem da tabela de cima continua pelos pontos. A
 * explicação fica à vista (o que é) e em "Como funciona" (as regras); a lista de decks, recolhida.
 */
export async function EloSection({ view, viewerId }: { view: EloView; viewerId: string }) {
  const t = await getTranslations('elo');
  const th = 'py-2 pr-2 font-semibold';
  return (
    <section className="card space-y-4" aria-labelledby="elo-title">
      <div className="space-y-1">
        <h2 id="elo-title" className="section-title mb-0">
          {t('title')}
        </h2>
        <p className="text-sm">{t('intro')}</p>
        <p className="muted text-sm">{t('analysisOnly')}</p>
      </div>

      <details className="rounded-xl border border-line px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium">{t('howTitle')}</summary>
        <ul className="mt-2 list-disc space-y-1.5 ps-5 text-sm">
          <li>{t('howStart', { start: ELO_START })}</li>
          <li>{t('howWin')}</li>
          <li>{t('howPod', { k: ELO_K })}</li>
          <li>{t('howEvents', { min: ELO_MIN_EVENT_PLAYERS })}</li>
          <li>{t('howSeason', { games: ELO_PROVISIONAL_GAMES })}</li>
          <li>{t('howDecks')}</li>
          <li>{t('howExample')}</li>
        </ul>
      </details>

      {view.people.length === 0 ? (
        <p className="text-sm">{t('empty', { min: ELO_MIN_EVENT_PLAYERS })}</p>
      ) : (
        <>
          <p className="muted text-sm">
            {t('counted', { counted: view.counted, total: view.total })}
          </p>
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full text-sm">
              <caption className="sr-only">{t('peopleCaption')}</caption>
              <thead>
                <tr className="text-left">
                  <th scope="col" className={th}>
                    {t('player')}
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    {t('rating')}
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    {t('games')}
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    {t('last')}
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {view.people.map((p) => (
                  <tr
                    key={p.userId}
                    className={`border-t border-line ${p.userId === viewerId ? 'font-semibold' : ''}`}
                  >
                    <th scope="row" className="py-2 pr-2 text-left font-[inherit]">
                      <Link
                        href={p.userId === viewerId ? '/perfil' : `/jogadores/${p.userId}`}
                        className={PERSON_LINK_CLASS}
                      >
                        {p.name}
                      </Link>
                    </th>
                    {/* "provisório" embaixo do número: a coluna fica alinhada. */}
                    <td className="py-2 pr-2 text-right align-top">
                      {p.rating}
                      {p.provisional && (
                        <span className="muted block text-xs font-normal">{t('provisional')}</span>
                      )}
                    </td>
                    <td className="py-2 pr-2 text-right">{p.games}</td>
                    <td className="py-2 text-right">{signed(p.last)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {view.decks.length > 0 && (
        <details className="rounded-xl border border-line px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium">
            {t('decksTitle', { count: view.decks.length })}
          </summary>
          <div className="-mx-1 mt-2 overflow-x-auto px-1">
            <table className="w-full text-sm">
              <caption className="sr-only">{t('decksCaption')}</caption>
              <thead>
                <tr className="text-left">
                  <th scope="col" className={th}>
                    {t('deck')}
                  </th>
                  <th scope="col" className={th}>
                    {t('owner')}
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    {t('rating')}
                  </th>
                  <th scope="col" className={`${th} text-right`}>
                    {t('games')}
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {view.decks.map((d) => (
                  <tr key={d.deckId} className="border-t border-line">
                    <th scope="row" className="py-2 pr-2 text-left font-normal">
                      <Link href={`/decks/${d.deckId}`} className="underline underline-offset-2">
                        {d.name}
                      </Link>
                    </th>
                    <td className="py-2 pr-2">{d.ownerName}</td>
                    <td className="py-2 pr-2 text-right">
                      {d.rating}
                      {d.provisional && (
                        <span className="muted block text-xs">{t('provisional')}</span>
                      )}
                    </td>
                    <td className="py-2 text-right">{d.games}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}
