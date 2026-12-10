import {
  SIGIL_ACCENT,
  SIGIL_DRAW,
  SIGIL_MANA,
  SIGIL_SIZE,
  SIGILS,
  type SigilName,
  type SigilTone,
} from '@boramarcar/tokens/sigils';
import type { CSSProperties } from 'react';

export type { SigilName } from '@boramarcar/tokens/sigils';

const stroke = (tone: SigilTone) =>
  tone === 'line' || tone === 'faint'
    ? 'currentColor'
    : tone === 'accent'
      ? SIGIL_ACCENT
      : SIGIL_MANA[tone];

/**
 * Gravura arcana (a mesma do app, `@boramarcar/tokens/sigils`): desenho de linha fina que se
 * desenha ao aparecer, traço a traço (parado com "reduzir movimento"). Decorativa (`aria-hidden`);
 * a cor das linhas vem do texto (`currentColor`).
 */
export function Sigil({
  name,
  size = 72,
  className = '',
}: {
  name: SigilName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${SIGIL_SIZE} ${SIGIL_SIZE}`}
      width={size}
      height={size}
      aria-hidden="true"
      className={`sigil ${className}`}
      fill="none"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {SIGILS[name].map((shape, i) => {
        const style = {
          '--len': shape.length,
          '--delay': `${i * SIGIL_DRAW.stagger}ms`,
          '--dur': `${SIGIL_DRAW.duration}ms`,
        } as CSSProperties;
        const common = {
          stroke: stroke(shape.tone),
          opacity: shape.tone === 'faint' ? 0.45 : 1,
          style,
        };
        return shape.kind === 'circle' ? (
          <circle key={i} cx={shape.cx} cy={shape.cy} r={shape.r} {...common} />
        ) : shape.closed ? (
          <polygon key={i} points={shape.points.map((p) => p.join(',')).join(' ')} {...common} />
        ) : (
          <polyline key={i} points={shape.points.map((p) => p.join(',')).join(' ')} {...common} />
        );
      })}
    </svg>
  );
}
