import { cachedExternal } from '@boramarcar/db';
import { createTestDb, createTestUser } from '@boramarcar/db/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, call, dbMock, sessionMock, testState } from '@/test/api';

vi.mock('@/server/session', () => sessionMock);
vi.mock('@/server/db', () => dbMock);

const decks = await import('../decks/route');
const deck = await import('../decks/[deckId]/route');
const deckCard = await import('../decks/[deckId]/cards/[cardId]/route');
const lines = await import('../decks/[deckId]/lines/route');
const sync = await import('../decks/[deckId]/sync/route');
const exportRoute = await import('../decks/[deckId]/export/route');
const autocomplete = await import('../cards/autocomplete/route');
const proxiesPdf = await import('../decks/[deckId]/proxies/route');
const linePrint = await import('../decks/[deckId]/lines/print/route');
const prints = await import('../cards/prints/route');
const publish = await import('../decks/[deckId]/publish/route');
const collection = await import('../collection/route');

let close: () => Promise<void>;

beforeAll(async () => {
  const testDb = await createTestDb();
  testState.db = testDb.db;
  close = testDb.close;
});
afterAll(() => close());
afterEach(() => vi.unstubAllGlobals());

const scryfall = (name: string, extra: Record<string, unknown> = {}) => ({
  id: `${name.toLowerCase().replace(/\W+/g, '-')}-id`,
  name,
  cmc: 1,
  type_line: 'Artifact',
  color_identity: [],
  ...extra,
});

