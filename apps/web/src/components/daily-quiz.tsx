'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Choices } from './ds/choices';
import { Icon } from './icons';
import { ManaText } from './mana';
import { FormError } from './use-api-action';

export interface DailyResult {
  choice: number;
  correct: boolean;
  options: { text: string; correct: boolean; why: string }[];
}

/**
 * Pergunta do desafio do dia (17.6): as respostas num radiogroup e "Responder". A conferência é
 * no servidor (o navegador não sabe a certa antes); vale a primeira resposta. Depois, o resultado
 * é anunciado com o porquê da resposta escolhida e da certa.
 */
export function DailyQuiz({
  question,
  options,
  locale,
  initial,
}: {
  question: string;
  options: string[];
  locale: 'pt-BR' | 'en';
  initial: DailyResult | null;
}) {
  const t = useTranslations('daily');
  const router = useRouter();
  const [choice, setChoice] = useState<string>(initial ? String(initial.choice) : '');
  const [result, setResult] = useState<DailyResult | null>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const answer = async () => {
    if (choice === '' || result) return;
    setBusy(true);
    setError('');
    try {
      const r = await api<DailyResult>('/api/v1/me/daily', {
        method: 'POST',
        body: { choice: Number(choice), locale },
      });
      setResult(r);
      setChoice(String(r.choice));
      router.refresh();
    } catch {
      setError(t('error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void answer();
        }}
      >
        <Choices
          label={question}
          variant="cards"
          orientation="vertical"
          name="daily-challenge"
          value={choice}
          onChange={setChoice}
          // Depois de responder, as opções ficam travadas (vale a primeira resposta do dia).
          options={options.map((text, i) => ({
            value: String(i),
            label: text,
            disabled: Boolean(result) || busy,
          }))}
        />
        {!result && (
          <button className="btn-primary" disabled={choice === '' || busy}>
            <Icon name="done" />
            {t('answer')}
          </button>
        )}
      </form>
      <FormError message={error} />
      <div role="status" className="space-y-3">
        {result && (
          <>
            <p
              className={`flex items-center gap-2 font-semibold ${result.correct ? 'text-success' : 'text-danger'}`}
            >
              <Icon name={result.correct ? 'ok' : 'warning'} />
              {result.correct ? t('right') : t('wrong')}
            </p>
            <ul className="space-y-2">
              {result.options.map((o, i) =>
                i === result.choice || o.correct ? (
                  <li
                    key={i}
                    className="rounded-xl border border-line-strong bg-surface p-3 text-sm"
                  >
                    <p className="font-medium">
                      {o.correct ? t('correctAnswer') : t('yourAnswer')}: {o.text}
                    </p>
                    <p className="mt-1">
                      <ManaText text={o.why} />
                    </p>
                  </li>
                ) : null,
              )}
            </ul>
            <p className="muted text-sm">{t('comeBack')}</p>
          </>
        )}
      </div>
    </div>
  );
}
