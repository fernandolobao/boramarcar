// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import axe from 'axe-core';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import messages from '../../messages/pt-BR.json';
import { CardName, CardNames, DeckPrintsProvider } from './card-dialog';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const wrap = (node: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="pt-BR" messages={messages} timeZone="America/Sao_Paulo">
      {node}
    </NextIntlClientProvider>,
  );

// jsdom não implementa <dialog>.showModal/close.
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

describe('nome de carta clicável', () => {
  it('abre a carta pelo nome (busca uma vez) e devolve o foco ao fechar', async () => {
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({
        card: {
          name: 'Sol Ring',
          typeLine: 'Artifact',
          manaCost: '{1}',
          imageUri: 'https://cards.scryfall.io/sol.jpg',
          setName: 'Commander Masters',
          setCode: 'cmm',
          collectorNumber: '400',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { container } = wrap(
      <p>
        Game Changers: <CardNames names={['Sol Ring', 'Mana Crypt']} />
      </p>,
    );
    const button = screen.getByRole('button', { name: 'Sol Ring' });
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    fireEvent.click(button);
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/cards/named?name=Sol+Ring');
    expect(await screen.findByRole('img', { name: 'Sol Ring' })).toBeInTheDocument();
    expect(screen.getByText('Edição: Commander Masters (CMM #400)')).toBeInTheDocument();
    const results = await axe.run(container, { runOnly: ['wcag2a', 'wcag2aa'] });
    expect(results.violations.map((v) => v.id)).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('avisa quando o Scryfall não conhece o nome', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ card: null })),
    );
    wrap(<CardName name="Carta Inventada" />);
    fireEvent.click(screen.getByRole('button', { name: 'Carta Inventada' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Carta não encontrada no Scryfall.');
  });

  it('dentro de um deck, abre a edição usada no deck (sem buscar), também pela 1ª face', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    wrap(
      <DeckPrintsProvider
        cards={[
          {
            name: 'Sol Ring',
            card: {
              typeLine: 'Artifact',
              setName: 'Commander 2021',
              setCode: 'c21',
              collectorNumber: '263',
            },
          },
          {
            name: "Idol of the Deep King // Sovereign's Macuahuitl",
            card: {
              typeLine: 'Artifact',
              setName: 'The Lost Caverns of Ixalan',
              setCode: 'lci',
              collectorNumber: '155',
            },
          },
        ]}
      >
        <p>
          <CardNames names={['Sol Ring', 'Idol of the Deep King']} />
        </p>
      </DeckPrintsProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sol Ring' }));
    expect(screen.getByText('Edição: Commander 2021 (C21 #263)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Idol of the Deep King' }));
    expect(screen.getByText('Edição: The Lost Caverns of Ixalan (LCI #155)')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('texto da carta na janela', () => {
  it('mostra o texto de regras e o poder/resistência; carta de duas faces acompanha o verso', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          card: {
            name: 'Delver of Secrets // Insectile Aberration',
            typeLine: 'Creature — Human Wizard // Creature — Human Insect',
            imageUri: 'https://cards.scryfall.io/front.jpg',
            backImageUri: 'https://cards.scryfall.io/back.jpg',
            backName: 'Insectile Aberration',
            faces: [
              {
                name: 'Delver of Secrets',
                typeLine: 'Creature — Human Wizard',
                oracleText:
                  'At the beginning of your upkeep, look at the top card of your library.',
                power: '1',
                toughness: '1',
              },
              {
                name: 'Insectile Aberration',
                typeLine: 'Creature — Human Insect',
                oracleText: 'Flying',
                power: '3',
                toughness: '2',
              },
            ],
          },
        }),
      ),
    );
    wrap(<CardName name="Delver of Secrets" />);
    fireEvent.click(screen.getByRole('button', { name: 'Delver of Secrets' }));
    const text = await screen.findByRole('region', { name: 'Texto da carta' });
    expect(text).toHaveTextContent('At the beginning of your upkeep');
    expect(text).toHaveTextContent('1/1');
    fireEvent.click(screen.getByRole('button', { name: 'Verso' }));
    expect(await screen.findByText('Flying')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Texto da carta' })).toHaveTextContent('3/2');
  });
});

describe('termos do glossário no texto da carta', () => {
  it('a palavra-chave mostra a definição ao focar/tocar e é lida pelo leitor de tela', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          card: {
            name: 'Serra Angel',
            typeLine: 'Creature — Angel',
            oracleText: 'Flying, vigilance',
            power: '4',
            toughness: '4',
          },
        }),
      ),
    );
    const { container } = wrap(<CardName name="Serra Angel" />);
    fireEvent.click(screen.getByRole('button', { name: 'Serra Angel' }));
    const region = await screen.findByRole('region', { name: 'Texto da carta' });
    const flying = within(region).getByRole('button', { name: 'Flying' });
    expect(flying).toHaveAccessibleDescription(/Voar: Só pode ser bloqueada/);
    fireEvent.click(flying);
    expect(within(region).getAllByRole('tooltip')[0]).toBeVisible();
    expect(within(region).getByRole('button', { name: 'vigilance' })).toBeInTheDocument();
    const results = await axe.run(container, { runOnly: ['wcag2a', 'wcag2aa'] });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});

describe('carta em português', () => {
  it('quem usa o site em português vê nome, tipo e texto impressos; "Ver em inglês" mostra o Oracle', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.includes('/cards/translation')
          ? Response.json({
              translation: {
                name: 'Anjo de Serra',
                typeLine: 'Criatura — Anjo',
                text: 'Voar, vigilância',
                faces: null,
              },
            })
          : Response.json({
              card: {
                name: 'Serra Angel',
                oracleId: '2b090e9a-0000-4000-8000-000000000001',
                typeLine: 'Creature — Angel',
                oracleText: 'Flying, vigilance',
              },
            }),
      ),
    );
    wrap(<CardName name="Serra Angel" />);
    fireEvent.click(screen.getByRole('button', { name: 'Serra Angel' }));
    expect(await screen.findByRole('heading', { name: /Anjo de Serra/ })).toHaveTextContent(
      'Serra Angel',
    );
    const region = screen.getByRole('region', { name: 'Texto da carta' });
    // O glossário também funciona no texto em português.
    expect(within(region).getByRole('button', { name: 'Voar' })).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: 'vigilância' })).toBeInTheDocument();
    expect(screen.getByText('Criatura — Anjo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver em inglês (Oracle)' }));
    expect(
      within(screen.getByRole('region', { name: 'Texto da carta' })).getByRole('button', {
        name: 'Flying',
      }),
    ).toBeInTheDocument();
  });
});
