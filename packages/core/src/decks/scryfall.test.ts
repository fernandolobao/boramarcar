import { describe, expect, it, vi } from 'vitest';
import { attachCardData, fetchScryfallCollection, mapScryfallCard } from './scryfall';

const scryCard = (name: string, extra: Record<string, unknown> = {}) => ({
  id: `${name}-id`,
  name,
  cmc: 1,
  type_line: 'Artifact',
  color_identity: [],
  ...extra,
});

describe('mapScryfallCard', () => {
  it('Bracket Arcana: poder, resistência e palavras-chave (de duas faces, os da frente)', () => {
    const angel = mapScryfallCard({
      id: 'serra',
      name: 'Serra Angel',
      cmc: 5,
      type_line: 'Creature — Angel',
      color_identity: ['W'],
      power: '4',
      toughness: '4',
      keywords: ['Flying', 'Vigilance'],
    });
    expect(angel).toMatchObject({ power: '4', toughness: '4', keywords: ['Flying', 'Vigilance'] });
    const flip = mapScryfallCard({
      id: 'delver',
      name: 'Delver of Secrets // Insectile Aberration',
      cmc: 1,
      color_identity: ['U'],
      keywords: ['Transform', 'Flying'],
      card_faces: [
        {
          name: 'Delver of Secrets',
          type_line: 'Creature — Human Wizard',
          power: '1',
          toughness: '1',
        },
        {
          name: 'Insectile Aberration',
          type_line: 'Creature — Human Insect',
          power: '3',
          toughness: '2',
        },
      ],
    });
    expect(flip).toMatchObject({ power: '1', toughness: '1' });
    // Sem criatura: sem poder; palavras-chave vazias.
    expect(
      mapScryfallCard({ id: 'x', name: 'Sol Ring', cmc: 1, color_identity: [] }),
    ).toMatchObject({
      power: null,
      toughness: null,
      keywords: [],
    });
  });

  it('usa a face da frente em cartas dupla face', () => {
    const card = mapScryfallCard({
      id: 'x',
      name: 'Front // Back',
      cmc: 2,
      type_line: '',
      color_identity: ['U'],
      card_faces: [
        {
          mana_cost: '{1}{U}',
          type_line: 'Creature — Human',
          oracle_text: 'Draw a card.',
          image_uris: { normal: 'img' },
        },
        { oracle_text: 'Back text' },
      ],
    });
    expect(card).toMatchObject({
      manaCost: '{1}{U}',
      typeLine: 'Creature — Human',
      oracleText: 'Draw a card.\n//\nBack text',
      imageUri: 'img',
      colorIdentity: ['U'],
    });
  });
});

describe('mapScryfallCard: faces (aventura)', () => {
  it('guarda custo, tipo, texto, poder e resistência de cada face; carta de uma face só guarda []', () => {
    const giant = mapScryfallCard({
      id: 'g',
      name: 'Beanstalk Giant // Fertile Footsteps',
      cmc: 7,
      type_line: 'Creature — Giant // Sorcery — Adventure',
      color_identity: ['G'],
      card_faces: [
        {
          name: 'Beanstalk Giant',
          mana_cost: '{6}{G}',
          type_line: 'Creature — Giant',
          oracle_text:
            "Beanstalk Giant's power and toughness are each equal to the number of lands you control.",
          power: '*',
          toughness: '*',
        },
        {
          name: 'Fertile Footsteps',
          mana_cost: '{2}{G}',
          type_line: 'Sorcery — Adventure',
          oracle_text:
            'Search your library for a basic land card, put it onto the battlefield, then shuffle.',
        },
      ],
    });
    expect(giant.faces).toEqual([
      {
        name: 'Beanstalk Giant',
        manaCost: '{6}{G}',
        typeLine: 'Creature — Giant',
        oracleText:
          "Beanstalk Giant's power and toughness are each equal to the number of lands you control.",
        power: '*',
        toughness: '*',
      },
      {
        name: 'Fertile Footsteps',
        manaCost: '{2}{G}',
        typeLine: 'Sorcery — Adventure',
        oracleText:
          'Search your library for a basic land card, put it onto the battlefield, then shuffle.',
        power: null,
        toughness: null,
      },
    ]);
    const single = mapScryfallCard({
      id: 's',
      name: 'Sol Ring',
      cmc: 1,
      type_line: 'Artifact',
      color_identity: [],
    });
    expect(single.faces).toEqual([]);
  });
});

