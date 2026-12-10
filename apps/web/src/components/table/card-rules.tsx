'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { api } from '@/lib/api';
import { CardSearch } from '../card-search';
import { Icon } from '../icons';
import { ManaText } from '../mana';
import { FormError } from '../use-api-action';

interface Ability {
  kind: 'triggered' | 'activated' | 'static';
  condition?: string;
  cost?: string;
  effect: string;
}

interface CardRulesView {
  card: {
    name: string;
    printedName: string | null;
    typeLine: string;
    imageUri: string | null;
    text: string;
    textLang: 'pt' | 'en';
  } | null;
  abilities?: Ability[];
  keywords?: { id: string; term: string; text: string }[];
  rulings?: { source: string; date: string; text: string }[] | null;
}

/**
 * Regras de uma carta no modo mesa (17.10): procurar pelo nome (ou tocar num comandante da mesa) e
 * ver o texto (em português quando houver), cada habilidade com a condição (ou o custo) separada
 * do efeito, as palavras-chave explicadas e as decisões oficiais (em inglês), recolhidas.
 */
export function CardRules({ commanders }: { commanders: readonly string[] }) {
  const t = useTranslations('cardRules');
  const locale = useLocale() === 'en' ? 'en' : 'pt-BR';
  const id = useId();
  const [name, setName] = useState('');
  const [view, setView] = useState<CardRulesView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const look = async (card: string) => {
    if (!card.trim()) return;
    setBusy(true);
    setError('');
    try {
      setView(
        await api<CardRulesView>(
          `/api/v1/cards/rules?${new URLSearchParams({ name: card.trim(), locale })}`,
        ),
      );
    } catch {
      setError(t('error'));
    } finally {
      setBusy(false);
    }
  };

  const c = view?.card;
  return (
    <div className="space-y-4">
      <form
        className="space-y-3"
        aria-label={t('search')}
        onSubmit={(e) => {
          e.preventDefault();
          void look(name);
        }}
      >
        <CardSearch
          id={`${id}-name`}
          label={t('cardLabel')}
          value={name}
          onChange={setName}
          onPick={(picked) => {
            setName(picked);
            void look(picked);
          }}
          required={false}
        />
        <button type="submit" className="btn-primary" disabled={busy || !name.trim()}>
          <Icon name="lessons" />
          {busy ? t('loading') : t('see')}
        </button>
      </form>
      {commanders.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-sm font-medium">{t('commanders')}</p>
          <div className="flex flex-wrap gap-2">
            {commanders.map((cmd) => (
              <button
                key={cmd}
                type="button"
                className="btn-secondary text-sm"
                onClick={() => {
                  setName(cmd);
                  void look(cmd);
                }}
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>
      )}
      <FormError message={error} />

      <div role="status" className="space-y-4">
        {view && !c && <p>{t('notFound')}</p>}
        {c && (
          <>
            <div className="flex gap-3">
              {c.imageUri && (
                // eslint-disable-next-line @next/next/no-img-element -- imagem do Scryfall
                <img
                  src={c.imageUri}
                  alt=""
                  className="h-auto w-24 shrink-0 rounded-[4.75%/3.5%] shadow"
                />
              )}
              <div className="min-w-0 space-y-1">
                <h3 className="font-display text-xl font-semibold">
                  {c.printedName ?? c.name}
                  {c.printedName && <span className="muted block text-sm">{c.name}</span>}
                </h3>
                <p className="muted text-sm">{c.typeLine}</p>
                {locale === 'pt-BR' && c.textLang === 'en' && (
                  <p className="text-sm">{t('englishText')}</p>
                )}
              </div>
            </div>

            {(view.abilities?.length ?? 0) > 0 && (
              <section className="space-y-2" aria-labelledby={`${id}-how`}>
                <h4 id={`${id}-how`} className="font-semibold">
                  {t('howToRead')}
                </h4>
                <ol className="space-y-2">
                  {view.abilities!.map((a, i) => (
                    <li key={i} className="rounded-xl border border-line p-3 text-sm">
                      <p className="muted mb-1 text-xs font-medium">{t(`kind.${a.kind}`)}</p>
                      {a.kind === 'triggered' && (
                        <p>
                          <span className="font-semibold">{t('when')}: </span>
                          <ManaText text={a.condition!} />
                        </p>
                      )}
                      {a.kind === 'activated' && (
                        <p>
                          <span className="font-semibold">{t('cost')}: </span>
                          <ManaText text={a.cost!} />
                        </p>
                      )}
                      <p>
                        {a.kind !== 'static' && (
                          <span className="font-semibold">{t('effect')}: </span>
                        )}
                        <ManaText text={a.effect} />
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {(view.keywords?.length ?? 0) > 0 && (
              <section className="space-y-2" aria-labelledby={`${id}-kw`}>
                <h4 id={`${id}-kw`} className="font-semibold">
                  {t('keywords')}
                </h4>
                <dl className="space-y-1.5 text-sm">
                  {view.keywords!.map((k) => (
                    <div key={k.id}>
                      <dt className="inline font-semibold">{k.term}: </dt>
                      <dd className="inline">{k.text}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <details className="rounded-xl border border-line px-3 py-2">
              <summary className="cursor-pointer text-sm font-medium">
                {t('rulings', { count: view.rulings?.length ?? 0 })}
              </summary>
              <div className="mt-2 space-y-2 text-sm">
                {view.rulings === null ? (
                  <p>{t('rulingsUnavailable')}</p>
                ) : view.rulings?.length ? (
                  <>
                    <p className="muted">{t('rulingsEnglish')}</p>
                    <ul className="space-y-2">
                      {view.rulings.map((r, i) => (
                        <li key={i}>
                          <p className="muted text-xs">
                            {r.date} · {r.source === 'wotc' ? 'Wizards of the Coast' : 'Scryfall'}
                          </p>
                          <p lang="en">
                            <ManaText text={r.text} />
                          </p>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p>{t('rulingsNone')}</p>
                )}
              </div>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
