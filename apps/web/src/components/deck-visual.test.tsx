// @vitest-environment jsdom
import axe from 'axe-core';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import messages from '../../messages/pt-BR.json';
import { DeckCards, foilTiming } from './deck-cards';
import { ColorIdentity, DeckSettingsForm } from './deck-visual';
import { pick } from '@/test/select';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

beforeAll(() => {
  // jsdom ainda não implementa <dialog> modal.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const wrap = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="pt-BR" messages={messages} timeZone="America/Sao_Paulo">
      <main>{ui}</main>
    </NextIntlClientProvider>,
  );

const card = (typeLine: string, imageUri: string | null = null, cmc = 1) => ({
  typeLine,
  cmc,
  manaCost: '{1}{G}',
  imageUri,
});
const lines = [
  {
    key: 'commander|omnath',
    name: 'Omnath, Locus of Mana',
    quantity: 1,
    proxies: 0,
    board: 'commander' as const,
    scryfallId: 'o',
    card: {
      ...card('Legendary Creature — Elemental', 'https://cards.scryfall.io/normal/o.jpg', 3),
      setCode: 'cmm',
      setName: 'Commander Masters',
      collectorNumber: '42',
    },
  },
  {
    key: 'mainboard|elvish',
    name: 'Elvish Mystic',
    quantity: 1,
    proxies: 1,
    board: 'mainboard' as const,
    scryfallId: 'e',
    card: { ...card('Creature — Elf', 'https://cards.scryfall.io/normal/e.jpg'), priceUsd: '0.50' },
  },
  {
    key: 'mainboard|forest',
    name: 'Forest',
    quantity: 30,
    proxies: 10,
    board: 'mainboard' as const,
    scryfallId: 'f',
    card: card('Basic Land — Forest', null, 0),
  },
  {
    key: 'maybeboard|x',
    name: 'Carta Inventada',
    quantity: 1,
    proxies: 0,
    board: 'maybeboard' as const,
    scryfallId: null,
    card: null,
  },
];

const audit = async (container: HTMLElement) =>
  (
    await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    })
  ).violations.map((v) => v.id);

