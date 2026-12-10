/**
 * Mesa equilibrada (17.4): compara o bracket estimado dos decks escolhidos (2 = 1–2, 3, 4 = 4–5,
 * a mesma escala das listas de decks) e avisa quando um deck está 2 brackets ou mais acima do mais
 * baixo da mesa. Para quem está acima, sugere um deck dele mais perto do resto da mesa.
 */

/** O que a mesa achou da partida, no fim (opcional): equilibrada ou um deck dominou. */
export const GAME_BALANCE = ['balanced', 'dominated'] as const;
export type GameBalance = (typeof GAME_BALANCE)[number];

export type DeckBracket = 2 | 3 | 4;

/** Diferença de bracket a partir da qual a mesa avisa. */
export const BALANCE_GAP = 2;

export interface SeatDeck {
  userId: string;
  name: string;
  /** Bracket do deck escolhido; `null` = sem deck ou sem estimativa (não entra na conta). */
  bracket: DeckBracket | null;
  /** Os outros decks da pessoa, para a sugestão. */
  decks: { id: string; name: string; bracket: DeckBracket | null }[];
}

export interface TableImbalance {
  /** Quem está acima (2 ou mais do mais baixo). */
  above: { userId: string; name: string; bracket: DeckBracket }[];
  /** O bracket mais alto do resto da mesa (sem quem está acima). */
  othersMax: DeckBracket;
  othersMin: DeckBracket;
  /** Para cada pessoa acima, um deck dela no máximo 1 acima do resto (se tiver). */
  suggestions: { userId: string; deckId: string; deckName: string; bracket: DeckBracket }[];
}

/** `null` quando a mesa está equilibrada ou não dá para saber (menos de 2 decks com bracket). */
export function tableBalance(seats: readonly SeatDeck[]): TableImbalance | null {
  const rated = seats.filter((s): s is SeatDeck & { bracket: DeckBracket } => s.bracket !== null);
  if (rated.length < 2) return null;
  const min = Math.min(...rated.map((s) => s.bracket));
  const above = rated.filter((s) => s.bracket - min >= BALANCE_GAP);
  if (!above.length) return null;
  const others = rated.filter((s) => !above.includes(s));
  const othersMax = Math.max(...others.map((s) => s.bracket)) as DeckBracket;
  const othersMin = min as DeckBracket;
  const suggestions = above.flatMap((s) => {
    const fit = s.decks
      .filter((d): d is typeof d & { bracket: DeckBracket } => d.bracket !== null)
      .filter((d) => d.bracket <= othersMax + 1 && d.bracket - min < BALANCE_GAP)
      .sort((a, b) => b.bracket - a.bracket || a.name.localeCompare(b.name))[0];
    return fit
      ? [{ userId: s.userId, deckId: fit.id, deckName: fit.name, bracket: fit.bracket }]
      : [];
  });
  return {
    above: above.map((s) => ({ userId: s.userId, name: s.name, bracket: s.bracket })),
    othersMax,
    othersMin,
    suggestions,
  };
}

/** Rótulo do bracket estimado: 2 = "1–2", 4 = "4–5". */
export const bracketLabel = (b: DeckBracket) => (b === 2 ? '1–2' : b === 4 ? '4–5' : '3');
