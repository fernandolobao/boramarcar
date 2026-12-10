import { useSyncExternalStore } from 'react';
import { reduceMotionNow } from './reduce-motion';

/** Pedido de portal: as cores (as das áreas dos jogadores, por exemplo) e o ponto de origem. */
export interface PortalRequest {
  id: number;
  colors: string[];
  /** Centro de onde o portal se abre (dp na tela); sem ele, o centro da tela. */
  origin?: { x: number; y: number };
}

/*
 * O pedido fica guardado até a camada (`PortalLayer`) terminar de desenhar: assim o portal toca
 * mesmo se a camada aparecer um instante depois (o tabuleiro monta depois do "Começar").
 */
let current: PortalRequest | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** O portal vai tocar? Não com "reduzir movimento" (é enfeite: sem ele, nada muda além da festa). */
export const portalPlays = () => !reduceMotionNow();

/** Abre o portal. Devolve se vai tocar. */
export function firePortal(request: Omit<PortalRequest, 'id'>) {
  if (!portalPlays()) return false;
  current = { ...request, id: Date.now() };
  emit();
  return true;
}

/** A camada terminou de desenhar este pedido. */
export function portalDone(id: number) {
  if (current?.id !== id) return;
  current = null;
  emit();
}

export function usePortalRequest() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => current,
    () => current,
  );
}