describe('DeckCards', () => {
  it('modo visual agrupa por tipo, amplia a carta em diálogo e devolve o foco', async () => {
    const { container } = wrap(<DeckCards deckId="d" lines={lines} isOwner usdBrl={5.4} />);
    expect(screen.getByRole('button', { name: 'Galeria' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      // O dono adiciona cartas pelo botão do título (numa janela); editar é pelo diálogo da carta.
      'Comandante (1)',
      'Criaturas (1)',
      'Terrenos (30)',
      'Talvez (1)',
    ]);
    expect(screen.getByText('(Proxy)', { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/10 proxies/, { selector: '.sr-only' })).toBeInTheDocument();
    expect(await audit(container)).toEqual([]);

    const zoom = screen.getByRole('button', { name: 'Ver e editar Elvish Mystic' });
    zoom.focus();
    fireEvent.click(zoom);
    const dialog = screen.getByRole('dialog', { name: 'Elvish Mystic' });
    expect(within(dialog).getByRole('img', { name: 'Elvish Mystic' })).toBeInTheDocument();
    expect(within(dialog).getByText('Creature — Elf')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('img', { name: 'Custo de mana: 1, verde' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/Preço: US\$\s?0,50 ≈ R\$\s?2,70/)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /Ver preço na LigaMagic/ })).toHaveAttribute(
      'href',
      'https://www.ligamagic.com.br/?view=cards/card&card=Elvish%20Mystic',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(zoom).toHaveFocus();
  });

  it('modo lista mostra tabela e proxies em texto; sem modo de edição para quem não é dono', async () => {
    const { container } = wrap(<DeckCards deckId="d" lines={lines} isOwner={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Lista' }));
    expect(screen.getByRole('button', { name: 'Lista' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('table')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Forest' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Editar no deck' })).not.toBeInTheDocument();
    expect(screen.getByText('10 proxies')).toBeInTheDocument();
    expect(screen.getByText('(não encontrada no Scryfall)')).toBeInTheDocument();
    expect(await audit(container)).toEqual([]);
  });
});

describe('editor de deck', () => {
  const stubApi = () => {
    const calls: { url: string; method?: string; body?: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({
          url,
          method: init?.method,
          body: init?.body ? JSON.parse(init.body as string) : undefined,
        });
        if (url.startsWith('/api/v1/cards/autocomplete')) {
          return Response.json({ names: ['Sol Ring', 'Solemn Simulacrum'] });
        }
        return Response.json({ found: true, line: { name: 'Sol Ring' } });
      }),
    );
    return calls;
  };

  it('edita a linha no diálogo da carta: quantidade, proxies, foil e remover com confirmação', async () => {
    const calls = stubApi();
    const { container } = wrap(<DeckCards deckId="d1" lines={lines} isOwner />);
    // Sem modo "Editar" separado: a carta abre o diálogo com o editor.
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver e editar Forest' }));
    let dialog = screen.getByRole('dialog', { name: 'Forest' });
    expect(within(dialog).getByRole('group', { name: 'Editar no deck' })).toBeInTheDocument();
    expect(await audit(container)).toEqual([]);

    const proxies = within(dialog).getByRole('textbox', { name: 'Cópias proxy' });
    fireEvent.change(proxies, { target: { value: '12' } });
    fireEvent.blur(proxies);
    await within(dialog).findByText('Forest salva.');
    expect(calls.at(-1)).toEqual({
      url: '/api/v1/decks/d1/lines',
      method: 'PUT',
      body: {
        name: 'Forest',
        board: 'mainboard',
        quantity: 30,
        proxies: 12,
        scryfallId: 'f',
        foils: 0,
      },
    });

    // Foil: separar uma cópia vira outra carta (a versão foil); o total da linha não muda.
    fireEvent.click(within(dialog).getByRole('button', { name: 'Separar 1 cópia foil' }));
    await within(dialog).findByText('Forest: 1 cópia foil.');
    expect(calls.at(-1)!.body).toMatchObject({ name: 'Forest', quantity: 30, foils: 1 });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }));

    fireEvent.click(screen.getByRole('button', { name: 'Ver e editar Elvish Mystic' }));
    dialog = screen.getByRole('dialog', { name: 'Elvish Mystic' });
    const qty = within(dialog).getByRole('textbox', { name: 'Quantidade' });
    fireEvent.change(qty, { target: { value: '0' } });
    fireEvent.keyDown(qty, { key: 'Enter' });
    expect(
      await within(dialog).findByText('Proxies não podem passar da quantidade.'),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }));

    fireEvent.click(screen.getByRole('button', { name: 'Ver e editar Carta Inventada' }));
    dialog = screen.getByRole('dialog', { name: 'Carta Inventada' });
    const remove = within(dialog).getByRole('button', { name: 'Remover do deck' });
    fireEvent.click(remove);
    expect(remove).toHaveTextContent('Confirmar remoção');
    fireEvent.click(remove);
    await within(dialog).findByText('Carta Inventada saiu do deck.');
    expect(calls.at(-1)!.body).toEqual({
      name: 'Carta Inventada',
      board: 'maybeboard',
      quantity: 0,
      proxies: 0,
      scryfallId: null,
      foils: 0,
    });
  });

  it('vários toques no + juntam numa gravação só; fechar a carta grava na hora', async () => {
    const calls = stubApi();
    wrap(<DeckCards deckId="d1" lines={lines} isOwner />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver e editar Forest' }));
    const dialog = screen.getByRole('dialog', { name: 'Forest' });
    for (const value of [30, 31, 32]) {
      fireEvent.click(
        within(dialog).getByRole('button', {
          name: `Quantidade: aumentar (agora ${value})`,
        }),
      );
    }
    // Os toques não ficam presos esperando o servidor, e nada saiu ainda.
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(0);
    await within(dialog).findByText('Forest salva.');
    const puts = calls.filter((c) => c.method === 'PUT');
    expect(puts).toHaveLength(1);
    expect(puts[0]!.body).toMatchObject({ name: 'Forest', quantity: 33 });

    // Mudou e fechou antes do tempo: grava ao fechar.
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Quantidade: aumentar (agora 33)' }),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }));
    await vi.waitFor(() => expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(2));
    expect(calls.filter((c) => c.method === 'PUT')[1]!.body).toMatchObject({ quantity: 34 });
  });

  it('adiciona carta pela busca com autocompletar e teclado, somando ao que já existe', async () => {
    const calls = stubApi();
    const { container } = wrap(<DeckCards deckId="d1" lines={lines} isOwner />);
    // "Adicionar carta" abre a janela com o formulário (como na Coleção).
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar carta' }));
    const form = screen.getByRole('form', { name: 'Adicionar carta' });
    const input = within(form).getByRole('combobox', { name: 'Carta' });
    fireEvent.change(input, { target: { value: 'sol' } });
    const listbox = await screen.findByRole('listbox', {}, { timeout: 2000 });
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(listbox)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Sol Ring', 'Solemn Simulacrum']);
    expect(await audit(container)).toEqual([]);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-activedescendant')).toBe(
      within(listbox).getAllByRole('option')[0]!.id,
    );
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toHaveValue('Sol Ring');
    expect(input).toHaveAttribute('aria-expanded', 'false');

    fireEvent.change(screen.getByLabelText('Cópias'), { target: { value: '2' } });
    fireEvent.blur(screen.getByLabelText('Cópias'));
    fireEvent.click(screen.getByLabelText('Como proxy'));
    fireEvent.click(within(form).getByRole('button', { name: 'Adicionar carta' }));
    await screen.findByText('Sol Ring adicionada.');
    // Só os POST: a busca do autocompletar pode terminar depois (CI lento) e virar a última chamada.
    const lastPost = () => calls.filter((c) => c.method === 'POST').at(-1);
    expect(lastPost()).toEqual({
      url: '/api/v1/decks/d1/lines',
      method: 'POST',
      body: { name: 'Sol Ring', board: 'mainboard', quantity: 2, proxies: 2 },
    });

    // Carta que já está no deck: manda só as cópias novas; o servidor decide a pilha (a da edição
    // padrão), sem somar numa edição que a pessoa trocou.
    fireEvent.change(input, { target: { value: 'Forest' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Adicionar carta' }));
    await vi.waitFor(() =>
      expect(lastPost()).toEqual({
        url: '/api/v1/decks/d1/lines',
        method: 'POST',
        body: { name: 'Forest', board: 'mainboard', quantity: 1, proxies: 0 },
      }),
    );
  });

  it('troca a edição de parte das cópias pelo diálogo', async () => {
    const calls: { url: string; body?: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
        if (url.startsWith('/api/v1/cards/prints')) {
          return Response.json({
            prints: [
              {
                scryfallId: 'f',
                name: 'Forest',
                setCode: 'cmm',
                setName: 'Commander Masters',
                collectorNumber: '1',
                imageUri: null,
                priceUsd: null,
              },
              {
                scryfallId: 'f2',
                name: 'Forest',
                setCode: 'lea',
                setName: 'Limited Edition Alpha',
                collectorNumber: '294',
                imageUri: null,
                priceUsd: '12.00',
              },
            ],
          });
        }
        return Response.json({ moved: 5 });
      }),
    );
    // jsdom não implementa showModal/close.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
    const { container } = wrap(<DeckCards deckId="d1" lines={lines} isOwner />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver e editar Omnath, Locus of Mana' }));
    expect(screen.getByRole('button', { name: /Edição: CMM #42/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ver e editar Forest' }));
    fireEvent.click(screen.getByRole('button', { name: /^Escolher edição ?\(Forest\)$/ }));
    const alpha = await screen.findByRole('radio', { name: /Limited Edition Alpha/ });
    expect(screen.getByText('2 edições')).toBeInTheDocument();
    fireEvent.change(
      screen.getByLabelText('Edição, código, número ou ilustrador (ex.: pca 137, Tedin)'),
      {
        target: { value: 'alpha' },
      },
    );
    expect(screen.getByText('1 edição')).toBeInTheDocument();
    fireEvent.click(alpha);
    expect(
      screen.getByText(
        'Para trocar a edição de só algumas cópias, abra a edição e escolha quantas.',
      ),
    ).toBeInTheDocument();
    const copies = screen.getByLabelText('Quantas cópias mudam de edição (de 30)');
    expect(copies).toHaveAccessibleDescription('Todas as cópias mudam.');
    fireEvent.change(copies, { target: { value: '5' } });
    fireEvent.blur(copies);
    expect(copies).toHaveAccessibleDescription(
      'As outras 25 cópias continuam na edição atual, numa pilha separada.',
    );
    expect(await audit(container)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Usar esta edição em 5 de 30' }));
    await vi.waitFor(() =>
      expect(calls.at(-1)).toEqual({
        url: '/api/v1/decks/d1/lines/print',
        body: {
          name: 'Forest',
          board: 'mainboard',
          fromScryfallId: 'f',
          toScryfallId: 'f2',
          quantity: 5,
          foil: false,
        },
      }),
    );
    expect(calls[0]!.url).toBe('/api/v1/cards/prints?name=Forest&v=3');
  });
});

describe('foil e comum da mesma edição', () => {
  it('são cartas separadas na grade, cada uma com o seu editor', async () => {
    const calls: { body: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        calls.push({ body: init?.body ? JSON.parse(init.body as string) : null });
        return Response.json({ found: true, line: { name: 'Plains' } });
      }),
    );
    const plains = {
      key: 'mainboard|plains|p',
      name: 'Plains',
      board: 'mainboard' as const,
      quantity: 2,
      proxies: 0,
      foils: 1,
      foil: false,
      scryfallId: 'p',
      card: { typeLine: 'Basic Land — Plains', cmc: 0, imageUri: 'https://x/p.jpg' },
    };
    const { container } = wrap(<DeckCards deckId="d1" lines={[plains]} isOwner />);
    const tiles = screen.getAllByRole('button', { name: 'Ver e editar Plains' });
    expect(tiles).toHaveLength(2);
    // Só a carta foil tem o selo.
    expect(screen.getAllByText('Foil', { exact: false })).not.toHaveLength(0);
    expect(await audit(container)).toEqual([]);

    // Abre a foil e desmarca: a cópia volta a ser comum (0 foil, total 2).
    fireEvent.click(tiles[1]!);
    const dialog = screen.getByRole('dialog', { name: 'Plains' });
    expect(
      within(dialog).getByRole('group', { name: 'Editar a versão foil no deck' }),
    ).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /Foil/ }));
    await within(dialog).findByText('Plains: nenhuma cópia foil.');
    expect(calls.at(-1)!.body).toMatchObject({ quantity: 2, proxies: 0, foils: 0 });
    vi.unstubAllGlobals();
  });
});

