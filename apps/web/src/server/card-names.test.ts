import { createTestDb } from '@boramarcar/db/testing';
import { getCardNamesCursor, lookupCardNames, type Database } from '@boramarcar/db';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { resolveListNames, syncCardNames } from './card-names';

vi.mock('server-only', () => ({}));

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const ENGLISH: Record<string, string> = { 'Sol Ring': 'sol', 'Baron Sengir': 'baron' };
const PRINTED: Record<string, string> = {
  'Anel Solar': 'Sol Ring',
  'Barão Sengir': 'Baron Sengir',
};
const raw = (name: string) => ({
  id: ENGLISH[name],
  name,
  cmc: 1,
  type_line: 'Artifact',
  color_identity: [],
  set: 'tst',
  collector_number: '1',
});

/** Scryfall de mentira: coleção pelo nome em inglês; busca impressa pelo nome em português. */
function fakeScryfall() {
  const calls: string[] = [];
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push(url);
    if (url.includes('/cards/collection')) {
      const { identifiers } = JSON.parse(String(init?.body)) as {
        identifiers: { name?: string }[];
      };
      const data = identifiers.filter((i) => i.name && ENGLISH[i.name]).map((i) => raw(i.name!));
      const not_found = identifiers.filter((i) => !i.name || !ENGLISH[i.name]);
      return Response.json({ data, not_found });
    }
    if (url.includes('/cards/search')) {
      const q = decodeURIComponent(new URL(url).searchParams.get('q') ?? '');
      const data = Object.entries(PRINTED)
        .filter(([printed]) =>
          q
            .replace('lang:pt ', '')
            .toLowerCase()
            .split(' ')
            .every((w) =>
              printed
                .normalize('NFD')
                .replace(/\p{M}/gu, '')
                .toLowerCase()
                .includes(w.normalize('NFD').replace(/\p{M}/gu, '')),
            ),
        )
        .map(([printed_name, name]) => ({ name, printed_name }));
      return data.length
        ? Response.json({ data, has_more: false })
        : new Response('', { status: 404 });
    }
    throw new Error(`inesperado: ${url}`);
  });
  return { fetchFn, calls };
}

describe('nomes em português nas listas', () => {
  it('aprende o nome impresso (mesmo sem acento) e na lista seguinte nem busca de novo', async () => {
    const first = fakeScryfall();
    const result = await resolveListNames(
      db,
      [{ name: 'Anel Solar' }, { name: 'Barao Sengir' }, { name: 'Carta Inventada' }],
      first.fetchFn,
    );
    expect(result.entries.map((e) => e.name)).toEqual([
      'Sol Ring',
      'Baron Sengir',
      'Carta Inventada',
    ]);
    expect(result.cards.map((c) => c.name).sort()).toEqual(['Baron Sengir', 'Sol Ring']);
    expect(result.notFound).toEqual(['Carta Inventada']);
    expect(Object.fromEntries(await lookupCardNames(db, ['ANEL SOLAR']))).toEqual({
      'ANEL SOLAR': 'Sol Ring',
    });

    const second = fakeScryfall();
    const again = await resolveListNames(db, [{ name: 'Anel Solar' }], second.fetchFn);
    expect(again.entries[0]!.name).toBe('Sol Ring');
    expect(second.calls.some((u) => u.includes('/cards/search'))).toBe(false);
  });
});

describe('edição em português para quem escreveu em português', () => {
  /** Coleção pelo nome em inglês (com oracle_id) e a busca das impressões em português. */
  function scryfallWithPrints({ fail = false } = {}) {
    const calls: string[] = [];
    const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('/cards/collection')) {
        const { identifiers } = JSON.parse(String(init?.body)) as {
          identifiers: { name?: string }[];
        };
        return Response.json({
          data: identifiers
            .filter((i) => i.name === 'Sol Ring')
            .map(() => ({ ...raw('Sol Ring'), oracle_id: 'o-sol', prices: { usd: '1.50' } })),
          not_found: [],
        });
      }
      if (url.includes('/cards/search') && url.includes('oracleid')) {
        if (fail) return new Response('', { status: 503 });
        return Response.json({
          data: [
            {
              ...raw('Sol Ring'),
              id: 'sol-pt',
              oracle_id: 'o-sol',
              lang: 'pt',
              set: 'ptc',
              collector_number: '9',
            },
          ],
          has_more: false,
        });
      }
      throw new Error(`inesperado: ${url}`);
    });
    return { fetchFn, calls };
  }

  it('"Anel Solar" fica na edição em português; "Sol Ring" (em inglês) fica na de inglês', async () => {
    const { fetchFn } = scryfallWithPrints();
    const result = await resolveListNames(
      db,
      [{ name: 'Anel Solar' }, { name: 'Sol Ring' }],
      fetchFn,
    );
    expect(result.entries[0]).toMatchObject({
      name: 'Sol Ring',
      scryfallId: 'sol-pt',
      setCode: 'ptc',
      collectorNumber: '9',
    });
    expect(result.entries[1]).not.toHaveProperty('scryfallId');
    const pt = result.cards.find((c) => c.scryfallId === 'sol-pt');
    expect(pt?.lang).toBe('pt');
    // A em inglês vai junto (o preço da em português vem dela ao gravar).
    expect(result.cards.some((c) => c.scryfallId === 'sol' && c.priceUsd === '1.50')).toBe(true);
  });

  it('se o Scryfall falhar na busca em português, fica a edição em inglês', async () => {
    const { fetchFn } = scryfallWithPrints({ fail: true });
    const result = await resolveListNames(db, [{ name: 'Anel Solar' }], fetchFn);
    expect(result.entries[0]!.name).toBe('Sol Ring');
    expect(result.entries[0]).not.toHaveProperty('scryfallId');
    expect(result.notFound).toEqual([]);
  });
});

describe('preenchimento do dicionário pelo cron', () => {
  const pageFetch = (pages: number) =>
    vi.fn(async (input: RequestInfo | URL) => {
      const page = Number(new URL(String(input)).searchParams.get('page'));
      return Response.json({
        has_more: page < pages,
        data: [{ name: `Card ${page}`, printed_name: `Carta ${page}` }],
      });
    });

  it('para no limite de páginas, guarda onde parou e continua dali', async () => {
    const fetchFn = pageFetch(3);
    expect(await syncCardNames(db, { fetchFn, maxPages: 2, delayMs: 0 })).toEqual({
      pages: 2,
      names: 2,
      completed: false,
    });
    expect((await getCardNamesCursor(db)).page).toBe(3);
    const done = await syncCardNames(db, { fetchFn, maxPages: 2, delayMs: 0 });
    expect(done).toMatchObject({ completed: true, pages: 1 });
    expect(await syncCardNames(db, { fetchFn, delayMs: 0 })).toMatchObject({ skipped: true });
    expect((await lookupCardNames(db, ['Carta 3'])).get('Carta 3')).toBe('Card 3');
  });
});
