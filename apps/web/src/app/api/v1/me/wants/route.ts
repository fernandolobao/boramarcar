import { getWantsView } from '@boramarcar/db';
import { authed } from '@/server/http';

/**
 * Procuro / Tenho (17.5): o que falta nos decks da pessoa (proxies dos publicados e, nos
 * rascunhos, o que não tem livre), com quem dos grupos tem cópia livre (entre quem compartilha);
 * o que falta nos decks de quem compartilha e ela tem; e se ela compartilha.
 */
export const GET = authed(async ({ db, user }) => getWantsView(db, user.id));