describe('cartas de duas faces', () => {
  it('vira na grade e escolhe a face no diálogo', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
    const dfc = {
      key: 'mainboard|delver',
      name: 'Delver of Secrets // Insectile Aberration',
      quantity: 1,
      proxies: 0,
      board: 'mainboard' as const,
      scryfallId: 'd',
      card: {
        ...card(
          'Creature — Human Wizard // Creature — Human Insect',
          'https://cards.scryfall.io/normal/front/d.jpg',
        ),
        backImageUri: 'https://cards.scryfall.io/normal/back/d.jpg',
        backName: 'Insectile Aberration',
      },
    };
    const { container } = wrap(<DeckCards deckId="d" lines={[dfc]} isOwner={false} />);
    const img = () => container.querySelector('li img')!.getAttribute('src');
    expect(img()).toContain('/front/');
    const flip = screen.getByRole('button', { name: /^Virar ?\(Delver of Secrets/ });
    fireEvent.click(flip);
    expect(flip).toHaveAttribute('aria-pressed', 'true');
    expect(img()).toContain('/back/');
    expect(await audit(container)).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: /Ampliar Delver/ }));
    const back = screen.getByRole('button', { name: 'Verso' });
    expect(back).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('img', { name: 'Insectile Aberration' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Frente' }));
    expect(
      screen.getByRole('img', { name: 'Delver of Secrets // Insectile Aberration' }),
    ).toBeInTheDocument();
    expect(img()).toContain('/front/');
  });
});

