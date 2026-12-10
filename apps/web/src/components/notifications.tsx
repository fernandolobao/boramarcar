'use client';

import type { InboxItem } from '@boramarcar/db';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { AnnouncementBody } from './announcement-body';
import { Icon, type IconName } from './icons';

/** Notificação já serializada (datas em texto) para o cliente. */
export type InboxEntry = Omit<InboxItem, 'createdAt' | 'readAt'> & {
  createdAt: string;
  readAt: string | null;
};

const ICON: Record<InboxEntry['kind'], IconName> = {
  game: 'games',
  group_game: 'group',
  achievement: 'achievement',
  podium: 'ranking',
  announcement: 'info',
  nudge: 'events',
  monthly: 'ranking',
  tournament: 'winner',
  store_event: 'store',
  store_notice: 'store',
};

/** Para onde a notificação leva. */
export function notificationHref(item: InboxEntry): string | null {
  switch (item.data.kind) {
    case 'game':
    case 'group_game':
    case 'nudge':
      return `/eventos/${item.data.eventId}`;
    case 'achievement':
      // Abre o perfil já na aba "Finalizadas", na altura das conquistas.
      return '/perfil?conquistas=finalizadas#conquistas';
    case 'podium':
      return '/ranking';
    case 'monthly':
      return `/retrospectiva/${item.data.groupId}/${item.data.month}`;
    case 'tournament':
      return `/torneios/${item.data.tournamentId}`;
    case 'store_event':
      return item.storeEvent
        ? `/lojas/${item.storeEvent.slug}/eventos/${item.data.storeEventId}`
        : null;
    case 'store_notice':
      return item.storeNotice ? `/lojas/${item.storeNotice.slug}` : null;
    default:
      return null;
  }
}

/** Texto da notificação no idioma de quem lê. */
function useNotificationText() {
  const t = useTranslations('notifications');
  const ta = useTranslations('achievements');
  const format = useFormatter();
  return (item: InboxEntry) => {
    const name = (id: string) => item.people[id] ?? t('someone');
    const list = (ids: string[]) => format.list(ids.map(name), { type: 'conjunction' });
    const event = item.eventTitle ?? '';
    const d = item.data;
    switch (d.kind) {
      case 'game':
        return d.result === 'win'
          ? t('game.win', { event })
          : d.winnerIds.length
            ? t('game.loss', { event, winners: list(d.winnerIds), count: d.winnerIds.length })
            : t('game.draw', { event });
      case 'group_game':
        return d.winnerIds.length
          ? t('group_game', { event, winners: list(d.winnerIds), count: d.winnerIds.length })
          : t('group_game_draw', { event });
      case 'achievement':
        return t('achievement', { name: ta(`items.${d.achievementId}.name`) });
      case 'nudge':
        return t('nudge', { event, group: item.groupName ?? '' });
      case 'store_event':
        return d.event === 'new' && item.storeEvent
          ? t('storeNewEvent', {
              store: item.storeEvent.storeName,
              title: item.storeEvent.title,
              date: format.dateTime(new Date(item.storeEvent.startsAt), {
                day: 'numeric',
                month: 'numeric',
              }),
            })
          : t('storePromoted', { title: item.storeEvent?.title ?? '' });
      case 'store_notice':
        return t('storeNotice', {
          store: item.storeNotice?.storeName ?? '',
          text: item.storeNotice?.text ?? '',
        });
      case 'tournament': {
        const name = item.tournamentName || t('tournamentUnnamed');
        if (d.event === 'finished') return t('tournamentFinished', { name });
        return d.table === null
          ? t('tournamentBye', { name, round: d.round })
          : t('tournamentRound', { name, round: d.round, table: d.table });
      }
      case 'monthly':
        return t('monthly', {
          group: item.groupName ?? '',
          // Retrospectiva do ano (17.1): o período é só o ano.
          month: /^\d{4}$/.test(d.month)
            ? d.month
            : format.dateTime(new Date(`${d.month}-15T12:00:00Z`), {
                month: 'long',
                year: 'numeric',
                timeZone: 'UTC',
              }),
        });
      case 'podium':
        return t('podium', {
          group: item.groupName ?? '',
          podium: d.userIds.map((id, i) => `${i + 1}º ${name(id)}`).join(', '),
        });
      default:
        return item.announcement?.title ?? t('announcement');
    }
  };
}

