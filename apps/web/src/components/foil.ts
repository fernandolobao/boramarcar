import { foil, type FoilRarity } from '@boramarcar/tokens';
import type { CSSProperties } from 'react';

export type Rarity = FoilRarity | 'common';

/**
 * Atributos do foil por raridade para pôr no próprio elemento (selo, carta, degrau): um aro
 * iridescente nas cores da raridade (`foil` dos tokens), com a luz das cartas holográficas
 * (`HoloEffects`: segue o mouse ou a inclinação do celular; parado, gira devagar). A comum não
 * tem foil. O elemento precisa ter `border-radius` (o aro o acompanha) e não cortar o que passa
 * da borda; `width` é a espessura do aro em px.
 */
export function foilProps(rarity: Rarity | null | undefined, width = 2) {
  if (!rarity || rarity === 'common') return {};
  return {
    'data-foil': rarity,
    style: {
      '--foil-stops': foil[rarity].join(', '),
      '--foil-w': `${width}px`,
      // Cor do brilho da mítica (o laranja da paleta dela).
      '--foil-glow': foil.mythic[1],
    } as CSSProperties,
  };
}
