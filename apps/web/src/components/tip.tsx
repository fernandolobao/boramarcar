'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { HelpPopover } from './ds/help-popover';
import { Icon } from './icons';
import { FormError, useApiAction } from './use-api-action';

export type TipId = 'deck-analysis' | 'table' | 'collection' | 'ranking';

/**
 * Título de uma tela densa com a dica (onboarding 7.4): um botão ⓘ ao lado do título abre e fecha
 * a dica. Na primeira vez ela vem aberta (sem roubar o foco); "Entendi" fecha e grava que a pessoa
 * já viu (no servidor, vale no app), e o foco volta para o ⓘ — a dica continua a um toque.
 */
export function TitleWithTip({
  id,
  dismissed,
  children,
}: {
  id: TipId;
  /** A pessoa já dispensou a dica: começa fechada. */
  dismissed: boolean;
  children: ReactNode;
}) {
  const t = useTranslations('tips');
  const panelId = useId();
  const labelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  // Fechada até a pessoa tocar no ⓘ. Aberta sozinha, a dica flutuante cobria botões da tela
  // (ex.: "Sortear mão inicial" no deck) na primeira visita; agora o ⓘ avisa que há dica nova.
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(dismissed);
  const { run, error, pending } = useApiAction();

  const close = () => {
    setOpen(false);
    toggleRef.current?.focus();
  };

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">{children}</div>
        <button
          ref={toggleRef}
          type="button"
          className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface text-link hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-expanded:bg-surface-muted"
          aria-label={saved ? t('toggle') : t('toggleNew')}
          title={saved ? t('toggle') : t('toggleNew')}
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen((o) => !o)}
        >
          <Icon name="info" className="size-5" />
          {/* Dica ainda não vista: ponto dourado pulsando no canto do ⓘ (o nome diz "nova"). */}
          {!saved && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-surface bg-accent motion-safe:animate-pulse"
            />
          )}
        </button>
      </div>
      {/* Flutua sob o ⓘ, por cima da tela (não empurra o conteúdo). Não modal (não prende o
          foco); Esc, "Entendi" ou o ⓘ fecham. */}
      <HelpPopover
        triggerRef={toggleRef}
        isOpen={open}
        // Fechou sozinho (Esc, rolagem da página): o foco só volta ao ⓘ se estava na dica; senão
        // fica onde a pessoa está.
        onOpenChange={(o) =>
          o
            ? setOpen(true)
            : panelRef.current?.contains(document.activeElement)
              ? close()
              : setOpen(false)
        }
        nonModal
      >
        <section
          ref={panelRef}
          id={panelId}
          aria-labelledby={labelId}
          className="flex items-start gap-3"
        >
          <Icon name="learn" className="mt-0.5 size-5 shrink-0 text-link" aria-hidden="true" />
          {/* Texto com a largura toda; "Entendi" no fim, num rodapé (lê-se antes de dispensar). */}
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="min-w-0">
              <h2 id={labelId} className="text-sm font-semibold">
                {t('label')}
              </h2>
              <p className="mt-1 text-sm leading-relaxed">{t(id)}</p>
              <FormError message={error} />
            </div>
            <div className="flex justify-end border-t border-line pt-3">
              <button
                type="button"
                className="btn-secondary min-h-8 px-3 text-sm"
                aria-label={t('dismissLabel')}
                disabled={pending}
                onClick={() =>
                  saved
                    ? close()
                    : void run(
                        () =>
                          api('/api/v1/me/onboarding', {
                            method: 'POST',
                            body: { flag: `tip-${id}` },
                          }),
                        () => {
                          setSaved(true);
                          close();
                        },
                      )
                }
              >
                {t('dismiss')}
              </button>
            </div>
          </div>
        </section>
      </HelpPopover>
    </div>
  );
}
