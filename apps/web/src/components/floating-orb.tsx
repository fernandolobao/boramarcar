'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { BrandOrb } from './brand-orb';
import { ORB_FOOTER_ID, ORB_HEADER_ID } from './floating-orb-ids';
import { Icon, type IconName } from './icons';

export interface OrbLink {
  href: string;
  label: string;
  icon?: IconName;
}

/**
 * Orbe flutuante: quando o cabeçalho sai da tela pela rolagem, o orbe da marca aparece no canto
 * inferior direito e abre um painel com a navegação principal e os links do rodapé (e "Voltar ao
 * topo"). Some quando o cabeçalho ou o rodapé estão à vista (aí os links já estão na tela), então
 * nunca cobre o fim da página. Esc ou um clique fora fecham, e o foco volta para o orbe.
 */
export function FloatingOrb({ main, more }: { main: OrbLink[]; more: OrbLink[] }) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const id = useId();
  const [headerVisible, setHeaderVisible] = useState(true);
  const [footerVisible, setFooterVisible] = useState(false);
  // Aberto na página onde foi aberto: trocar de página fecha sem precisar de efeito.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const shown = !headerVisible && !footerVisible;
  // O orbe sumir (cabeçalho ou rodapé à vista) também fecha.
  const open = shown && openOn === pathname;
  const setOpen = (value: boolean) => setOpenOn(value ? pathname : null);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const header = document.getElementById(ORB_HEADER_ID);
    const footer = document.getElementById(ORB_FOOTER_ID);
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === header) setHeaderVisible(entry.isIntersecting);
        if (entry.target === footer) setFooterVisible(entry.isIntersecting);
      }
    });
    if (header) observer.observe(header);
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  // Aberto: foco no primeiro link; Esc e clique fora fecham.
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>('a, button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpenOn(null);
      button.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) setOpenOn(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const base =
    'flex items-center gap-2 rounded-xl px-3 text-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus';
  const item = `${base} min-h-10`;
  // Links do rodapé mais baixos (alvo ≥ 24px): o painel cabe inteiro numa tela de notebook.
  const small = `${base} min-h-8 text-fg-muted`;

  return (
    <div
      // Fora da tela (e inerte) enquanto o cabeçalho ou o rodapé estão à vista.
      inert={!shown}
      aria-hidden={!shown || undefined}
      className={`fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-3 transition duration-200 motion-reduce:transition-none print:hidden ${
        shown ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
      }`}
    >
      {open && (
        <div
          ref={panel}
          id={`${id}-panel`}
          className="max-h-[min(75dvh,36rem)] w-64 origin-bottom-right overflow-y-auto rounded-2xl border border-line-strong bg-surface p-2 shadow-2xl motion-safe:animate-[orb-panel_160ms_ease-out]"
        >
          <nav aria-label={t('label')}>
            <ul>
              {main.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={isCurrent(l.href) ? 'page' : undefined}
                    className={`${item} aria-[current=page]:bg-surface-muted aria-[current=page]:font-semibold`}
                  >
                    {l.icon && <Icon name={l.icon} />}
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label={t('more')} className="mt-1 border-t border-line pt-1">
            <ul>
              {more.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={small}>
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  className={`${small} w-full`}
                  onClick={() => {
                    setOpen(false);
                    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
                    document.getElementById('conteudo')?.focus({ preventScroll: true });
                  }}
                >
                  <Icon name="back" className="rotate-90" />
                  {t('backToTop')}
                </button>
              </li>
            </ul>
          </nav>
        </div>
      )}
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? `${id}-panel` : undefined}
        aria-label={open ? t('orbClose') : t('orbOpen')}
        title={open ? t('orbClose') : t('orbOpen')}
        onClick={() => setOpen(!open)}
        className="grid size-14 cursor-pointer place-items-center rounded-full border border-line-strong bg-surface/90 shadow-xl backdrop-blur focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <BrandOrb size={40} />
      </button>
    </div>
  );
}