describe('fetchScryfallCollection', () => {
  it('divide em lotes de 75, deduplica e coleta não encontradas', async () => {
    const entries = Array.from({ length: 80 }, (_, i) => ({ name: `Card ${i}` }));
    entries.push({ name: 'card 0' }); // duplicada (case-insensitive)
    const fetchFn = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { identifiers: { name: string }[] };
      return new Response(
        JSON.stringify({
          data: body.identifiers.slice(1).map((i) => scryCard(i.name)),
          not_found: [body.identifiers[0]],
        }),
      );
    });
    const result = await fetchScryfallCollection(entries, { fetch: fetchFn, delayMs: 0 });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(result.cards).toHaveLength(78);
    expect(result.notFound).toEqual(['Card 0', 'Card 75']);
    const headers = fetchFn.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers['User-Agent']).toMatch(/ArcanaKin/);
  });

  it('propaga erro HTTP', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response('{}', { status: 500 }));
    await expect(
      fetchScryfallCollection([{ name: 'x' }], { fetch: fetchFn }),
    ).rejects.toMatchObject({
      code: 'upstream_error',
    });
  });
});

describe('attachCardData', () => {
  it('associa por id, nome e face da frente', () => {
    const cards = [
      mapScryfallCard(scryCard('Sol Ring')),
      mapScryfallCard(scryCard('Delver of Secrets // Insectile Aberration')),
    ];
    const result = attachCardData(
      [
        { name: 'Qualquer', scryfallId: 'Sol Ring-id' },
        { name: 'delver of secrets' },
        { name: 'Inexistente' },
      ],
      cards,
    );
    expect(result.map((r) => r.card?.name ?? null)).toEqual([
      'Sol Ring',
      'Delver of Secrets // Insectile Aberration',
      null,
    ]);
  });
});

describe('fetchScryfallNamesInIdentity (11.5)', () => {
  it('busca nomes só dentro da identidade, mais jogadas primeiro, e ignora sintaxe digitada', async () => {
    const { fetchScryfallNamesInIdentity, identityQuery } = await import('./scryfall');
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({ data: [{ name: 'Llanowar Elves' }, { name: 'Elvish Mystic' }] }),
    );
    expect(await fetchScryfallNamesInIdentity('elv (x)', ['G'], { fetch: fetchMock })).toEqual([
      'Llanowar Elves',
      'Elvish Mystic',
    ]);
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.searchParams.get('q')).toBe('elv x id<=g');
    expect(url.searchParams.get('order')).toBe('edhrec');
    expect(identityQuery([])).toBe('id:c');
    expect(identityQuery(['W', 'U'])).toBe('id<=wu');
    // Nada encontrado (404 do Scryfall) é lista vazia; menos de 2 letras, nem consulta.
    expect(
      await fetchScryfallNamesInIdentity('zzz', ['G'], {
        fetch: async () => new Response('{}', { status: 404 }),
      }),
    ).toEqual([]);
    expect(await fetchScryfallNamesInIdentity('e', ['G'], { fetch: fetchMock })).toEqual([]);
  });
});

