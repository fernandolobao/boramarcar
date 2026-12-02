/**
 * Telão do torneio (9.6): o que a tela projetada no evento precisa decidir sem o servidor.
 */

export interface ScreenTable {
  id: string;
  number: number;
  entrants: string[];
  gameWins: Record<string, number>;
  gameDraws: number;
  reported: boolean;
}

/**
 * Quem venceu a mesa, já com resultado. No pod, quem ganhou o jogo (empate: ninguém); no par,
 * quem fez mais jogos (empate em jogos: ninguém). Sem resultado ainda: lista vazia.
 */
export function tableWinners(table: ScreenTable, kind: 'pod' | 'pair'): string[] {
  if (!table.reported) return [];
  const wins = (id: string) => table.gameWins[id] ?? 0;
  if (kind === 'pod') return table.entrants.filter((id) => wins(id) > 0);
  const best = Math.max(0, ...table.entrants.map(wins));
  const top = table.entrants.filter((id) => wins(id) === best);
  return best > 0 && top.length === 1 ? top : [];
}

/** Ordem da mesa em destaque: primeiro as em jogo, depois as que já terminaram (por número). */
export function screenOrder<T extends Pick<ScreenTable, 'number' | 'reported'>>(
  tables: readonly T[],
) {
  return [...tables].sort((a, b) => Number(a.reported) - Number(b.reported) || a.number - b.number);
}
