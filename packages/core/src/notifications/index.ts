import type { AchievementId } from '../achievements';
import type { GameResult } from '../ranking';

/**
 * Notificações dentro do site e do app (central com o sino). Guardam só dados (quem, qual
 * partida); o texto é montado no idioma de quem lê, e nomes de pessoas são lidos na hora (quem
 * excluiu a conta aparece anonimizado).
 */
export const NOTIFICATION_KINDS = [
  'game',
  'group_game',
  'achievement',
  'podium',
  'announcement',
  'nudge',
  'monthly',
  'tournament',
  'store_event',
  'store_notice',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export type NotificationData =
  /** Partida em que a pessoa jogou (registrada por outra pessoa). */
  | {
      kind: 'game';
      gameId: string;
      eventId: string;
      result: GameResult;
      winnerIds: string[];
    }
  /** Partida no grupo em que a pessoa não jogou. */
  | { kind: 'group_game'; gameId: string; eventId: string; winnerIds: string[] }
  /** Conquista nova. */
  | { kind: 'achievement'; achievementId: AchievementId }
  /** Pódio do grupo mudou (1º, 2º, 3º em ordem). */
  | { kind: 'podium'; userIds: string[] }
  /** Aviso da administração do ArcanaKin (ou as novidades da semana). */
  | { kind: 'announcement'; announcementId: string }
  /** "Chamar para o próximo": a pessoa foi chamada para um encontro. */
  | { kind: 'nudge'; eventId: string }
  /** Retrospectiva do mês do grupo pronta (dia 1, só se o grupo jogou no mês). */
  | { kind: 'monthly'; groupId: string; month: string }
  /** Torneio: rodada nova (com a mesa da pessoa; `null` = bye) ou torneio encerrado. */
  /** Evento de loja: abriu vaga (saiu da lista de espera) ou evento novo de loja que a pessoa segue. */
  | { kind: 'store_event'; storeEventId: string; event: 'promoted' | 'new' }
  /** Aviso da equipe de uma loja que a pessoa segue (10.4). */
  | { kind: 'store_notice'; storeId: string; noticeId: string }
  | {
      kind: 'tournament';
      tournamentId: string;
      event: 'round' | 'finished';
      round: number;
      table: number | null;
      /** Nome do torneio quando o aviso saiu (opcional: avisos antigos não têm). */
      name?: string;
    };

/**
 * Tamanho dos avisos do ArcanaKin. O texto cabe uma semana cheia de novidades (o rascunho semanal
 * junta todas; em novembro de 2026 uma semana passou de 6.500 caracteres).
 */
export const ANNOUNCEMENT_TITLE_MAX = 120;
export const ANNOUNCEMENT_BODY_MAX = 12_000;
/** Aviso com formatação (HTML do editor): as marcações e os endereços das imagens ocupam espaço. */
export const ANNOUNCEMENT_HTML_MAX = 40_000;

/** Texto simples (como sempre foi) ou HTML do editor de texto rico (já limpo pelo servidor). */
export const ANNOUNCEMENT_FORMATS = ['text', 'html'] as const;
export type AnnouncementFormat = (typeof ANNOUNCEMENT_FORMATS)[number];

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  apos: "'",
  nbsp: ' ',
};

/**
 * O aviso em texto simples: para o app, a prévia e onde formatação não cabe. Parágrafos, títulos,
 * itens de lista e quebras viram linhas; imagens viram o texto alternativo (se houver).
 */
export function announcementText(body: string, format: AnnouncementFormat = 'text'): string {
  if (format === 'text') return body;
  return body
    .replace(/<img\b[^>]*\balt="([^"]*)"[^>]*>/gi, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '• ')
    .replace(/<\/(p|h[1-6]|li|blockquote|ul|ol)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#39|[a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/\n+• /g, '\n• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
