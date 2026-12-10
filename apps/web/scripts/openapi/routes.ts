/**
 * Leitura estática das rotas da API v1 (`src/app/api/v1/**\/route.ts`) para a documentação
 * OpenAPI: caminho, métodos, se pede login, a descrição (o comentário acima do método) e o texto
 * dos schemas de entrada (`parseJson(req, …)` e `parseQuery(req, …)`). Sem importar as rotas.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

export const API_DIR = path.resolve(import.meta.dirname, '../../src/app/api/v1');
export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export type Method = (typeof METHODS)[number];

export interface RouteMethod {
  method: Method;
  /** Pede sessão (`authed`). */
  auth: boolean;
  /** Status de sucesso (`{ status: 201 }` no `authed`; senão 200). */
  status: number;
  summary: string | null;
  /** Expressões Zod do corpo e da query, como estão no código. */
  body: string | null;
  query: string | null;
}

export interface RouteFile {
  file: string;
  /** Caminho OpenAPI (`/groups/{groupId}/events`). */
  path: string;
  params: string[];
  methods: RouteMethod[];
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (name === '__tests__') return [];
    if (statSync(full).isDirectory()) return walk(full);
    return name === 'route.ts' ? [full] : [];
  });
}

/** Texto do argumento que começa em `start` (até a vírgula ou o parêntese que fecha a chamada). */
function argumentAt(source: string, start: number) {
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const c = source[i]!;
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) {
      if (depth === 0) return source.slice(start, i).trim();
      depth--;
    } else if (c === ',' && depth === 0) return source.slice(start, i).trim();
  }
  return null;
}

function firstCall(block: string, fn: 'parseJson' | 'parseQuery') {
  const m = new RegExp(`${fn}\\(\\s*req\\s*,\\s*`).exec(block);
  return m ? argumentAt(block, m.index + m[0].length) : null;
}

/** O comentário `/** … *\/` logo acima de `export const METODO`, numa linha só. */
function summaryAbove(source: string, index: number) {
  const before = source.slice(0, index).trimEnd();
  if (!before.endsWith('*/')) return null;
  const open = before.lastIndexOf('/**');
  if (open < 0) return null;
  return (
    before
      .slice(open + 3, -2)
      .split('\n')
      .map((l) => l.replace(/^\s*\*\s?/, '').trim())
      .filter(Boolean)
      .join(' ') || null
  );
}

export function parseRoute(file: string, source: string): RouteFile {
  const rel = path.relative(API_DIR, path.dirname(file)).split(path.sep).filter(Boolean);
  const params: string[] = [];
  const segments = rel.map((s) => {
    const m = /^\[(\w+)\]$/.exec(s);
    if (!m) return s;
    params.push(m[1]!);
    return `{${m[1]}}`;
  });
  const starts = METHODS.flatMap((method) => {
    const m = new RegExp(`export const ${method}\\s*=`).exec(source);
    return m ? [{ method, index: m.index }] : [];
  }).sort((a, b) => a.index - b.index);
  const methods = starts.map(({ method, index }, i) => {
    const block = source.slice(index, starts[i + 1]?.index ?? source.length);
    return {
      method,
      auth: /=\s*authed\b/.test(block.slice(0, 200)),
      status: Number(
        /\{\s*status:\s*(\d{3})\s*\}\s*,?\s*\)\s*;?\s*$/.exec(block.trim())?.[1] ?? 200,
      ),
      summary: summaryAbove(source, index),
      body: firstCall(block, 'parseJson'),
      query: firstCall(block, 'parseQuery'),
    };
  });
  methods.sort((a, b) => METHODS.indexOf(a.method) - METHODS.indexOf(b.method));
  return { file, path: `/${segments.join('/')}`, params, methods };
}

/** Todas as rotas, em ordem de caminho. */
export function readRoutes(): RouteFile[] {
  return walk(API_DIR)
    .map((file) => parseRoute(file, readFileSync(file, 'utf8')))
    .sort((a, b) => a.path.localeCompare(b.path));
}