describe('ColorIdentity e DeckSettingsForm', () => {
  it('identidade de cor usa os símbolos de mana e tem texto para leitores de tela', async () => {
    const { container } = wrap(<ColorIdentity colors={['G', 'U']} />);
    expect(screen.getByText('Identidade de cor: Azul, Verde')).toHaveClass('sr-only');
    expect([...container.querySelectorAll('i.ms')].map((i) => i.className)).toEqual([
      'ms ms-cost ms-shadow ms-u ',
      'ms ms-cost ms-shadow ms-g ',
    ]);
    expect(container.querySelector('i.ms')).toHaveAttribute('aria-hidden', 'true');
    expect(await audit(container)).toEqual([]);
  });

  it('salva nome, tipo de jogo e visibilidade do deck', async () => {
    const fetchMock = vi.fn(async () => Response.json({ deck: {} }));
    vi.stubGlobal('fetch', fetchMock);
    const { container } = wrap(<DeckSettingsForm deckId="d1" name="Omnath" format="commander" />);
    expect(await audit(container)).toEqual([]);
    pick('Tipo de jogo', 'Brawl');
    expect(screen.getByRole('radio', { name: /Grupo/ })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: /Privado/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Deck salvo.');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/decks/d1');
    expect(JSON.parse(init.body as string)).toEqual({
      name: 'Omnath',
      format: 'brawl',
      visibility: 'private',
    });
  });

  it('rascunho: "Privado" marcado, opções desabilitadas e a visibilidade não vai no salvar', async () => {
    const fetchMock = vi.fn(async () => Response.json({ deck: {} }));
    vi.stubGlobal('fetch', fetchMock);
    const { container } = wrap(
      <DeckSettingsForm deckId="d1" name="Ideia" format="commander" visibility="group" draft />,
    );
    expect(await audit(container)).toEqual([]);
    expect(screen.getByRole('radio', { name: /Privado/ })).toBeChecked();
    for (const name of [/Privado/, /Grupo/, /Público/]) {
      expect(screen.getByRole('radio', { name })).toBeDisabled();
    }
    expect(screen.getByText(/Rascunho é sempre privado/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Deck salvo.');
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ name: 'Ideia', format: 'commander' });
  });
});

