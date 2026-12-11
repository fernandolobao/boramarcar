// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import messages from '../../messages/pt-BR.json';
import { GameEditor } from './game-editor';
import { GameForm } from './game-form';
import { pick, selectButton } from '@/test/select';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const players = ['Ana', 'Bia', 'Caio', 'Dani', 'Edu'].map((name) => ({
  userId: name.toLowerCase(),
  name,
  decks: name === 'Ana' ? [{ id: 'omnath', name: 'Omnath' }] : [],
}));

const wrap = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="pt-BR" messages={messages} timeZone="America/Sao_Paulo">
      <main>{ui}</main>
    </NextIntlClientProvider>,
  );

const captureFetch = () => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ game: {} }));
  vi.stubGlobal('fetch', fetchMock);
  return () => {
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    return { url, method: init.method, body: JSON.parse(init.body as string) };
  };
};

describe('GameForm', () => {
  it('commander: 4 primeiros jogando, vencedor, deck, detalhes e ordem de eliminação', async () => {
    const lastCall = captureFetch();
    wrap(<GameForm eventId="e1" defaultFormat="commander" players={players} />);

    expect(screen.getByText('Selecione de 2 a 8 jogadores (4 selecionados).')).toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Registrar partida' });
    expect(submit).toBeDisabled(); // falta o vencedor

    fireEvent.click(screen.getByRole('radio', { name: 'Venceu: Ana' }));
    pick('Deck de Ana', 'Omnath');
    pick('Quem começou', 'Caio');
    fireEvent.change(screen.getByLabelText('Turno em que acabou'), { target: { value: '9' } });
    fireEvent.blur(screen.getByLabelText('Turno em que acabou'));
    pick('Caio', '1º a sair');
    // Mulligans (17.9): a Ana fez 1; os outros ficam em branco (não registrado).
    const mulligans = screen.getByRole('group', { name: 'Mulligans' });
    fireEvent.change(within(mulligans).getByLabelText('Ana'), { target: { value: '1' } });
    fireEvent.blur(within(mulligans).getByLabelText('Ana'));
    fireEvent.click(submit);

    await waitFor(() => expect(lastCall().url).toBe('/api/v1/events/e1/games'));
    const { body, method } = lastCall();
    expect(method).toBe('POST');
    expect(body).toMatchObject({ format: 'commander', firstPlayerId: 'caio', winningTurn: 9 });
    expect(body.players).toEqual([
      {
        userId: 'ana',
        seat: 1,
        team: null,
        result: 'win',
        deckId: 'omnath',
        eliminatedOrder: null,
        mulligans: 1,
      },
      ...(['bia', 'caio', 'dani'] as const).map((userId, i) => ({
        userId,
        seat: i + 2,
        team: null,
        result: 'loss',
        deckId: null,
        eliminatedOrder: userId === 'caio' ? 1 : null,
        mulligans: null,
      })),
    ]);
    expect(await screen.findByRole('status')).toHaveTextContent('Partida salva.');
  });

  it('trocar para um duelo deixa 2 jogadores; 2HG monta times e vence o time', async () => {
    const lastCall = captureFetch();
    wrap(<GameForm eventId="e1" defaultFormat="commander" players={players} />);
    pick('Tipo de jogo', 'Modern');
    expect(screen.getByText('Selecione 2 jogadores (2 selecionados).')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Caio' })).not.toBeChecked();

    pick('Tipo de jogo', 'Two-Headed Giant (2×2)');
    expect(screen.getByText('Selecione 4 jogadores (4 selecionados).')).toBeInTheDocument();
    expect(selectButton('Time de Caio')).toHaveTextContent('Time 1');
    expect(screen.queryByRole('radio', { name: /Venceu/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Time 2/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Registrar partida' }));

    await waitFor(() => expect(lastCall().body.format).toBe('two_headed_giant'));
    expect(
      lastCall().body.players.map((p: { userId: string; team: number; result: string }) => [
        p.userId,
        p.team,
        p.result,
      ]),
    ).toEqual([
      ['ana', 1, 'loss'],
      ['bia', 2, 'win'],
      ['caio', 1, 'loss'],
      ['dani', 2, 'win'],
    ]);
  });
});

describe('GameForm: deck em rascunho', () => {
  const withDraft = players.map((p) =>
    p.userId === 'ana' ? { ...p, draftDecks: [{ id: 'cubo', name: 'Cubo' }] } : p,
  );
  const deckOptions = () => {
    fireEvent.click(selectButton('Deck de Ana'));
    const names = within(screen.getByRole('listbox'))
      .getAllByRole('option')
      .map((o) => o.textContent);
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    return names;
  };

  it('aparece só em partida de Draft; trocar de tipo depois tira o rascunho da partida', async () => {
    const lastCall = captureFetch();
    wrap(<GameForm eventId="e1" defaultFormat="commander" players={withDraft} />);
    expect(deckOptions()).not.toContain('Cubo (rascunho)');

    pick('Tipo de jogo', 'Draft');
    expect(deckOptions()).toContain('Cubo (rascunho)');
    pick('Deck de Ana', 'Cubo (rascunho)');

    // Volta para Modern: o rascunho não vale e não vai na partida.
    pick('Tipo de jogo', 'Modern');
    fireEvent.click(screen.getByRole('radio', { name: 'Venceu: Ana' }));
    fireEvent.click(screen.getByRole('button', { name: 'Registrar partida' }));
    await waitFor(() => expect(lastCall().body.format).toBe('modern'));
    expect(lastCall().body.players[0]).toMatchObject({ userId: 'ana', deckId: null });
  });

  it('no Draft, o rascunho vai na partida', async () => {
    const lastCall = captureFetch();
    wrap(<GameForm eventId="e1" defaultFormat="draft" players={withDraft} />);
    pick('Deck de Ana', 'Cubo (rascunho)');
    fireEvent.click(screen.getByRole('radio', { name: 'Venceu: Ana' }));
    fireEvent.click(screen.getByRole('button', { name: 'Registrar partida' }));
    await waitFor(() => expect(lastCall().body.format).toBe('draft'));
    expect(lastCall().body.players[0]).toMatchObject({ userId: 'ana', deckId: 'cubo' });
  });
});

describe('GameEditor', () => {
  it('abre a edição, salva com PUT e devolve o foco ao botão', async () => {
    const lastCall = captureFetch();
    wrap(
      <GameEditor
        gameId="g1"
        number={2}
        players={players}
        initial={{
          format: 'standard',
          firstPlayerId: null,
          winningTurn: null,
          durationMinutes: null,
          notes: null,
          players: [
            { userId: 'ana', result: 'win', deckId: null, team: null, eliminatedOrder: null },
            { userId: 'bia', result: 'loss', deckId: null, team: null, eliminatedOrder: null },
          ],
        }}
      />,
    );
    const toggle = screen.getByRole('button', { name: 'Editar partida 2' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(selectButton('Tipo de jogo')).toHaveTextContent('Standard');
    fireEvent.click(screen.getByRole('radio', { name: 'Venceu: Bia' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar partida' }));

    await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'false'));
    expect(lastCall()).toMatchObject({ url: '/api/v1/games/g1', method: 'PUT' });
    expect(lastCall().body.players.map((p: { result: string }) => p.result)).toEqual([
      'loss',
      'win',
    ]);
    expect(toggle).toHaveFocus();
  });
});