/** Simula Archidekt e Scryfall. */
function stubExternalApis() {
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith('https://archidekt.com/api/decks/42/')) {
      return Response.json({
        id: 42,
        name: 'Omnath Ramp',
        categories: [{ name: 'Commander', includedInDeck: true }],
        cards: [
          {
            quantity: 1,
            categories: ['Commander'],
            card: { oracleCard: { name: 'Omnath, Locus of Mana' } },
          },
          { quantity: 1, categories: ['Ramp'], card: { oracleCard: { name: 'Sol Ring' } } },
          { quantity: 30, categories: ['Land'], card: { oracleCard: { name: 'Forest' } } },
        ],
      });
    }
    if (url === 'https://api.scryfall.com/cards/collection') {
      const { identifiers } = JSON.parse(String(init?.body)) as { identifiers: { name: string }[] };
      return Response.json({
        data: identifiers
          .filter((i) => i.name !== 'Carta Fantasma')
          .map((i) =>
            i.name === 'Forest'
              ? scryfall('Forest', {
                  type_line: 'Basic Land — Forest',
                  cmc: 0,
                  color_identity: ['G'],
                })
              : i.name.startsWith('Omnath')
                ? scryfall(i.name, {
                    type_line: 'Legendary Creature',
                    mana_cost: '{2}{G}',
                    cmc: 3,
                    color_identity: ['G'],
                  })
                : scryfall(i.name, { oracle_text: '{T}: Add {C}{C}.' }),
          ),
        not_found: identifiers.filter((i) => i.name === 'Carta Fantasma'),
      });
    }
    if (url.startsWith('https://api.scryfall.com/cards/autocomplete')) {
      return Response.json({ data: ['Sol Ring', 'Solemn Simulacrum'] });
    }
    return new Response('not found', { status: 404 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('API v1 — decks', () => {
  it('importa por URL do Archidekt, analisa e marca proxy', async () => {
    const owner = await createTestUser(testState.db!, { name: 'Dono' });
    asUser(owner);
    const fetchMock = stubExternalApis();

    const imported = await call(decks.POST, {
      method: 'POST',
      body: { kind: 'url', url: 'https://archidekt.com/decks/42/omnath' },
    });
    expect(imported.status).toBe(201);
    expect(imported.body!.notFound).toEqual([]);
    const deckId = imported.body!.deck.id as string;

    const detail = await call(deck.GET, { params: { deckId } });
    expect(detail.body!.deck.analysis).toMatchObject({
      totalCards: 32,
      lands: 30,
      commanders: ['Omnath, Locus of Mana'],
    });

    const solRing = detail.body!.deck.entries.find((e: { name: string }) => e.name === 'Sol Ring');
    const patched = await call(deckCard.PATCH, {
      method: 'PATCH',
      params: { deckId, cardId: solRing.id },
      body: { isProxy: true },
    });
    expect(patched.body!.card.isProxy).toBe(true);

    const list = await call(decks.GET);
    expect(list.body!.decks[0]).toMatchObject({ name: 'Omnath Ramp', proxyCount: 1 });
    // Capa (14.2, app): o comandante e as cores, como nas capas do site.
    expect(list.body!.decks[0].cover).toMatchObject({
      names: ['Omnath, Locus of Mana'],
      colorIdentity: ['G'],
    });
    expect(list.body!.decks[0].cover).toHaveProperty('artUri');

    // Segunda importação usa o cache local: Scryfall não é chamado de novo
    fetchMock.mockClear();
    await call(decks.POST, {
      method: 'POST',
      body: { kind: 'text', name: 'Cópia', text: '1 Sol Ring\n30 Forest' },
    });
    expect(fetchMock).not.toHaveBeenCalled();

    const renamed = await call(deck.PATCH, {
      method: 'PATCH',
      params: { deckId },
      body: { name: 'Omnath Brawl', format: 'brawl' },
    });
    expect(renamed.body!.deck).toMatchObject({ name: 'Omnath Brawl', format: 'brawl' });
    expect(
      (await call(deck.PATCH, { method: 'PATCH', params: { deckId }, body: { format: 'xyz' } }))
        .status,
    ).toBe(400);
    const stranger = await createTestUser(testState.db!, { name: 'Outro' });
    asUser(stranger);
    expect(
      (await call(deck.PATCH, { method: 'PATCH', params: { deckId }, body: { name: 'Meu' } }))
        .status,
    ).toBe(403);
    asUser(owner);

    expect((await call(deck.DELETE, { method: 'DELETE', params: { deckId } })).status).toBe(204);
    expect((await call(deck.GET, { params: { deckId } })).status).toBe(404);
  });

  it('informa cartas não encontradas e valida entrada', async () => {
    asUser(await createTestUser(testState.db!));
    stubExternalApis();
    const res = await call(decks.POST, {
      method: 'POST',
      body: { kind: 'text', name: 'Teste', text: '1 Carta Fantasma\n1 Sol Ring' },
    });
    expect(res.status).toBe(201);
    expect(res.body!.notFound).toEqual(['Carta Fantasma']);

    expect(
      (
        await call(decks.POST, {
          method: 'POST',
          body: { kind: 'url', url: 'https://example.com/x' },
        })
      ).status,
    ).toBe(400);
    expect(
      (await call(decks.POST, { method: 'POST', body: { kind: 'text', name: '', text: '' } }))
        .status,
    ).toBe(400);
  });

  it('retorna 502 quando a origem externa falha', async () => {
    asUser(await createTestUser(testState.db!));
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('erro', { status: 500 })),
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const res = await call(decks.POST, {
      method: 'POST',
      body: { kind: 'url', url: 'https://moxfield.com/decks/abc' },
    });
    expect(res.status).toBe(502);
    expect(res.body!.error).toMatchObject({
      code: 'upstream_error',
      details: { source: 'moxfield', status: 500, url: 'https://moxfield.com/decks/abc' },
    });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('importa texto sem nome usando o cabeçalho do formato Arena', async () => {
    asUser(await createTestUser(testState.db!));
    stubExternalApis();
    const res = await call(decks.POST, {
      method: 'POST',
      body: { kind: 'text', text: 'About\nName Do Arena\n\nDeck\n1 Sol Ring' },
    });
    expect(res.status).toBe(201);
    expect(res.body!.deck.name).toBe('Do Arena');
  });

  it('edita cartas (desvincula da origem), exporta, sincroniza e sugere nomes', async () => {
    const owner = await createTestUser(testState.db!, { name: 'Editor' });
    asUser(owner);
    stubExternalApis();
    const imported = await call(decks.POST, {
      method: 'POST',
      body: { kind: 'url', url: 'https://archidekt.com/decks/42/omnath' },
    });
    const deckId = imported.body!.deck.id as string;

    const put = (body: unknown) => call(lines.PUT, { method: 'PUT', params: { deckId }, body });
    expect(
      (await put({ name: 'Forest', board: 'mainboard', quantity: 30, proxies: 4 })).body,
    ).toMatchObject({
      found: true,
    });
    const ghost = await put({
      name: 'Carta Fantasma',
      board: 'sideboard',
      quantity: 1,
      proxies: 0,
    });
    expect(ghost.body).toMatchObject({ found: false, line: { name: 'Carta Fantasma' } });
    expect(
      (await put({ name: 'Sol Ring', board: 'mainboard', quantity: 2, proxies: 3 })).status,
    ).toBe(400);

    const plain = await exportRoute.GET(new Request('http://localhost/'), {
      params: Promise.resolve({ deckId }),
    });
    expect(plain.headers.get('content-type')).toContain('text/plain');
    expect(plain.headers.get('content-disposition')).toBeNull();
    expect(await plain.text()).toContain('30 Forest');
    const exported = await exportRoute.GET(
      new Request(`http://localhost/?format=proxies&download=1`),
      { params: Promise.resolve({ deckId }) },
    );
    expect(exported.headers.get('content-disposition')).toBe(
      'attachment; filename="omnath-ramp.txt"',
    );
    expect(await exported.text()).toBe(
      'Commander\n1 Omnath, Locus of Mana\n\nDeck\n26 Forest\n4 Forest #proxy\n1 Sol Ring\n\nSideboard\n1 Carta Fantasma\n',
    );

    // A lista mudou aqui: o deck saiu do vínculo com o Archidekt (sincronizar desfaria as
    // mudanças). Pela origem não dá mais; colar a lista continua valendo.
    const detail = await call(deck.GET, { params: { deckId } });
    expect(detail.body!.deck.sourceUrl).toBeNull();
    expect(detail.body!.deck.source).toBe('archidekt');
    expect((await call(sync.POST, { method: 'POST', params: { deckId }, body: {} })).status).toBe(
      400,
    );

    // Deck importado e não alterado: continua sincronizando pela origem.
    const untouched = await call(decks.POST, {
      method: 'POST',
      body: { kind: 'url', url: 'https://archidekt.com/decks/42/omnath' },
    });
    const untouchedId = untouched.body!.deck.id as string;
    const synced = await call(sync.POST, {
      method: 'POST',
      params: { deckId: untouchedId },
      body: {},
    });
    expect(synced.status).toBe(200);
    expect((await call(deck.GET, { params: { deckId: untouchedId } })).body!.deck.sourceUrl).toBe(
      'https://archidekt.com/decks/42',
    );

    // Lista colada (ex.: Moxfield bloqueado).
    const pasted = await call(sync.POST, {
      method: 'POST',
      params: { deckId },
      body: { text: 'Commander\n1 Omnath, Locus of Mana\n\nDeck\n10 Forest' },
    });
    // A Carta Fantasma (adicionada aqui) também sai: o deck não sincronizou mais pela origem.
    expect(pasted.body).toMatchObject({ changed: ['Forest'] });
    expect([...pasted.body!.removed].sort()).toEqual(['Carta Fantasma', 'Sol Ring']);

    const outsider = await createTestUser(testState.db!, { name: 'Fora' });
    asUser(outsider);
    expect(
      (await put({ name: 'Forest', board: 'mainboard', quantity: 1, proxies: 0 })).status,
    ).toBe(403);
    expect((await call(sync.POST, { method: 'POST', params: { deckId }, body: {} })).status).toBe(
      403,
    );

    asUser(owner);
    // Impressão de proxies: para qualquer pessoa que veja o deck (sem flag, sem ser admin).
    // Sem nenhuma carta proxy, a folha só de proxies fica vazia (400); a do deck todo sai.
    await put({ name: 'Forest', board: 'mainboard', quantity: 10, proxies: 0 });
    const noProxies = await call(proxiesPdf.GET, { params: { deckId } });
    expect(noProxies.status).toBe(400);
    const allCards = await proxiesPdf.GET(new Request('http://localhost/?which=all&page=letter'), {
      params: Promise.resolve({ deckId }),
    });
    expect(allCards.headers.get('content-type')).toBe('application/pdf');
    expect(allCards.headers.get('content-disposition')).toBe(
      'attachment; filename="proxies-omnath-ramp.pdf"',
    );
    // Gerar o PDF baixa as imagens: limite por pessoa (20 por hora).
    const statuses: number[] = [];
    for (let i = 0; i < 19; i += 1) {
      statuses.push((await call(proxiesPdf.GET, { params: { deckId } })).status);
    }
    expect(statuses.slice(0, 18).every((s) => s === 400)).toBe(true);
    expect(statuses[18]).toBe(429);
    const suggestions = await call(autocomplete.GET, { path: '/?q=sol' });
    expect(suggestions.body).toEqual({ names: ['Sol Ring', 'Solemn Simulacrum'], printed: {} });
    expect((await call(autocomplete.GET, { path: '/?q=s' })).body).toEqual({
      names: [],
      printed: {},
    });
    // Nome em português: o autocomplete em inglês não acha; a busca com lang:pt acha.
    const base = vi.mocked(fetch);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = decodeURIComponent(String(input));
        if (url.startsWith('https://api.scryfall.com/cards/autocomplete')) {
          return Response.json({ data: [] });
        }
        if (url.includes('q=lang:pt anel solar')) {
          return Response.json({ data: [{ name: 'Sol Ring', printed_name: 'Anel Solar' }] });
        }
        return base(input, init);
      }),
    );
    expect((await call(autocomplete.GET, { path: '/?q=anel%20solar' })).body).toEqual({
      names: ['Sol Ring'],
      printed: { 'Sol Ring': 'Anel Solar' },
    });
  });

  it('lista edições e troca a edição de cópias de uma carta', async () => {
    const owner = await createTestUser(testState.db!, { name: 'Edições API' });
    asUser(owner);
    stubExternalApis();
    const imported = await call(decks.POST, {
      method: 'POST',
      body: { kind: 'text', name: 'Prints', text: '3 Sol Ring' },
    });
    const deckId = imported.body!.deck.id as string;
    const alpha = scryfall('Sol Ring', {
      id: 'sol-lea',
      set: 'lea',
      set_name: 'Limited Edition Alpha',
      collector_number: '270',
    });
    const base = vi.mocked(fetch);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.startsWith('https://api.scryfall.com/cards/search')) {
          return Response.json({ data: [alpha] });
        }
        if (url === 'https://api.scryfall.com/cards/sol-lea') return Response.json(alpha);
        if (url === 'https://api.scryfall.com/cards/nope') return new Response('', { status: 404 });
        return base(input, init);
      }),
    );

    const list = await call(prints.GET, { path: '/?name=Sol%20Ring' });
    expect(list.body).toEqual({
      prints: [
        {
          scryfallId: 'sol-lea',
          name: 'Sol Ring',
          setCode: 'lea',
          setName: 'Limited Edition Alpha',
          collectorNumber: '270',
          imageUri: null,
          priceUsd: null,
          priceUsdFoil: null,
          artist: null,
          lang: 'en',
        },
      ],
    });
    // Iguais para todos: CDN da Vercel e cache no banco (a 2ª busca não vai ao Scryfall).
    expect(list.headers.get('Cache-Control')).toContain('s-maxage=86400');
    const searches = () =>
      vi.mocked(fetch).mock.calls.filter(([u]) => String(u).includes('/cards/search')).length;
    const before = searches();
    expect((await call(prints.GET, { path: '/?name=sol%20ring' })).body).toEqual(list.body);
    expect(searches()).toBe(before);
    // Lista já guardada com uma impressão repetida (fronteira de página do Scryfall): sai limpa.
    const { printsCacheKey } = await import('@/server/deck-import');
    const dup = list.body!.prints[0];
    // `now` no futuro força a recarga e grava a lista repetida no cache.
    await cachedExternal(
      testState.db!,
      printsCacheKey('Sol Ring'),
      7 * 24 * 60 * 60 * 1000,
      async () => [dup, dup],
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    );
    expect((await call(prints.GET, { path: '/?name=Sol%20Ring' })).body).toEqual(list.body);

    const move = (body: Record<string, unknown>) =>
      call(linePrint.POST, {
        method: 'POST',
        params: { deckId },
        body: { name: 'Sol Ring', board: 'mainboard', fromScryfallId: 'sol-ring-id', ...body },
      });
    expect((await move({ toScryfallId: 'sol-lea', quantity: 1 })).status).toBe(200);
    expect((await move({ toScryfallId: 'nope', quantity: 1 })).status).toBe(404);
    expect((await move({ toScryfallId: 'sol-lea', quantity: 0 })).status).toBe(400);

    const detail = await call(deck.GET, { params: { deckId } });
    expect(
      detail.body!.deck.lines.map((l: { scryfallId: string; quantity: number }) => [
        l.scryfallId,
        l.quantity,
      ]),
    ).toEqual(
      expect.arrayContaining([
        ['sol-ring-id', 2],
        ['sol-lea', 1],
      ]),
    );
    const text = await exportRoute.GET(new Request('http://localhost/'), {
      params: Promise.resolve({ deckId }),
    });
    expect(await text.text()).toContain('1 Sol Ring (LEA) 270');

    // Mudar a quantidade de uma edição não mexe na outra.
    await call(lines.PUT, {
      method: 'PUT',
      params: { deckId },
      body: {
        name: 'Sol Ring',
        board: 'mainboard',
        quantity: 0,
        proxies: 0,
        scryfallId: 'sol-ring-id',
      },
    });
    const after = await call(deck.GET, { params: { deckId } });
    expect(after.body!.deck.lines.map((l: { scryfallId: string }) => l.scryfallId)).toEqual([
      'sol-lea',
    ]);

    // "Adicionar carta": as cópias novas entram na edição padrão, numa pilha separada da LEA
    // (antes somavam na primeira edição encontrada e não dava para separar).
    const add = (body: Record<string, unknown>) =>
      call(lines.POST, {
        method: 'POST',
        params: { deckId },
        body: { name: 'Sol Ring', board: 'mainboard', quantity: 2, proxies: 0, ...body },
      });
    expect((await add({})).body).toMatchObject({
      found: true,
      line: { scryfallId: 'sol-ring-id' },
    });
    expect((await add({ quantity: 1, proxies: 1 })).status).toBe(200);
    expect((await add({ quantity: 0 })).status).toBe(400);
    const added = await call(deck.GET, { params: { deckId } });
    expect(
      added
        .body!.deck.lines.map((l: { scryfallId: string; quantity: number; proxies: number }) => [
          l.scryfallId,
          l.quantity,
          l.proxies,
        ])
        .sort(),
    ).toEqual([
      ['sol-lea', 1, 0],
      ['sol-ring-id', 3, 1],
    ]);

    // Scryfall fora do ar: usa a carta do cache.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('erro', { status: 500 })),
    );
    expect((await add({ quantity: 1 })).body).toMatchObject({ found: true });
  });

  it('cria deck do zero como rascunho e publica depois (11.1 e 11.2)', async () => {
    const owner = await createTestUser(testState.db!, { name: 'Construtora' });
    asUser(owner);
    const created = await call(decks.POST, {
      method: 'POST',
      body: { kind: 'empty', name: 'Ideia nova', format: 'pauper', draft: true },
    });
    expect(created.status).toBe(201);
    expect(created.body!.deck).toMatchObject({
      name: 'Ideia nova',
      format: 'pauper',
      status: 'draft',
    });
    // Todos os formatos têm rascunho; só os com comandante (Commander, Brawl…) aceitam comandante.
    const noCommander = await call(decks.POST, {
      method: 'POST',
      body: { kind: 'empty', name: 'X', format: 'pauper', commander: 'Sol Ring', draft: true },
    });
    expect(noCommander.status).toBe(400);
    const deckId = created.body!.deck.id as string;
    await call(lines.PUT, {
      method: 'PUT',
      params: { deckId },
      body: { name: 'Forest', board: 'mainboard', quantity: 4, proxies: 0 },
    });
    expect((await call(collection.GET)).body!.cards).toEqual([]);
    const published = await call(publish.POST, { method: 'POST', params: { deckId } });
    expect(published.status).toBe(200);
    expect(published.body!.deck.status).toBe('published');
    expect((await call(collection.GET)).body!.cards.map((c: { name: string }) => c.name)).toEqual([
      'Forest',
    ]);
    const list = await call(decks.GET);
    expect(list.body!.decks.find((d: { id: string }) => d.id === deckId).status).toBe('published');
  });

  it('limita importações por pessoa (429 com Retry-After)', async () => {
    const owner = await createTestUser(testState.db!, { name: 'Muitas importações' });
    asUser(owner);
    stubExternalApis();
    const importText = () =>
      call(decks.POST, { method: 'POST', body: { kind: 'text', name: 'X', text: '1 Sol Ring' } });
    for (let i = 0; i < 10; i += 1) expect((await importText()).status).toBe(201);
    const blocked = await importText();
    expect(blocked.status).toBe(429);
    expect(blocked.body!.error.code).toBe('rate_limited');
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);
    // O limite é por pessoa.
    asUser(await createTestUser(testState.db!, { name: 'Outra pessoa' }));
    expect((await importText()).status).toBe(201);
  });
});
