import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readRoutes } from './routes';

const doc = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, '../../../../docs/api/openapi.json'), 'utf8'),
) as { paths: Record<string, Record<string, { summary?: string; security?: unknown[] }>> };

const HINT =
  'Rota nova ou mudada: rode `pnpm --filter @boramarcar/web openapi` e comite o docs/api/openapi.json.';

describe('docs/api/openapi.json', () => {
  it('tem todas as rotas e métodos da API v1, e nenhum a mais', () => {
    const fromCode = readRoutes()
      .flatMap((r) => r.methods.map((m) => `${m.method} ${r.path}`))
      .sort();
    const fromDoc = Object.entries(doc.paths)
      .flatMap(([p, item]) => Object.keys(item).map((m) => `${m.toUpperCase()} ${p}`))
      .sort();
    expect(fromDoc, HINT).toEqual(fromCode);
  });

  it('descrições e login como estão no código', () => {
    for (const route of readRoutes()) {
      for (const m of route.methods) {
        const op = doc.paths[route.path]![m.method.toLowerCase()]!;
        expect(op.summary ?? null, `${m.method} ${route.path}. ${HINT}`).toBe(m.summary);
        expect(op.security === undefined, `${m.method} ${route.path}. ${HINT}`).toBe(m.auth);
      }
    }
  });
});