describe('fetchScryfallAutocomplete', () => {
  it('consulta o autocomplete e ignora buscas curtas', async () => {
    const { fetchScryfallAutocomplete } = await import('./scryfall');
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({ object: 'catalog', data: ['Sol Ring', 'Solemn Simulacrum'] }),
    );
    expect(await fetchScryfallAutocomplete('sol r', { fetch: fetchMock })).toEqual([
      'Sol Ring',
      'Solemn Simulacrum',
    ]);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      'https://api.scryfall.com/cards/autocomplete?q=sol%20r',
    );
    expect(await fetchScryfallAutocomplete(' s ', { fetch: fetchMock })).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await expect(
      fetchScryfallAutocomplete('sol', { fetch: async () => new Response('x', { status: 503 }) }),
    ).rejects.toMatchObject({ code: 'upstream_error' });
  });

  it('acha cartas pelo nome impresso em português', async () => {
    const { fetchScryfallPrintedNames } = await import('./scryfall');
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({
        data: [
          { name: 'Sol Ring', printed_name: 'Anel Solar', lang: 'pt' },
          { name: 'Sol Ring', printed_name: 'Anel Solar', lang: 'pt' },
          { name: 'Lightning Bolt', lang: 'pt' },
        ],
      }),
    );
    expect(await fetchScryfallPrintedNames('anel "sol" (x)', { fetch: fetchMock })).toEqual([
      { name: 'Sol Ring', printedName: 'Anel Solar' },
    ]);
    const url = decodeURIComponent(fetchMock.mock.calls[0]![0]);
    expect(url).toContain('q=lang:pt anel sol x&include_multilingual=true');
    // Curto demais, só sintaxe, ou sem resultados (404): lista vazia.
    expect(await fetchScryfallPrintedNames('an', { fetch: fetchMock })).toEqual([]);
    expect(await fetchScryfallPrintedNames('"()"', { fetch: fetchMock })).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
      await fetchScryfallPrintedNames('xyzw', {
        fetch: async () => new Response('', { status: 404 }),
      }),
    ).toEqual([]);
  });

  it('acha cartas de duas faces pelo nome em português (o nome fica nas faces)', async () => {
    const { fetchScryfallPrintedNames } = await import('./scryfall');
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({
        data: [
          {
            name: "Idol of the Deep King // Sovereign's Macuahuitl",
            lang: 'pt',
            card_faces: [
              { name: 'Idol of the Deep King', printed_name: 'Ídolo do Rei das Profundezas' },
              { name: "Sovereign's Macuahuitl", printed_name: 'Macuahuitl do Soberano' },
            ],
          },
        ],
      }),
    );
    expect(await fetchScryfallPrintedNames('ídolo do rei', { fetch: fetchMock })).toEqual([
      {
        name: "Idol of the Deep King // Sovereign's Macuahuitl",
        printedName: 'Ídolo do Rei das Profundezas // Macuahuitl do Soberano',
      },
    ]);
  });

  it('busca cartas e trata "sem resultados"', async () => {
    const { fetchScryfallSearch } = await import('./scryfall');
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({
        data: [scryCard('Arcane Signet', { produced_mana: ['C'], game_changer: false })],
      }),
    );
    const found = await fetchScryfallSearch('otag:ramp id<=g', { fetch: fetchMock });
    expect(found.map((c) => [c.name, c.producedMana])).toEqual([['Arcane Signet', ['C']]]);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      'https://api.scryfall.com/cards/search?q=otag%3Aramp%20id%3C%3Dg&order=edhrec&unique=cards',
    );
    expect(
      await fetchScryfallSearch('x', { fetch: async () => new Response('{}', { status: 404 }) }),
    ).toEqual([]);
  });

  it('busca por edição + número e, se não existir, pelo nome', async () => {
    const bodies: unknown[] = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { identifiers: Record<string, string>[] };
      bodies.push(body.identifiers);
      if (bodies.length === 1) {
        return Response.json({
          data: [
            scryCard('Sol Ring', {
              id: 'cmm-sol',
              set: 'cmm',
              set_name: 'Commander Masters',
              collector_number: '400',
            }),
          ],
          not_found: [{ set: 'xyz', collector_number: '1' }],
        });
      }
      return Response.json({ data: [scryCard('Arcane Signet', { id: 'signet' })], not_found: [] });
    });
    const result = await fetchScryfallCollection(
      [
        { name: 'Sol Ring', setCode: 'CMM', collectorNumber: '400' },
        { name: 'Arcane Signet', setCode: 'xyz', collectorNumber: '1' },
      ],
      { fetch: fetchMock, delayMs: 0 },
    );
    expect(bodies).toEqual([
      [
        { set: 'cmm', collector_number: '400' },
        { set: 'xyz', collector_number: '1' },
      ],
      [{ name: 'Arcane Signet' }],
    ]);
    expect(result.notFound).toEqual([]);
    expect(result.cards[0]).toMatchObject({
      setCode: 'cmm',
      setName: 'Commander Masters',
      collectorNumber: '400',
    });
    const linked = attachCardData(
      [{ name: 'Sol Ring', setCode: 'cmm', collectorNumber: '400' }, { name: 'Sol Ring' }],
      [mapScryfallCard(scryCard('Sol Ring', { id: 'other' })), ...result.cards],
    );
    expect(linked.map((l) => l.card?.scryfallId)).toEqual(['cmm-sol', 'cmm-sol']);
  });

  it('lista as impressões de uma carta', async () => {
    const { fetchScryfallPrints } = await import('./scryfall');
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({
        data: [
          scryCard('Sol Ring', {
            id: 'a',
            set: 'cmm',
            set_name: 'Commander Masters',
            collector_number: '400',
            prices: { usd: '1.50', usd_foil: '4.20' },
          }),
        ],
      }),
    );
    expect(await fetchScryfallPrints('Sol Ring', { fetch: fetchMock })).toEqual([
      {
        scryfallId: 'a',
        name: 'Sol Ring',
        setCode: 'cmm',
        setName: 'Commander Masters',
        collectorNumber: '400',
        imageUri: null,
        priceUsd: '1.50',
        priceUsdFoil: '4.20',
        artist: null,
        lang: 'en',
      },
    ]);
    // Inglês e português (quem tem a carta em português escolhe essa edição).
    const url = decodeURIComponent(fetchMock.mock.calls[0]![0]);
    expect(url).toContain('!"Sol Ring" game:paper (lang:en or lang:pt)&unique=prints');
    expect(url).toContain('include_multilingual=true');
  });

  it('busca uma impressão em português por carta, em lote, pelo oracle_id', async () => {
    const { fetchScryfallPrintsInLang } = await import('./scryfall');
    const ids = Array.from({ length: 20 }, (_, i) => `o${i}`);
    const fetchMock = vi.fn(async (url: string) => {
      const q = new URL(url).searchParams.get('q') ?? '';
      const asked = [...q.matchAll(/oracleid:(o\d+)/g)].map((m) => m[1]!);
      return Response.json({
        data: asked
          .filter((id) => id !== 'o3')
          .map((id) => scryCard(`Card ${id}`, { id: `pt-${id}`, oracle_id: id, lang: 'pt' })),
      });
    });
    const found = await fetchScryfallPrintsInLang(ids, 'pt', { fetch: fetchMock, delayMs: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(decodeURIComponent(fetchMock.mock.calls[0]![0])).toContain(
      'lang:pt game:paper (oracleid:o0 or',
    );
    expect(found.size).toBe(19);
    expect(found.get('o5')?.scryfallId).toBe('pt-o5');
    expect(found.get('o5')?.lang).toBe('pt');
    expect(found.has('o3')).toBe(false);
  });

  it('não repete uma impressão que veio em duas páginas e traz o ilustrador', async () => {
    const { fetchScryfallPrints } = await import('./scryfall');
    // A fronteira entre páginas do Scryfall pode se mover entre um pedido e outro (empates na
    // data de lançamento, índice atualizado): a mesma carta chega no fim de uma e no começo da outra.
    const fetchMock = vi.fn(async (url: string) => {
      const page = Number(new URL(url).searchParams.get('page') ?? '1');
      const data =
        page === 1
          ? [
              scryCard('Mountain', {
                id: 'ltr-279',
                collector_number: '279',
                artist: 'Sarah Finnigan',
              }),
              scryCard('Mountain', { id: 'ltr-268', collector_number: '268' }),
            ]
          : [
              scryCard('Mountain', { id: 'ltr-268', collector_number: '268' }),
              scryCard('Mountain', {
                id: 'lea-mtn',
                collector_number: '291',
                artist: 'Douglas Shuler',
              }),
            ];
      return Response.json({
        data,
        has_more: page < 2,
        next_page: `https://api.scryfall.com/cards/search?q=x&page=${page + 1}`,
      });
    });
    const prints = await fetchScryfallPrints('Mountain', {
      fetch: fetchMock as unknown as typeof fetch,
      delayMs: 0,
    });
    expect(prints.map((p) => p.scryfallId)).toEqual(['ltr-279', 'ltr-268', 'lea-mtn']);
    expect(prints.map((p) => p.artist)).toEqual(['Sarah Finnigan', null, 'Douglas Shuler']);
  });

  it('segue as próximas páginas das impressões (terrenos básicos têm mais de mil)', async () => {
    const { fetchScryfallPrints, MAX_PRINT_PAGES } = await import('./scryfall');
    let calls = 0;
    const fetchMock = vi.fn(async (url: string) => {
      calls++;
      const page = Number(new URL(url).searchParams.get('page') ?? '1');
      return Response.json({
        data: [
          scryCard('Island', {
            id: `i${page}`,
            set: page === 3 ? 'pca' : 'x',
            collector_number: '137',
          }),
        ],
        has_more: page < 3,
        next_page: `https://api.scryfall.com/cards/search?q=x&page=${page + 1}`,
      });
    });
    const prints = await fetchScryfallPrints('Island', {
      fetch: fetchMock as unknown as typeof fetch,
      delayMs: 0,
    });
    expect(prints.map((p) => p.scryfallId)).toEqual(['i1', 'i2', 'i3']);
    expect(prints[2]).toMatchObject({ setCode: 'pca', collectorNumber: '137' });
    expect(calls).toBe(3);

    // Limite de páginas, e erro numa página do meio devolve o que já veio.
    const endless = vi.fn(async () =>
      Response.json({ data: [scryCard('Island')], has_more: true, next_page: 'https://x/next' }),
    );
    await fetchScryfallPrints('Island', { fetch: endless as unknown as typeof fetch, delayMs: 0 });
    expect(endless).toHaveBeenCalledTimes(MAX_PRINT_PAGES);
    let n = 0;
    const flaky = vi.fn(async () =>
      n++ === 0
        ? Response.json({ data: [scryCard('Island')], has_more: true, next_page: 'https://x/2' })
        : new Response('', { status: 500 }),
    );
    expect(
      await fetchScryfallPrints('Island', { fetch: flaky as unknown as typeof fetch, delayMs: 0 }),
    ).toHaveLength(1);
  });

  it('guarda o verso de cartas de duas faces (e não de cartas divididas)', () => {
    const dfc = mapScryfallCard(
      scryCard('Delver of Secrets // Insectile Aberration', {
        card_faces: [
          { name: 'Delver of Secrets', image_uris: { normal: 'https://x/front.jpg' } },
          { name: 'Insectile Aberration', image_uris: { normal: 'https://x/back.jpg' } },
        ],
      }),
    );
    expect(dfc).toMatchObject({
      imageUri: 'https://x/front.jpg',
      backImageUri: 'https://x/back.jpg',
      backName: 'Insectile Aberration',
    });
    const split = mapScryfallCard(
      scryCard('Fire // Ice', {
        image_uris: { normal: 'https://x/split.jpg' },
        card_faces: [{ name: 'Fire' }, { name: 'Ice' }],
      }),
    );
    expect(split).toMatchObject({ imageUri: 'https://x/split.jpg', backImageUri: null });
  });
});

