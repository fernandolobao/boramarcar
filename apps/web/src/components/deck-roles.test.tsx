// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import messages from '../../messages/pt-BR.json';
import { DeckRoles, RefreshAnalysis } from './deck-roles';
import { pick } from '@/test/select';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const zero = {
  ramp: 0,
  draw: 0,
  removal: 0,
  wipe: 0,
  tutor: 0,
  protection: 0,
  recursion: 0,
  counterspell: 0,
};
const empty = Object.fromEntries(Object.keys(zero).map((k) => [k, [] as string[]])) as Record<
  keyof typeof zero,
  string[]
>;

describe('DeckRoles', () => {
  it('mostra contagem × meta e busca alternativas por função', async () => {
    const fetchMock = vi.fn(async (_url: string) =>
      Response.json({
        query: 'id<=g otag:ramp f:commander cmc<=3',
        cards: [
          {
            name: 'Arcane Signet',
            manaCost: '{2}',
            typeLine: 'Artifact',
            imageUri: null,
            priceUsd: '0.5',
            gameChanger: false,
          },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(
      <NextIntlClientProvider locale="pt-BR" messages={messages} timeZone="America/Sao_Paulo">
        <DeckRoles
          deckId="d1"
          roles={{ ...zero, ramp: 2 }}
          cardsByRole={{ ...empty, ramp: ['Sol Ring', 'Cultivate'] }}
          targets={{ ramp: 10, draw: 10, removal: 8, wipe: 2 }}
          tagged={{ tagged: 1, total: 2 }}
        />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole('heading', { name: /Ramp\s*2 cartas\s*meta: 10/ })).toBeInTheDocument();
    expect(screen.getByText(/1 de 2 cartas com funções do Scryfall Tagger/)).toBeInTheDocument();

    const button = screen.getByRole('button', { name: 'Ver alternativas (Ramp)' });
    pick('Custo até (Ramp)', '2');
    fireEvent.click(button);
    expect(await screen.findByText('Arcane Signet')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/decks/d1/alternatives?role=ramp&maxCmc=2');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: /Ver todas no Scryfall/ })).toHaveAttribute(
      'href',
      expect.stringContaining('otag%3Aramp'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar alternativas (Ramp)' }));
    await waitFor(() => expect(screen.queryByText('Arcane Signet')).toBeNull());
  });
});

describe('RefreshAnalysis', () => {
  const renderRefresh = () =>
    render(
      <NextIntlClientProvider locale="pt-BR" messages={messages} timeZone="America/Sao_Paulo">
        <RefreshAnalysis deckId="d1" stale={false} />
      </NextIntlClientProvider>,
    );
  // O orbe fica dentro do botão, no lugar do ícone.
  const orbState = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('button .mana-orb')?.dataset.state ?? null;

  it('o orbe canaliza enquanto atualiza e dá o clarão de "pronto" quando chega', async () => {
    let resolve!: (r: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((r) => (resolve = r))),
    );
    const { container } = renderRefresh();
    expect(orbState(container)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar análise' }));
    expect(orbState(container)).toBe('working');
    resolve(Response.json({ errors: [] }));
    await waitFor(() => expect(orbState(container)).toBe('done'));
    expect(screen.getByRole('status')).toHaveTextContent(/atualizada/i);
    // Passado o clarão, o ícone volta.
    await waitFor(() => expect(orbState(container)).toBeNull(), { timeout: 2500 });
  });

  it('se só parte dos serviços respondeu, o orbe vira brasa e o texto diz quais faltaram', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ errors: ['Spellbook'] })),
    );
    const { container } = renderRefresh();
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar análise' }));
    await waitFor(() => expect(orbState(container)).toBe('error'));
    expect(screen.getByRole('status')).toHaveTextContent(/Spellbook/);
  });
});
