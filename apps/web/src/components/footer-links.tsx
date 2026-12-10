import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

/** A lista dos links do rodapé (também no painel do orbe flutuante). */
export async function footerLinkList(signedIn: boolean) {
  const tl = await getTranslations('legal');
  return [
    { href: '/lojas', label: tl('stores') },
    { href: '/aprender', label: tl('learn') },
    { href: '/guias', label: tl('guides') },
    { href: '/metodologia', label: tl('methodology') },
    { href: '/ajuda', label: tl('help') },
    { href: '/privacidade', label: tl('privacy') },
    ...(signedIn ? [{ href: '/feedback', label: tl('feedback') }] : []),
  ];
}

/**
 * Links do rodapé, os mesmos em todo o site (página inicial, páginas do app e ajuda): lojas,
 * aprender, metodologia, ajuda, privacidade e, para quem entrou, feedback. Antes cada rodapé
 * tinha a sua lista e a da ajuda só tinha dois itens.
 */
export async function FooterLinks({
  signedIn,
  className = '',
  linkClassName = 'muted underline underline-offset-2 hover:text-fg',
}: {
  signedIn: boolean;
  className?: string;
  linkClassName?: string;
}) {
  const links = await footerLinkList(signedIn);
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-2 ${className}`}>
      {links.map((l) => (
        <li key={l.href}>
          <Link href={l.href} className={linkClassName}>
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
