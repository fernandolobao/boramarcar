// @vitest-environment jsdom
import axe from 'axe-core';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { scoreArcana, type SimCardInput } from '@boramarcar/core/arcana';
import cards from '../../../../packages/core/src/arcana/__fixtures__/cards.json';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import messages from '../../messages/pt-BR.json';
import messagesEn from '../../messages/en.json';
import { ArcanaBracket } from './arcana-bracket';

const api = vi.fn();
vi.mock('@/lib/api', () => ({ api: (...args: unknown[]) => api(...args) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/decks/d1',
}));
afterEach(() => {
  cleanup();
  api.mockReset();
});

const real = (name: string) => cards.find((c) => c.name === name) as SimCardInput;
const library = [
  ...Array.from({ length: 36 }, () => real('Forest')),
  ...['Sol Ring', 'Cultivate', 'Beast Within', 'Craterhoof Behemoth', 'Worldly Tutor'].map(real),
  ...Array.from({ length: 58 }, () => real('Grizzly Bears')),
];
const commander = { ...real('Llanowar Elves'), typeLine: 'Legendary Creature — Elf Druid' };
const view = (isOwner: boolean) => ({
  arcana: {
    result: scoreArcana({ commanders: [commander], library, colorIdentity: ['G'] }, { games: 50 }),
    ownerEngine: false,
    isOwner,
    candidates: ['Craterhoof Behemoth', 'Llanowar Elves', 'Sol Ring'],
  },
});

const renderTab = () =>
  render(
    <NextIntlClientProvider locale="pt-BR" messages={messages} timeZone="America/Sao_Paulo">
      <main>
        <ArcanaBracket deckId="d1" />
      </main>
    </NextIntlClientProvider>,
  );

async function violations(container: HTMLElement) {
  const results = await axe.run(container, {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    },
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`);
}

describe('Bracket Arcana (aba)', () => {
  it('seis notas em texto, o porquê aberto e o editor do motor, sem violações', async () => {
    api.mockResolvedValue(view(true));
    const { container } = renderTab();
    await screen.findByRole('heading', { name: 'Motor do deck' });
    for (const name of [
      'Velocidade',
      'Força',
      'Interação',
      'Proteção',
      'Resiliência',
      'Consistência',
    ])
      expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    // O hexágono é decorativo (as notas estão em texto).
    expect(screen.getByTestId('arcana-hexagon').getAttribute('aria-hidden')).toBe('true');
    for (const d of container.querySelectorAll('details')) d.open = true;
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar motor' }));
    expect(screen.getByRole('group', { name: 'Peças do motor' })).toBeTruthy();
    expect(await violations(container)).toEqual([]);
  });

  it('o dono salva o motor escolhido; quem não é dono não vê "Ajustar motor"', async () => {
    api.mockResolvedValue(view(true));
    renderTab();
    fireEvent.click(await screen.findByRole('button', { name: 'Ajustar motor' }));
    for (const box of screen.getAllByRole('checkbox', { checked: true })) fireEvent.click(box);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sol Ring' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar motor' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/api/v1/decks/d1/arcana', {
        method: 'PUT',
        body: { cards: ['Sol Ring'] },
      }),
    );
    cleanup();
    api.mockResolvedValue(view(false));
    renderTab();
    await screen.findByRole('heading', { name: 'Motor do deck' });
    expect(screen.queryByRole('button', { name: 'Ajustar motor' })).toBeNull();
  });

  it('calculando: orbe de mana decorativo e o texto num status, sem violações', async () => {
    api.mockReturnValue(new Promise(() => {}));
    const { container } = renderTab();
    expect(screen.getByRole('status').textContent).toMatch(/Calculando o Bracket Arcana/);
    const orb = container.querySelector<HTMLElement>('.mana-orb');
    expect(orb?.getAttribute('aria-hidden')).toBe('true');
    expect(orb?.dataset.state).toBe('working');
    expect(await violations(container)).toEqual([]);
  });

  it('erro ao carregar: aviso com "Tentar de novo"', async () => {
    api.mockRejectedValue(new Error('falhou'));
    renderTab();
    expect((await screen.findByRole('alert')).textContent).toMatch(/Não foi possível/);
  });

  it('todo indicador que o core calcula tem rótulo em pt-BR e en', () => {
    // O next-intl só avisa quando a mensagem falta; este teste falha (indicador novo no core
    // precisa do rótulo na aba).
    const keys = view(true).arcana.result.axes.flatMap((a) => a.indicators.map((i) => i.key));
    const label = (m: typeof messages, key: string) =>
      key
        .split('.')
        .reduce<unknown>(
          (node, part) => (node as Record<string, unknown> | undefined)?.[part],
          m.decks.arcana.indicators,
        );
    for (const key of keys) {
      expect(typeof label(messages, key), `pt-BR: ${key}`).toBe('string');
      expect(typeof label(messagesEn as typeof messages, key), `en: ${key}`).toBe('string');
    }
  });

  it('"discorda de alguma nota?": escolhe o eixo e o sentido, envia e confirma, sem violações', async () => {
    api.mockResolvedValueOnce(view(false)).mockResolvedValueOnce({ feedback: { id: 'f1' } });
    const { container } = renderTab();
    const open = await screen.findByRole('button', { name: 'Discordo de uma nota' });
    expect(open.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(open);
    expect(open.getAttribute('aria-expanded')).toBe('true');
    expect(await violations(container)).toEqual([]);
    fireEvent.change(screen.getByRole('combobox', { name: 'Nota' }), {
      target: { value: 'power' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Mais baixa' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Por quê? (opcional)' }), {
      target: { value: 'Só ataca com o comandante.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    const power = view(false).arcana.result.axes.find((a) => a.axis === 'power')!.score;
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/api/v1/decks/d1/arcana/feedback', {
        method: 'POST',
        body: {
          axis: 'power',
          direction: 'lower',
          score: power,
          engine: view(false).arcana.result.engine.cards,
          comment: 'Só ataca com o comandante.',
        },
      }),
    );
    expect(
      (
        await screen.findByText('Obrigado! Recebemos a sua opinião sobre a nota de Força.')
      ).getAttribute('role'),
    ).toBe('status');
  });
});
