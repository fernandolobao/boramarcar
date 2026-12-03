'use client';

import { useTranslations } from 'next-intl';
import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { ConfirmDialog } from './ds/confirm-dialog';

/** Resolve `true` para seguir com a mudança, `false` se a pessoa desistiu. */
type Ask = () => Promise<boolean>;

const Context = createContext<Ask>(() => Promise.resolve(true));

/**
 * Deck importado (Moxfield/Archidekt) com link de origem: a primeira mudança na lista feita aqui
 * pede confirmação, porque desvincula o deck da origem (ele não sincroniza mais; o servidor tira
 * o link). Depois de confirmar, as mudanças seguintes não perguntam de novo.
 */
export function DeckSourceLink({
  source,
  linked,
  children,
}: {
  /** Nome da origem, para o aviso ("Moxfield", "Archidekt"). */
  source: string;
  linked: boolean;
  children: ReactNode;
}) {
  const t = useTranslations('decks.unlink');
  const [pending, setPending] = useState<((ok: boolean) => void) | null>(null);
  const confirmed = useRef(false);
  const ask: Ask = () =>
    !linked || confirmed.current
      ? Promise.resolve(true)
      : new Promise((resolve) => setPending(() => resolve));
  return (
    <Context.Provider value={ask}>
      {children}
      <ConfirmDialog
        open={pending !== null}
        title={t('title', { source })}
        confirmLabel={t('confirm')}
        cancelLabel={t('cancel')}
        onConfirm={() => {
          confirmed.current = true;
          pending?.(true);
          setPending(null);
        }}
        onCancel={() => {
          pending?.(false);
          setPending(null);
        }}
      >
        <p>{t('text', { source })}</p>
        <p>{t('hint')}</p>
      </ConfirmDialog>
    </Context.Provider>
  );
}

/** Pede a confirmação de desvincular antes de mudar a lista (sem vínculo, só executa). */
export const useConfirmUnlink = () => useContext(Context);
