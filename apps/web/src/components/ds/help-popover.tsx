'use client';

import type { ReactNode, RefObject } from 'react';
import { Popover } from 'react-aria-components';

/**
 * Bloco flutuante de ajuda (dicas, definições), preso ao botão que o abre: fica por cima do
 * conteúdo em vez de empurrar a página. Dentro de um `DialogTrigger`, posiciona-se sozinho; fora
 * dele, recebe `triggerRef` e o estado (`isOpen`/`onOpenChange`). `nonModal`: não prende o foco
 * nem fecha com clique fora (dica que aparece sozinha na primeira visita).
 */
export function HelpPopover({
  children,
  triggerRef,
  isOpen,
  onOpenChange,
  nonModal,
}: {
  children: ReactNode;
  triggerRef?: RefObject<HTMLElement | null>;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  nonModal?: boolean;
}) {
  return (
    <Popover
      triggerRef={triggerRef}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isNonModal={nonModal}
      placement="bottom end"
      offset={8}
      className="w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-line-strong bg-surface p-4 text-sm text-fg shadow-xl outline-none motion-safe:transition-opacity"
    >
      {children}
    </Popover>
  );
}