/**
 * Lista da central de notificações. Cada notificação não lida pode ser marcada como lida (e
 * abrir uma também a marca); "Marcar todas como lidas" fica no topo. O sino do cabeçalho se
 * atualiza em seguida.
 */
export function NotificationList({ items }: { items: InboxEntry[] }) {
  const t = useTranslations('notifications');
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const text = useNotificationText();
  const router = useRouter();
  const [read, setRead] = useState<Set<string>>(new Set());
  const isUnread = (item: InboxEntry) => !item.readAt && !read.has(item.id);
  const unread = items.filter(isUnread);

  const markOne = (item: InboxEntry) => {
    if (!isUnread(item)) return;
    setRead((prev) => new Set(prev).add(item.id));
    // `keepalive`: continua mesmo se a pessoa sair da página ao abrir a notificação.
    void fetch(`/api/v1/me/notifications/${item.id}/read`, {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
    })
      .then(() => router.refresh())
      .catch(() => {});
  };
  const markAll = () => {
    setRead(new Set(items.map((i) => i.id)));
    void api('/api/v1/me/notifications/read', { method: 'POST' })
      .then(() => router.refresh())
      .catch(() => {});
  };

  if (!items.length) return <p className="muted">{t('empty')}</p>;
  return (
    <div className="space-y-3">
      {/* Mesma margem lateral dos blocos (p-3): o "Marcar todas" alinha com os "Marcar como lida". */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3">
        <p role="status" className="muted text-sm">
          {t('unreadCount', { count: unread.length })}
        </p>
        {unread.length > 0 && (
          <button type="button" className="btn-secondary min-h-9 px-3 text-sm" onClick={markAll}>
            <Icon name="done" />
            {t('markAll')}
          </button>
        )}
      </div>
      <ul className="divide-y divide-line">
        {items.map((item) => {
          const href = notificationHref(item);
          const fresh = isUnread(item);
          const body = (
            <>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-muted">
                <Icon name={ICON[item.kind]} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block ${item.announcement ? 'font-semibold' : ''}`}>
                  {text(item)}
                </span>
                {item.announcement && (
                  // Texto do aviso: simples (com as quebras de linha) ou rico (do editor).
                  <AnnouncementBody
                    body={item.announcement.body}
                    format={item.announcement.format}
                  />
                )}
                <span className="muted block text-sm">
                  {item.groupName && item.kind !== 'podium' ? `${item.groupName} · ` : ''}
                  <time dateTime={item.createdAt}>
                    {format.relativeTime(new Date(item.createdAt), now)}
                  </time>
                </span>
              </span>
              {fresh && (
                <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
                  {t('new')}
                </span>
              )}
            </>
          );
          return (
            // O bloco inteiro (texto, "Nova" e "Marcar como lida") tem o mesmo padding e o mesmo
            // fundo ao passar o mouse; o botão fica dentro dele, alinhado ao topo (num aviso longo,
            // no centro ele ficava longe do título).
            <li
              key={item.id}
              className="flex items-start gap-3 rounded-lg p-3 has-[a:hover]:bg-surface-muted"
            >
              {href ? (
                <Link
                  href={href}
                  onClick={() => markOne(item)}
                  className="flex min-w-0 flex-1 items-start gap-3 rounded-md"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex min-w-0 flex-1 items-start gap-3">{body}</div>
              )}
              {fresh && (
                <button
                  type="button"
                  className="btn-secondary min-h-9 shrink-0 px-3 text-sm"
                  onClick={() => markOne(item)}
                  aria-label={t('markOneLabel', { text: text(item) })}
                  title={t('markOne')}
                >
                  <Icon name="done" />
                  <span className="sr-only sm:not-sr-only">{t('markOne')}</span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
