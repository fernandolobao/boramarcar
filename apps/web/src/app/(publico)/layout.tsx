import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { PublicFooter } from '@/components/public-footer';
import { getSessionUser } from '@/server/session';

/**
 * Páginas públicas de conteúdo (ajuda, aprender, guias, lojas, metodologia, privacidade,
 * retrospectivas e resumos): o rodapé vem daqui, para toda página nova ganhar o rodapé sozinha.
 * O grupo `(publico)` não entra no endereço. Ficam de fora as telas cheias e de fluxo (modo mesa,
 * telão, entrar, cadastro, boas-vindas, prévia).
 */
export default async function PublicLayout({ children }: { children: ReactNode }) {
  const signedIn = Boolean(await getSessionUser(await headers()).catch(() => null));
  return (
    <>
      {children}
      <PublicFooter signedIn={signedIn} />
    </>
  );
}
