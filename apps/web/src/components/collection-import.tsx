'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { Icon } from './icons';
import { ManaOrb } from './mana-orb';
import { FormError, useApiAction } from './use-api-action';

interface ImportResult {
  copies: number;
  lines: number;
  notFound: string[];
}

/** Quanto tempo o orbe fica no botão depois do resultado (como em "Atualizar análise"). */
const RESULT_ORB_MS = 1500;

/** Tamanho máximo do arquivo lido no navegador (a planilha vai como texto). */
const MAX_FILE_BYTES = 2 * 1024 * 1024;

/**
 * Importar uma lista para a coleção (de uma vez): colar o texto ou escolher um arquivo (CSV ou
 * texto). As colunas da planilha são reconhecidas pelo nome; a lista em texto segue o formato da
 * importação de deck. O orbe fica no botão enquanto importa (retorno no próprio controle).
 */
export function CollectionImport() {
  const t = useTranslations('collection');
  const router = useRouter();
  const id = useId();
  const { run, error, pending } = useApiAction();
  const [text, setText] = useState('');
  const [fileError, setFileError] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [lingering, setLingering] = useState(false);
  const linger = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(linger.current), []);
  const orb = pending ? 'working' : lingering ? (error ? 'error' : 'done') : null;

  return (
    <form
      className="space-y-4"
      aria-label={t('importTitle')}
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setResult(null);
        clearTimeout(linger.current);
        void run(
          () => api<ImportResult>('/api/v1/collection/import', { method: 'POST', body: { text } }),
          (r) => {
            setResult(r);
            if (r.copies > 0) setText('');
            router.refresh();
          },
        ).finally(() => {
          setLingering(true);
          linger.current = setTimeout(() => setLingering(false), RESULT_ORB_MS);
        });
      }}
    >
      <p className="text-sm">{t('importIntro')}</p>
      <div>
        <label className="label" htmlFor={`${id}-file`}>
          {t('importFile')}
        </label>
        <input
          id={`${id}-file`}
          type="file"
          accept=".csv,.txt,.tsv,text/csv,text/plain"
          aria-describedby={`${id}-file-hint`}
          className="block w-full text-sm file:me-3 file:cursor-pointer file:rounded-xl file:border file:border-line-strong file:bg-surface file:px-3 file:py-2 file:text-sm file:font-medium file:text-fg hover:file:bg-surface-muted"
          onChange={async (e) => {
            setFileError('');
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > MAX_FILE_BYTES) {
              setFileError(t('importTooBig'));
              return;
            }
            setText(await file.text());
          }}
        />
        <p id={`${id}-file-hint`} className="muted mt-1 text-sm">
          {t('importFileHint')}
        </p>
        <FormError message={fileError} />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-text`}>
          {t('importText')}
        </label>
        <textarea
          id={`${id}-text`}
          className="input min-h-48 py-2 font-mono text-sm"
          value={text}
          placeholder={'2 Sol Ring (CMM) 400\n1 Cultivate *F*\n4 Lightning Bolt'}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
        />
      </div>
      <button type="submit" className="btn-primary" disabled={pending || !text.trim()}>
        {orb ? (
          <ManaOrb state={orb} size={26} className="-m-[5px]" />
        ) : (
          <Icon name="upload" className="size-4 shrink-0" />
        )}
        {pending ? t('importing') : t('importSubmit')}
      </button>
      <div role="status" className="space-y-1 text-sm">
        {result && (
          <>
            <p className="font-medium text-success">
              {t('imported', { copies: result.copies, lines: result.lines })}
            </p>
            {result.notFound.length > 0 && (
              <p>
                {t('importNotFound', {
                  count: result.notFound.length,
                  names: result.notFound.join(', '),
                })}
              </p>
            )}
          </>
        )}
      </div>
      <FormError message={error} />
    </form>
  );
}
