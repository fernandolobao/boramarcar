import type { ReactNode } from 'react';
import { Sigil, type SigilName } from './sigil';

/**
 * Estado vazio com cara de ArcanaKin: uma gravura arcana do assunto (decorativa, `aria-hidden`),
 * que se desenha ao aparecer, sobre um brilho suave, o texto e, se houver, uma ação. O texto é o
 * conteúdo; a gravura é só enfeite.
 */
export function EmptyState({
  children,
  action,
  sigil = 'mana',
}: {
  children: ReactNode;
  action?: ReactNode;
  /** Gravura do assunto (decks, encontros, ranking…); sem ela, o círculo das cinco cores. */
  sigil?: SigilName;
}) {
  return (
    <div className="empty-state flex flex-col items-center gap-3 rounded-2xl px-4 py-8 text-center">
      <Sigil name={sigil} className="text-fg-muted" />
      <div className="muted max-w-prose text-balance">{children}</div>
      {action}
    </div>
  );
}
