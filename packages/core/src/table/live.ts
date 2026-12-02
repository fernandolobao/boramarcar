import { defeatReason, type TableState } from './index';

/**
 * Um lugar da mesa ao vivo (telão do torneio, 9.6): só números, por inscrição. Nada de ids de
 * conta nem nomes: o telão já sabe o nome de cada inscrição.
 */
export interface LiveSeat {
  entrantId: string;
  life: number;
  poison: number;
  /** O maior dano de comandante recebido de um único comandante (o que conta para os 21). */
  commanderDamage: number;
  /** Comandantes do deck escolhido no modo mesa (vazio quando não se sabe). */
  commanders: string[];
  /** Saiu da partida: concedeu, ou foi derrotado (vida, veneno, comandante ou outro motivo). */
  out: 'conceded' | 'defeated' | null;
}

/**
 * Resumo da mesa para o telão, a partir do estado do modo mesa. `entrantOf`: inscrição de cada
 * pessoa (pessoas fora das inscrições da mesa ficam de fora).
 */
export function tableLiveOf(
  state: Pick<TableState, 'players' | 'format'>,
  entrantOf: Readonly<Record<string, string>>,
): LiveSeat[] {
  return state.players.flatMap((p) => {
    const entrantId = entrantOf[p.userId];
    if (!entrantId) return [];
    const reason = defeatReason(p, state.format);
    return [
      {
        entrantId,
        life: p.life,
        poison: p.counters.poison,
        commanderDamage: Math.max(0, ...Object.values(p.commanderDamage)),
        commanders: [...(p.commanders ?? [])],
        out: reason === 'conceded' ? 'conceded' : reason ? 'defeated' : null,
      },
    ];
  });
}
