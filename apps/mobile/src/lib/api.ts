import { createApiClient } from '@boramarcar/api-client';
import { trackedFetch } from './activity';
import { authClient } from './auth';
import { API_URL, REQUEST_TIMEOUT_MS } from './config';

/**
 * Cliente da API (5.3) com o cookie da sessão em cada pedido. Os pedidos em andamento acordam o
 * orbe da marca (`lib/activity`).
 */
export const api = createApiClient({
  baseUrl: API_URL,
  fetch: trackedFetch,
  timeoutMs: REQUEST_TIMEOUT_MS,
  getHeaders: async (): Promise<Record<string, string>> => {
    const cookie = await authClient.getCookie();
    return cookie ? { Cookie: cookie } : {};
  },
});
