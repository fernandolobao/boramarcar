import 'server-only';
import { getAuth } from './auth';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

/** Espera antes de tentar de novo ler a sessão (o banco instável costuma voltar logo). */
const RETRY_MS = 200;

/**
 * Retorna o usuário autenticado a partir dos headers da requisição (cookie ou bearer). Se ler a
 * sessão falhar (ex.: o banco sem responder por um instante), tenta mais uma vez antes de deixar a
 * página quebrar: o Sentry mostrou "Failed to get session" derrubando o painel e os decks.
 */
export async function getSessionUser(headers: Headers): Promise<SessionUser | null> {
  const read = () => getAuth().api.getSession({ headers });
  const session = await read().catch(async (error: unknown) => {
    console.warn('[sessão] falhou ao ler; tentando de novo', error);
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    return read();
  });
  if (!session) return null;
  const { id, name, email, image } = session.user;
  return { id, name, email, image };
}
