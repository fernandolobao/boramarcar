'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { isOwnEvent } from '@/lib/own-close';

/**
 * Confirmação simples numa janela (modal): título, a explicação e "Confirmar"/"Cancelar". Esc ou
 * "Cancelar" desistem; o foco começa em "Cancelar" (a opção que não muda nada). Funciona dentro
 * de outra janela (ex.: a da carta na coleção).
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const textId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      cancel.current?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={textId}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl bg-surface p-5 text-fg shadow-2xl backdrop:bg-noite/70"
      onClose={(e) => {
        if (isOwnEvent(e) && open) onCancel();
      }}
    >
      {open && (
        <div className="space-y-4">
          <h2 id={titleId} className="font-display text-xl font-semibold">
            {title}
          </h2>
          <div id={textId} className="space-y-2 text-sm">
            {children}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button ref={cancel} type="button" className="btn-secondary" onClick={onCancel}>
              {cancelLabel}
            </button>
            <button type="button" className="btn-primary" onClick={onConfirm}>
              {confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