describe('buscas da leitura pela câmera', () => {
  const card = (extra: Record<string, unknown> = {}) => ({
    id: 'x1',
    name: 'Thousand Moons Infantry',
    cmc: 3,
    type_line: 'Creature — Human Soldier',
    color_identity: ['W'],
    set: 'lci',
    collector_number: '38',
    ...extra,
  });

  it('nome aproximado: acha, e 404 vira null', async () => {
    const { fetchScryfallFuzzy } = await import('./scryfall');
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json(card({ name: 'Doomwake Giant' })),
    );
    expect((await fetchScryfallFuzzy('Doomwake Gian', { fetch: fetchMock }))?.name).toBe(
      'Doomwake Giant',
    );
    expect(fetchMock.mock.calls[0]![0]).toBe(
      'https://api.scryfall.com/cards/named?fuzzy=Doomwake%20Gian',
    );
    expect(
      await fetchScryfallFuzzy('zzz', { fetch: async () => new Response('{}', { status: 404 }) }),
    ).toBeNull();
  });

  it('edição + número na língua impressa, com o nome impresso; sem a língua, a de inglês', async () => {
    const { fetchScryfallBySetNumber } = await import('./scryfall');
    const fetchMock = vi.fn(async (url: string) =>
      url.endsWith('/pt')
        ? new Response('{}', { status: 404 })
        : Response.json(card({ printed_name: undefined })),
    );
    const r = await fetchScryfallBySetNumber(
      { set: 'LCI', number: '38', lang: 'pt' },
      { fetch: fetchMock },
    );
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      'https://api.scryfall.com/cards/lci/38/pt',
      'https://api.scryfall.com/cards/lci/38',
    ]);
    expect(r).toMatchObject({ card: { name: 'Thousand Moons Infantry' }, printedName: null });
    const pt = await fetchScryfallBySetNumber(
      { set: 'lci', number: '38', lang: 'pt' },
      { fetch: async () => Response.json(card({ printed_name: 'Infantaria dos Mil Luas' })) },
    );
    expect(pt?.printedName).toBe('Infantaria dos Mil Luas');
  });
});

