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
