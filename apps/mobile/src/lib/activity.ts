import { useSyncExternalStore } from 'react';

/**
 * Pedidos à API em andamento (o mesmo papel do `lib/activity` do site), para o orbe da marca
 * mostrar que algo está carregando. Um contador simples com assinantes.
 */
let active = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const activity = {
  start() {
    active++;
    emit();
  },
  done() {
    active = Math.max(0, active - 1);
    emit();
  },
  get: () => active > 0,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** `fetch` que conta os pedidos em andamento. */
export const trackedFetch: typeof fetch = (input, init) => {
  activity.start();
  return fetch(input, init).finally(() => activity.done());
};

/** Há algum pedido à API em andamento? */
export function useActivity() {
  return useSyncExternalStore(activity.subscribe, activity.get, activity.get);
}
