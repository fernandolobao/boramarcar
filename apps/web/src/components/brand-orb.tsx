'use client';

import { useEffect, useState } from 'react';
import { useActivity } from './activity-bar';
import { ManaOrb } from './mana-orb';

/** Atividade mais curta que isso não acorda o orbe (evita piscar em ações rápidas). */
export const BRAND_ORB_DELAY = 250;

/**
 * Orbe de mana ao lado do logotipo: calmo normalmente, canaliza enquanto algo carrega (a mesma
 * atividade da barra do topo, se passar de `BRAND_ORB_DELAY`). Decorativo: a barra já anuncia
 * "Carregando…" para leitores de tela.
 */
export function BrandOrb({ size = 32, className = '' }: { size?: number; className?: string }) {
  const active = useActivity();
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!active) return;
    const id = setTimeout(() => setLate(true), BRAND_ORB_DELAY);
    return () => {
      clearTimeout(id);
      setLate(false);
    };
  }, [active]);
  return <ManaOrb state={active && late ? 'working' : 'idle'} size={size} className={className} />;
}
