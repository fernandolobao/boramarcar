import type { ChallengeSide } from '@boramarcar/core/learn';
import { CardName } from './card-dialog';
import { ManaText } from './mana';

/** Área de um jogador na mesa do desafio (como no modo mesa: vida grande e as cartas). */
export function ChallengeArea({
  label,
  side,
  images,
  lifeLabel,
  cardLinks = false,
}: {
  label: string;
  side: ChallengeSide;
  images: Map<string, string>;
  lifeLabel: string;
  /** Nome da carta abre a carta (só com login: a janela busca a carta na API). */
  cardLinks?: boolean;
}) {
  return (
    <section
      aria-label={label}
      className="space-y-3 rounded-2xl border border-line-strong bg-surface p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{label}</h3>
        <p className="text-sm">
          <span className="font-display text-2xl font-semibold tabular-nums">{side.life}</span>{' '}
          {lifeLabel}
        </p>
      </div>
      {side.extra && (
        <p className="muted text-sm">
          <ManaText text={side.extra} />
        </p>
      )}
      {side.cards.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {side.cards.map((card, i) => {
            const src = images.get(card.name);
            return (
              <li key={`${card.name}-${i}`}>
                <figure className="space-y-1">
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element -- imagem do Scryfall
                    <img
                      src={src}
                      alt=""
                      loading="lazy"
                      className="aspect-[5/7] w-full rounded-[4.75%/3.5%] shadow-md"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex aspect-[5/7] w-full items-center justify-center rounded-xl border border-line-strong bg-canvas p-2 text-center text-xs"
                    >
                      {card.name}
                    </div>
                  )}
                  <figcaption className="text-center text-xs">
                    <span className="font-medium">
                      {cardLinks ? <CardName name={card.name} /> : card.name}
                    </span>
                    {card.note && <span className="muted block">{card.note}</span>}
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
