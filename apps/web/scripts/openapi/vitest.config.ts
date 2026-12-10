/**
 * Configuração só para gerar a OpenAPI (`pnpm --filter @boramarcar/web openapi`): as mesmas
 * resoluções dos testes, mais um plugin que, ao importar uma rota, acrescenta
 * `export const __openapi` com os schemas de entrada de cada método (as rotas do Next só podem
 * exportar os métodos, então isso não vai para o código de verdade).
 */
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { parseRoute } from './routes';

export default defineConfig({
  plugins: [
    {
      name: 'openapi-schemas',
      transform(code, id) {
        if (!/\/app\/api\/v1\/.*\/route\.ts$/.test(id)) return null;
        const route = parseRoute(id, code);
        const entries = route.methods.map(
          (m) =>
            `${m.method}: { body: ${m.body ? `() => (${m.body})` : 'null'}, query: ${
              m.query ? `() => (${m.query})` : 'null'
            } }`,
        );
        return {
          code: `${code}\nexport const __openapi = { ${entries.join(', ')} };\n`,
          map: null,
        };
      },
    },
  ],
  resolve: {
    alias: {
      '@/': fileURLToPath(new URL('../../src/', import.meta.url)),
      'server-only': fileURLToPath(new URL('../../src/test/server-only.ts', import.meta.url)),
      '@messages/': fileURLToPath(new URL('../../messages/', import.meta.url)),
    },
  },
  test: {
    root: fileURLToPath(new URL('../..', import.meta.url)),
    environment: 'node',
    include: ['scripts/openapi/generate.openapi.ts'],
    testTimeout: 120_000,
    env: { SKIP_ENV_VALIDATION: '1' },
  },
});
