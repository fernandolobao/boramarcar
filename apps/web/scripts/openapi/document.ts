import type { RouteFile } from './routes';

export type JsonSchema = Record<string, unknown>;
/** Por `MÉTODO /caminho`: os schemas de entrada já em JSON Schema. */
export type RouteSchemas = Map<string, { body: JsonSchema | null; query: JsonSchema | null }>;

/** Primeiro nível do caminho, como grupo (tag) na documentação. */
const tagOf = (p: string) => p.split('/')[1] ?? 'api';

/** Sem o `$schema` de cada pedaço (o documento já diz a versão). */
function clean(schema: JsonSchema): JsonSchema {
  const { $schema: _ignored, ...rest } = schema;
  return rest;
}

/** Documento OpenAPI 3.1 das rotas (ordem estável: o arquivo gerado só muda com as rotas). */
export function buildDocument(routes: RouteFile[], schemas: RouteSchemas) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const route of routes) {
    const item: Record<string, unknown> = {};
    for (const m of route.methods) {
      const s = schemas.get(`${m.method} ${route.path}`);
      const parameters: unknown[] = route.params.map((name) => ({
        name,
        in: 'path',
        required: true,
        schema: { type: 'string' },
      }));
      const query = s?.query;
      const properties = (query?.properties ?? {}) as Record<string, JsonSchema>;
      const required = new Set((query?.required as string[] | undefined) ?? []);
      for (const [name, schema] of Object.entries(properties)) {
        parameters.push({ name, in: 'query', required: required.has(name), schema });
      }
      const operation: Record<string, unknown> = {
        operationId: `${m.method.toLowerCase()}${route.path
          .split('/')
          .filter(Boolean)
          .map((seg) =>
            seg
              .replace(/[{}]/g, '')
              .replace(/(^|[-_])(\w)/g, (_, __, c: string) => c.toUpperCase()),
          )
          .join('')}`,
        tags: [tagOf(route.path)],
        ...(m.summary ? { summary: m.summary } : {}),
        ...(parameters.length ? { parameters } : {}),
        ...(s?.body
          ? {
              requestBody: {
                required: true,
                content: { 'application/json': { schema: clean(s.body) } },
              },
            }
          : {}),
        responses: {
          [String(m.status)]: {
            description:
              'JSON. O formato de cada resposta está no cliente tipado (`packages/api-client`).',
          },
          ...(m.auth
            ? {
                '401': { $ref: '#/components/responses/Unauthorized' },
                '403': { $ref: '#/components/responses/Forbidden' },
              }
            : {}),
          '400': { $ref: '#/components/responses/BadRequest' },
        },
        ...(m.auth ? {} : { security: [] }),
      };
      item[m.method.toLowerCase()] = operation;
    }
    paths[route.path] = item;
  }
  const error = {
    description: 'Erro: `{ "error": { "code": "…", "message": "…" } }`.',
    content: {
      'application/json': {
        schema: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: { code: { type: 'string' }, message: { type: 'string' } },
              required: ['code', 'message'],
            },
          },
          required: ['error'],
        },
      },
    },
  };
  return {
    openapi: '3.1.0',
    info: {
      title: 'ArcanaKin API v1',
      version: '1',
      description:
        'API do site e do app. Gerada das rotas (`pnpm --filter @boramarcar/web openapi`); não edite à mão. Login pela sessão do Better Auth (cookie no site, cabeçalho no app). Os formatos das respostas estão no cliente tipado `@boramarcar/api-client`.',
    },
    servers: [{ url: 'https://www.arcanakin.com.br/api/v1' }],
    security: [{ session: [] }],
    components: {
      securitySchemes: {
        session: {
          type: 'apiKey',
          in: 'cookie',
          name: 'better-auth.session_token',
          description: 'Sessão do Better Auth (no app, o mesmo token vai no cabeçalho Cookie).',
        },
      },
      responses: {
        BadRequest: { ...error, description: `Pedido inválido. ${error.description}` },
        Unauthorized: { ...error, description: `Sem sessão. ${error.description}` },
        Forbidden: { ...error, description: `Sem permissão. ${error.description}` },
      },
    },
    paths,
  };
}