describe('foilTiming', () => {
  it('é estável para a mesma carta e muda entre cartas', () => {
    expect(foilTiming('sol-ring')).toEqual(foilTiming('sol-ring'));
    const keys = ['sol-ring', 'arcane-signet', 'command-tower', 'swords', 'rhystic-study'];
    const durs = new Set(keys.map((k) => (foilTiming(k) as Record<string, string>)['--foil-dur']));
    expect(durs.size).toBeGreaterThan(1);
  });

  it('fica entre 9 e 15s, com fase negativa dentro de uma volta', () => {
    for (const k of ['a', 'b', 'c', 'deck-1:Sol Ring', 'x'.repeat(40)]) {
      const v = foilTiming(k) as Record<string, string>;
      const dur = parseFloat(v['--foil-dur']!);
      const delay = parseFloat(v['--foil-delay']!);
      expect(dur).toBeGreaterThanOrEqual(9);
      expect(dur).toBeLessThanOrEqual(15);
      expect(delay).toBeLessThanOrEqual(0);
      expect(-delay).toBeLessThanOrEqual(dur);
    }
  });
});

describe('tornar comandante', () => {
  const legend = (
    key: string,
    name: string,
    board: 'commander' | 'mainboard',
    oracleText = '',
  ) => ({
    key,
    name,
    quantity: 1,
    proxies: 0,
    board,
    scryfallId: key,
    card: { ...card('Legendary Creature — Human'), oracleText },
  });
  const deck = [
    legend('c', 'Thrasios, Triton Hero', 'commander', 'Partner'),
    legend('t', 'Tymna the Weaver', 'mainboard', 'Partner'),
    { ...lines[1]! },
  ];

  it('carta lendária: trocar ou formar par; carta comum e formato sem comandante não mostram', async () => {
    const calls: { url: string; body?: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, body: init?.body ? JSON.parse(init.body as string) : undefined });
        return Response.json({ commander: 'Tymna the Weaver', replaced: [] });
      }),
    );
    const { container, unmount } = wrap(
      <DeckCards deckId="d" lines={deck} isOwner deckFormat="commander" />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ver e editar Tymna the Weaver' }));
    let dialog = screen.getByRole('dialog', { name: 'Tymna the Weaver' });
    expect(
      within(dialog).getByRole('button', { name: 'Substituir comandante' }),
    ).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Adicionar como 2º comandante' }));
    });
    expect(calls.at(-1)).toEqual({
      url: '/api/v1/decks/d/commander',
      body: { name: 'Tymna the Weaver', from: 'mainboard', mode: 'add' },
    });
    expect(await audit(container)).toEqual([]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }));

    fireEvent.click(screen.getByRole('button', { name: 'Ver e editar Elvish Mystic' }));
    dialog = screen.getByRole('dialog', { name: 'Elvish Mystic' });
    expect(within(dialog).queryByRole('button', { name: /Tornar comandante/ })).toBeNull();
    unmount();

    wrap(<DeckCards deckId="d" lines={deck} isOwner deckFormat="modern" />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver e editar Tymna the Weaver' }));
    dialog = screen.getByRole('dialog', { name: 'Tymna the Weaver' });
    expect(within(dialog).queryByRole('button', { name: /comandante/ })).toBeNull();
  });
});

