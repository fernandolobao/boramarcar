import Link from 'next/link';
import { ViewTransition } from 'react';
import { HoloEffects } from '@/components/holo-effects';
import { ManaFlow } from '@/components/mana-flow';
import { BackLink } from '@/components/back-link';
import { FooterLinks, footerLinkList } from '@/components/footer-links';
import { NavLinks } from '@/components/nav-links';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import {
  countUnreadNotifications,
  getGuideState,
  getUserPreferences,
  listMyStores,
} from '@boramarcar/db';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { LocaleSync } from '@/components/locale-sync';
import { TimeZoneSync } from '@/components/time-zone-sync';
import { isLocale, LOCALE_COOKIE } from '@/i18n/config';
import { Icon } from '@/components/icons';
import { BrandOrb } from '@/components/brand-orb';
import { FloatingOrb } from '@/components/floating-orb';
import { ORB_HEADER_ID } from '@/components/floating-orb-ids';
import { Logo } from '@/components/logo';
import { UserMenu } from '@/components/user-menu';
import { TIME_ZONE_COOKIE } from '@/i18n/config';
import { getActiveGroup } from '@/server/active-group';
import { requireUser } from '@/server/current-user';
import { isAdmin } from '@/server/admin';
import { getDb } from '@/server/db';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const [{ active }, preferences, cookieStore, guide, unread, myStores] = await Promise.all([
    getActiveGroup(user.id),
    getUserPreferences(getDb(), user.id),
    cookies(),
    getGuideState(getDb(), { userId: user.id }),
    countUnreadNotifications(getDb(), { userId: user.id }),
    listMyStores(getDb(), { userId: user.id }),
  ]);
  // Primeiro acesso de conta nova: o guia (7.1) abre sozinho, uma vez; pular ou concluir encerra.
  if (guide.show) redirect('/boas-vindas');
  const t = await getTranslations('nav');
  const tc = await getTranslations('common');
  const tn = await getTranslations('notifications');

  const links = [
    { href: '/painel', label: t('dashboard'), icon: 'dashboard' as const },
    { href: '/disponibilidade', label: t('availability'), icon: 'availability' as const },
    { href: '/eventos', label: t('events'), icon: 'events' as const },
    { href: '/ranking', label: t('ranking'), icon: 'ranking' as const },
    { href: '/decks', label: t('decks'), icon: 'decks' as const },
    { href: '/colecao', label: t('collection'), icon: 'collection' as const },
    { href: '/grupo', label: t('group'), icon: 'group' as const },
  ];

  return (
    // isolate: o fluxo de mana fica atrás de tudo sem sair desta área; overflow-x-clip (e não
    // hidden) corta a lateral sem quebrar o `position: sticky` das seções empilhadas.
    <div className="relative isolate min-h-dvh overflow-x-clip">
      <ManaFlow />
      <HoloEffects />
      <LocaleSync
        savedLocale={isLocale(preferences.locale) ? preferences.locale : null}
        hasCookie={isLocale(cookieStore.get(LOCALE_COOKIE)?.value)}
      />
      <TimeZoneSync
        savedTimeZone={preferences.timeZoneIsDefault ? null : preferences.timeZone}
        cookieTimeZone={cookieStore.get(TIME_ZONE_COOKIE)?.value ?? null}
      />
      {/* relative + z-30: o cabeçalho (com backdrop-blur, que cria um contexto de empilhamento)
          fica acima do conteúdo, para o menu da conta não passar por trás de imagens. */}
      <header
        id={ORB_HEADER_ID}
        className="relative z-30 border-b print:hidden border-line bg-surface/85 backdrop-blur"
      >
        {/* Linha 1: marca + grupo ativo e menu da conta. Linha 2: navegação (rola no celular).
            Assim nada quebra com nomes de grupo longos nem com idiomas de rótulos maiores. */}
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pt-3">
          <Link
            href="/painel"
            className="flex min-w-0 items-center gap-1.5 rounded-lg leading-tight"
          >
            {/* O orbe da marca: calmo, canaliza enquanto algo carrega (some abaixo de 360 px, onde não cabe). */}
            <BrandOrb size={36} className="-my-1.5 -ml-1.5 shrink-0 max-[359px]:hidden" />
            <span className="min-w-0">
              <Logo title={tc('appName')} className="h-5 w-auto text-arcano dark:text-ink-100" />
              {active && (
                <span className="muted block max-w-[52vw] truncate text-sm sm:max-w-md">
                  {active.name}
                </span>
              )}
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            {/* Sino da central de notificações, com o número de não lidas. */}
            <Link
              href="/notificacoes"
              aria-label={tn('bell', { count: unread })}
              title={tn('bell', { count: unread })}
              className="relative grid size-10 place-items-center rounded-full hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <Icon name="notifications" className="size-5" />
              {unread > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-bold text-on-accent tabular-nums"
                >
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </Link>
            <UserMenu
              name={user.name}
              email={user.email}
              image={user.image ?? null}
              admin={isAdmin(user.email)}
              stores={myStores}
            />
          </div>
        </div>
        <div className="mx-auto max-w-5xl px-4 pt-2 pb-1">
          <NavLinks label={t('label')} links={links} />
        </div>
      </header>
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto max-w-5xl space-y-6 px-4 py-8 focus:outline-none print:max-w-none print:p-0"
      >
        {/* Páginas fora da navegação principal ganham "Voltar" (mesmo lugar em todas). */}
        <BackLink main={links.map((l) => l.href)} />
        {/* Transição entre telas (View Transitions): o conteúdo troca com um esmaecer curto ao
            mudar de seção e desliza um pouco ao entrar num deck ou voltar. O cabeçalho fica
            parado. Sem suporte no navegador ou com "reduzir movimento", a troca é instantânea. */}
        <ViewTransition
          update={{
            'nav-section': 'nav-fade',
            'nav-forward': 'nav-forward',
            'nav-back': 'nav-back',
            default: 'none',
          }}
          default="none"
        >
          <div className="space-y-6">{children}</div>
        </ViewTransition>
      </main>
      {/* pb-28: respiro do tamanho do orbe flutuante (80px + margem), para ele não cobrir o fim. */}
      <footer className="mx-auto max-w-5xl px-4 pb-28 text-sm print:hidden">
        <FooterLinks signedIn />
      </footer>
      {/* Cabeçalho fora da tela: o orbe flutua no canto e abre a navegação e o rodapé. */}
      <FloatingOrb main={links} more={await footerLinkList(true)} />
    </div>
  );
}
