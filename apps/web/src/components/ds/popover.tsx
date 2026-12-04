'use client';

import { useContext, type ComponentProps } from 'react';
import { Popover as AriaPopover, OverlayTriggerStateContext } from 'react-aria-components';

/**
 * O `<dialog>` aberto com `showModal()` (ModalButton e outros) fica na camada superior do
 * navegador e deixa o resto da página inerte: uma lista que abrisse no `body`, como o React Aria
 * faz por padrão, ficaria atrás dele, sem dar para escolher. Com um diálogo modal aberto, a lista
 * abre dentro dele (o de cima, se houver mais de um).
 */
export function topModalDialog(): Element | undefined {
  if (typeof document === 'undefined') return undefined;
  const open = Array.from(document.querySelectorAll('dialog[open]')).filter((d) => {
    try {
      return d.matches(':modal');
    } catch {
      // Ambiente sem `:modal` (jsdom): trata todo diálogo aberto como modal.
      return true;
    }
  });
  return open.at(-1);
}

/** Popover do React Aria que funciona também dentro de diálogos modais (ver `topModalDialog`). */
export function Popover(props: ComponentProps<typeof AriaPopover>) {
  // O estado de aberto vem do Select/DatePicker/DialogTrigger (contexto) ou das props: ler o
  // contexto faz este componente renderizar de novo ao abrir, quando o diálogo já está aberto.
  const state = useContext(OverlayTriggerStateContext);
  const open = props.isOpen ?? state?.isOpen ?? false;
  return <AriaPopover UNSTABLE_portalContainer={open ? topModalDialog() : undefined} {...props} />;
}