describe('tirar do comando', () => {
  it('o comandante sai da zona de comando para o deck principal, sem sair do deck', async () => {
    const calls: { url: string; body?: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, body: init?.body ? JSON.parse(init.body as string) : undefined });
        return Response.json({ moved: 1 });
      }),
    );
    wrap(<DeckCards deckId="d" lines={lines} isOwner deckFormat="commander" />);
    fireEvent.click(screen.getByRole('button', { name: 'Ver e editar Omnath, Locus of Mana' }));
    const dialog = screen.getByRole('dialog', { name: 'Omnath, Locus of Mana' });
    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Tirar do comando (fica no deck)' }),
      );
    });
    expect(calls.at(-1)).toEqual({
      url: '/api/v1/decks/d/lines/move',
      body: { name: 'Omnath, Locus of Mana', from: 'commander', to: 'mainboard' },
    });
    // Carta fora do comando não mostra o botão.
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ver e editar Elvish Mystic' }));
    expect(
      within(screen.getByRole('dialog', { name: 'Elvish Mystic' })).queryByRole('button', {
        name: /Tirar do comando/,
      }),
    ).toBeNull();
  });
});

describe('carrossel na janela da carta', () => {
  const tile = (key: string, name: string, collectorNumber: string, cmc: number) => ({
    key,
    name,
    quantity: 1,
    proxies: 0,
    board: 'mainboard' as const,
    scryfallId: key,
    card: { ...card('Creature — Elf', null, cmc), collectorNumber },
  });
  const deck = [
    tile('b', 'Birds of Paradise', '30', 1),
    tile('a', 'Avenger of Zendikar', '200', 7),
    tile('c', 'Craterhoof Behemoth', '5', 8),
  ];

  // jsdom não aplica o CSS: os controles largos (lados) e estreitos (barra embaixo) existem os
  // dois aqui; no navegador, só um aparece (e só ele chega ao leitor de tela).
  it('passa para a próxima e a anterior na ordem da grade (número de coleção), também pelas setas', () => {
    wrap(<DeckCards deckId="d" lines={deck} isOwner={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ampliar Craterhoof Behemoth' }));
    let dialog = screen.getByRole('dialog', { name: 'Craterhoof Behemoth' });
    expect(within(dialog).getAllByText('1 de 3')[0]).toBeInTheDocument();
    expect(
      within(dialog).getAllByRole('button', { name: /Carta anterior \(esta é a primeira\)/ })[0]!,
    ).toBeDisabled();
    fireEvent.click(
      within(dialog).getAllByRole('button', { name: 'Próxima carta: Birds of Paradise' })[0]!,
    );
    dialog = screen.getByRole('dialog', { name: 'Birds of Paradise' });
    expect(within(dialog).getAllByText('2 de 3')[0]).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    dialog = screen.getByRole('dialog', { name: 'Avenger of Zendikar' });
    expect(
      within(dialog).getAllByRole('button', { name: /Próxima carta \(esta é a última\)/ })[0]!,
    ).toBeDisabled();
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
    expect(screen.getByRole('dialog', { name: 'Birds of Paradise' })).toBeInTheDocument();
  });

  it('no celular, deslizar para o lado em qualquer lugar da janela troca de carta', () => {
    wrap(<DeckCards deckId="d" lines={deck} isOwner={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ampliar Craterhoof Behemoth' }));
    const dialog = screen.getByRole('dialog', { name: 'Craterhoof Behemoth' });
    const title = within(dialog).getByRole('heading', { name: 'Craterhoof Behemoth' });
    fireEvent.touchStart(title, { touches: [{ clientX: 300, clientY: 200 }] });
    fireEvent.touchEnd(title, { changedTouches: [{ clientX: 120, clientY: 210 }] });
    expect(screen.getByRole('dialog', { name: 'Birds of Paradise' })).toBeInTheDocument();
    // Movimento vertical (rolagem) não troca.
    const next = screen.getByRole('dialog', { name: 'Birds of Paradise' });
    fireEvent.touchStart(next, { touches: [{ clientX: 200, clientY: 400 }] });
    fireEvent.touchEnd(next, { changedTouches: [{ clientX: 140, clientY: 100 }] });
    expect(screen.getByRole('dialog', { name: 'Birds of Paradise' })).toBeInTheDocument();
  });

  it('ordem por nome ou por valor de mana muda a grade e o carrossel', () => {
    wrap(<DeckCards deckId="d" lines={deck} isOwner={false} />);
    const names = () =>
      screen.getAllByRole('button', { name: /^Ampliar / }).map((b) =>
        b
          .getAttribute('aria-label')!
          .replace('Ampliar ', '')
          .replace(/ \(.*$/, ''),
      );
    expect(names()).toEqual(['Craterhoof Behemoth', 'Birds of Paradise', 'Avenger of Zendikar']);
    pick('Ordenar por', 'Nome');
    expect(names()).toEqual(['Avenger of Zendikar', 'Birds of Paradise', 'Craterhoof Behemoth']);
    pick('Ordenar por', 'Valor de mana');
    expect(names()).toEqual(['Birds of Paradise', 'Avenger of Zendikar', 'Craterhoof Behemoth']);
  });
});
