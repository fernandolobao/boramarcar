// @vitest-environment jsdom
import { buildWeekGrid } from '@boramarcar/core/availability';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import messages from '../../messages/pt-BR.json';
import { AvailabilityGrid } from './availability-grid';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
const captureMessage = vi.fn();
vi.mock('@sentry/nextjs', () => ({ captureMessage: (...a: unknown[]) => captureMessage(...a) }));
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

  it('diagnóstico (temporário): avisa o Sentry de toque sem clique e de pedido com erro', async () => {
    vi.useFakeTimers();
    try {
      captureMessage.mockReset();
      vi.stubGlobal(
        'fetch',
        vi.fn(async () =>
          Response.json({ error: { code: 'forbidden', message: 'x' } }, { status: 403 }),
        ),
      );
      renderGrid();
      const cell = screen.getAllByRole('button')[0]!;
      // Toque que vira clique: não avisa.
      fireEvent.pointerUp(cell, { pointerType: 'touch' });
      fireEvent.click(cell);
      await vi.advanceTimersByTimeAsync(1500);
      expect(captureMessage).toHaveBeenCalledWith(
        '[grade-disponibilidade] pedido falhou',
        expect.objectContaining({ extra: { status: 403, code: 'forbidden' } }),
      );
      expect(captureMessage).not.toHaveBeenCalledWith(
        '[grade-disponibilidade] toque sem clique',
        expect.anything(),
      );
      // Toque sem clique: avisa depois de 1,2 s.
      fireEvent.pointerUp(cell, { pointerType: 'touch' });
      await vi.advanceTimersByTimeAsync(1300);
      expect(captureMessage).toHaveBeenCalledWith(
        '[grade-disponibilidade] toque sem clique',
        expect.objectContaining({ extra: { pointerType: 'touch' } }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('diagnóstico (temporário): avisa toque cancelado (até 5) e a grade aberta no Samsung Internet', () => {
    captureMessage.mockReset();
    const ua = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue(
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 SamsungBrowser/27.0 Chrome/125.0 Mobile',
      );
    try {
      renderGrid();
      expect(captureMessage).toHaveBeenCalledWith(
        '[grade-disponibilidade] grade aberta',
        expect.objectContaining({ extra: expect.objectContaining({ width: expect.any(Number) }) }),
      );
      const cell = screen.getAllByRole('button')[0]!;
      for (let i = 0; i < 7; i++) {
        fireEvent.pointerDown(cell, { pointerType: 'touch', clientX: 10, clientY: 10 });
        fireEvent.pointerCancel(cell, { pointerType: 'touch', clientX: 13, clientY: 14 });
      }
      const cancels = captureMessage.mock.calls.filter(
        ([m]) => m === '[grade-disponibilidade] toque cancelado',
      );
      expect(cancels).toHaveLength(5);
      expect(cancels[0]![1]).toEqual(
        expect.objectContaining({ extra: { pointerType: 'touch', moved: 5 } }),
      );
    } finally {
      ua.mockRestore();
    }
  });

  it('diagnóstico (temporário): avisa quando um toque na área da grade cai em outro elemento', () => {
    captureMessage.mockReset();
    renderGrid();
    const table = screen.getByRole('grid');
    vi.spyOn(table, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 200,
      width: 200,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    // Toque na própria célula: não avisa.
    fireEvent.pointerDown(screen.getAllByRole('button')[0]!, {
      pointerType: 'touch',
      clientX: 10,
      clientY: 10,
    });
    expect(captureMessage).not.toHaveBeenCalledWith(
      '[grade-disponibilidade] toque na grade caiu fora dela',
      expect.anything(),
    );
    // Toque dentro da área da grade que chega a outro elemento: avisa quem recebeu.
    const other = document.createElement('div');
    other.className = 'stack-card algo';
    document.body.appendChild(other);
    fireEvent.pointerDown(other, { pointerType: 'touch', clientX: 10, clientY: 10 });
    expect(captureMessage).toHaveBeenCalledWith(
      '[grade-disponibilidade] toque na grade caiu fora dela',
      expect.objectContaining({
        extra: expect.objectContaining({ target: 'div.stack-card.algo' }),
      }),
    );
    // Fora da área da grade: não avisa.
    captureMessage.mockReset();
    fireEvent.pointerDown(other, { pointerType: 'touch', clientX: 500, clientY: 500 });
    expect(captureMessage).not.toHaveBeenCalled();
    other.remove();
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
});
