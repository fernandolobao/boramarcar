import { getTranslations } from 'next-intl/server';
import { CONTACT_EMAIL } from '@/lib/contact';
import { FooterLinks } from './footer-links';

/**
 * Rodapé das páginas públicas fora do app (ajuda, guias…): os links de sempre e o contato. Fica
 * fora do `<main>` (landmark contentinfo), como nas outras páginas.
 */
export async function PublicFooter({ signedIn }: { signedIn: boolean }) {
  const tl = await getTranslations('legal');
  return (
    <footer className="mx-auto max-w-3xl space-y-2 border-t border-line px-4 pt-6 pb-10 text-sm sm:px-6">
      <FooterLinks signedIn={signedIn} />
      <p className="muted">
        {tl('contactLabel')}:{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="underline underline-offset-2">
          {CONTACT_EMAIL}
        </a>
      </p>
    </footer>
  );
}