describe('cartas de duas faces na coleção do Scryfall', () => {
  it('pede pela primeira face (o Scryfall não acha "Frente // Verso") e devolve o nome como veio', async () => {
    const asked: unknown[] = [];
    const fetchFn = vi.fn(async (_url: string, init?: RequestInit) => {
      const { identifiers } = JSON.parse(String(init?.body)) as {
        identifiers: { name: string }[];
      };
      asked.push(...identifiers);
      return Response.json({
        data: identifiers
          .filter((i) => i.name === 'Monster Manual')
          .map(() => ({
            id: 'mm',
            name: 'Monster Manual // Zoological Study',
            cmc: 4,
            type_line: 'Artifact // Sorcery — Adventure',
            color_identity: ['G'],
            set: 'afr',
            collector_number: '1',
          })),
        not_found: identifiers.filter((i) => i.name !== 'Monster Manual'),
      });
    });
    const result = await fetchScryfallCollection(
      [{ name: 'Monster Manual // Zoological Study' }, { name: 'Carta Inventada // Outra Face' }],
      { fetch: fetchFn, delayMs: 0 },
    );
    expect(asked).toEqual([{ name: 'Monster Manual' }, { name: 'Carta Inventada' }]);
    expect(result.cards.map((c) => c.name)).toEqual(['Monster Manual // Zoological Study']);
    expect(result.notFound).toEqual(['Carta Inventada // Outra Face']);
  });
});

describe('decisões de regras (17.10)', () => {
  it('lê as decisões da carta e devolve lista vazia sem carta', async () => {
    const { fetchScryfallRulings } = await import('./scryfall');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          data: [{ source: 'wotc', published_at: '2020-11-10', comment: 'Ruling text.' }],
        }),
      )
      .mockResolvedValueOnce(new Response('', { status: 404 }));
    expect(await fetchScryfallRulings('abc', { fetch: fetchMock })).toEqual([
      { source: 'wotc', date: '2020-11-10', text: 'Ruling text.' },
    ]);
    expect(await fetchScryfallRulings('nada', { fetch: fetchMock })).toEqual([]);
    expect(String(fetchMock.mock.calls[0]![0])).toBe('https://api.scryfall.com/cards/abc/rulings');
  });
});
