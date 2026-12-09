// @vitest-environment jsdom
import { buildWeekGrid } from '@boramarcar/core/availability';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import messages from '../../messages/pt-BR.json';
import { AvailabilityGrid } from './availability-grid';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const grid = buildWeekGrid({
  weekStart: '2026-11-09',
  timeZone: 'America/Sao_Paulo',
  currentUserId: 'a',
  hours: [19, 20],
  slots: [
    {
      userId: 'b',
      start: new Date('2026-11-12T22:00:00Z'),
      end: new Date('2026-11-13T00:00:00Z'),
      kind: 'once',
    },
    {
      userId: 'a',
      start: new Date('2026-11-13T22:00:00Z'),
      end: new Date('2026-11-13T23:00:00Z'),
      kind: 'weekly',
    },
  ],
});

const renderGrid = () =>
  render(
    <NextIntlClientProvider locale="pt-BR" messages={messages} timeZone="America/Sao_Paulo">
      <AvailabilityGrid
        groupId="g1"
        grid={grid}
        members={[
          { userId: 'a', name: 'Ana' },
          { userId: 'b', name: 'Bia' },
        ]}
        minPlayers={4}
      />
    </NextIntlClientProvider>,
  );

describe('AvailabilityGrid', () => {
  it('tem uma única parada de Tab e navega pelas setas', () => {
    renderGrid();
    const cells = screen.getAllByRole('button');
    expect(cells.filter((c) => c.tabIndex === 0)).toHaveLength(1);
    cells[0]!.focus();
    fireEvent.keyDown(cells[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(cells[1]);
    fireEvent.keyDown(cells[1]!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(cells[8]); // segunda linha, terça
    fireEvent.keyDown(cells[8]!, { key: 'End' });
    expect(document.activeElement).toBe(cells[13]);
    fireEvent.keyDown(cells[13]!, { key: 'PageUp' });
    expect(document.activeElement).toBe(cells[6]);
  });

  it('descreve cada célula e marca o horário do usuário', async () => {
    const fetchMock = vi.fn(async () => Response.json({ available: true }));
    vi.stubGlobal('fetch', fetchMock);
    renderGrid();
    const cell = screen.getByRole('button', {
      name: /quinta-feira, 12 de novembro, 19h: 1 pessoa disponível \(Bia\)\. Você não está disponível/,
    });
    expect(cell).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(cell);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/groups/g1/availability/range');
    expect(JSON.parse(String(init.body))).toEqual({
      start: '2026-11-12T22:00:00.000Z',
      end: '2026-11-12T23:00:00.000Z',
      available: true,
    });
  });

  it('células de regra semanal não são alteradas pela grade', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    renderGrid();
    const weekly = screen.getByRole('button', {
      name: /sexta-feira, 13 de novembro, 19h.*regra semanal/,
    });
    expect(weekly).toHaveAttribute('aria-disabled', 'true');
    expect(weekly).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(weekly);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('a célula muda no toque, antes de o servidor responder; se o pedido falha, volta', async () => {
    // Quinta, 19h: a Bia está (1); a Ana (quem usa) não.
    const thursday = () =>
      screen
        .getAllByRole('button')
        .find(
          (b) =>
            /quinta-feira/i.test(b.getAttribute('aria-label') ?? '') &&
            /19h/.test(b.getAttribute('aria-label') ?? ''),
        )!;
    let release: (r: Response) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (release = resolve))),
    );
    renderGrid();
    expect(thursday().getAttribute('aria-pressed')).toBe('false');
    expect(thursday().textContent).toBe('1');
    fireEvent.click(thursday());
    // Ainda sem resposta do servidor: já aparece marcada, com a própria pessoa na contagem.
    await waitFor(() => expect(thursday().getAttribute('aria-pressed')).toBe('true'));
    expect(thursday().textContent).toBe('2');
    // O servidor recusa: a célula volta e o erro aparece.
    release(Response.json({ error: { code: 'forbidden', message: 'x' } }, { status: 403 }));
    await waitFor(() => expect(thursday().getAttribute('aria-pressed')).toBe('false'));
    expect(thursday().textContent).toBe('1');
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
  it('toques seguidos em várias células gravam todos, mesmo com o anterior ainda gravando', async () => {
    let release: () => void = () => {};
    const slow = new Promise<void>((r) => (release = r));
    const fetchMock = vi.fn(async () => {
      await slow;
      return Response.json({ available: true });
    });
    vi.stubGlobal('fetch', fetchMock);
    renderGrid();
    const cells = screen
      .getAllByRole('button')
      .filter((c) => c.getAttribute('aria-disabled') !== 'true')
      .slice(0, 3);
    for (const cell of cells) fireEvent.click(cell);
    // Cada célula muda na hora e nenhum toque é descartado (antes, só o primeiro saía).
    for (const cell of cells) expect(cell).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    release();
  });

  it('dois toques na mesma célula gravam em ordem (marca e desmarca)', async () => {
    const bodies: boolean[] = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      bodies.push((JSON.parse(String(init?.body)) as { available: boolean }).available);
      await new Promise((r) => setTimeout(r, 10));
      return Response.json({ available: true });
    });
    vi.stubGlobal('fetch', fetchMock);
    renderGrid();
    const cell = screen.getByRole('button', { name: /quinta-feira, 12 de novembro, 19h/ });
    fireEvent.click(cell);
    fireEvent.click(cell);
    expect(cell).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() => expect(bodies).toEqual([true, false]));
  });

  it('pedido que falha volta a célula e mostra o erro', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ error: { code: 'forbidden', message: 'x' } }, { status: 403 }),
      ),
    );
    renderGrid();
    const cell = screen.getByRole('button', { name: /quinta-feira, 12 de novembro, 19h/ });
    fireEvent.click(cell);
    expect(cell).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(cell).toHaveAttribute('aria-pressed', 'false'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
