/**
 * Gera `docs/api/openapi.json` (OpenAPI 3.1) a partir das rotas da API v1: caminhos, métodos,
 * login, descrições e os schemas Zod de entrada (corpo e query) em JSON Schema. As respostas
 * ficam descritas no cliente tipado (`packages/api-client`). Rodar depois de mudar uma rota:
 *
 *   pnpm --filter @boramarcar/web openapi
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { it } from 'vitest';
import { z } from 'zod';
import { buildDocument, type RouteSchemas } from './document';
import { readRoutes } from './routes';

export const OUTPUT = path.resolve(import.meta.dirname, '../../../../docs/api/openapi.json');

type Loaded = {
  __openapi?: Record<string, { body: (() => unknown) | null; query: (() => unknown) | null }>;
};

it('gera docs/api/openapi.json', async () => {
  const routes = readRoutes();
  const schemas: RouteSchemas = new Map();
  for (const route of routes) {
    const mod = (await import(/* @vite-ignore */ route.file)) as Loaded;
    for (const m of route.methods) {
      const entry = mod.__openapi?.[m.method];
      const toSchema = (make: (() => unknown) | null | undefined) => {
        const schema = make?.();
        return schema instanceof z.ZodType
          ? (z.toJSONSchema(schema, {
              io: 'input',
              unrepresentable: 'any',
              // Datas chegam como texto ISO 8601 (`isoDate` aceita e converte).
              override: (ctx) => {
                if (
                  (ctx.zodSchema as { _zod?: { def?: { type?: string } } })._zod?.def?.type ===
                  'date'
                ) {
                  ctx.jsonSchema.type = 'string';
                  ctx.jsonSchema.format = 'date-time';
                }
              },
            }) as Record<string, unknown>)
          : null;
      };
      schemas.set(`${m.method} ${route.path}`, {
        body: toSchema(entry?.body),
        query: toSchema(entry?.query),
      });
    }
  }
  writeFileSync(OUTPUT, `${JSON.stringify(buildDocument(routes, schemas), null, 2)}\n`);
});
