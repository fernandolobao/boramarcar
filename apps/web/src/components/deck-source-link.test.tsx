// @vitest-environment jsdom
import axe from 'axe-core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import messages from '../../messages/pt-BR.json';
import { DeckSourceLink, useConfirmUnlink } from './deck-source-link';

beforeAll(() => {
  // jsdom não implementa <dialog>.showModal/close.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(cleanup);

function Editor({ onChange }: { onChange: (ok: boolean) => void }) {
  const confirmUnlink = useConfirmUnlink();
  return (
    <button type="button" onClick={() => void confirmUnlink().then(onChange)}>
      Mudar a lista
    </button>
  );
}

const renderWith = (linked: boolean, onChange: (ok: boolean) => void) =>
  render(
    <NextIntlClientProvider locale="pt-BR" messages={messages} timeZone="America/Sao_Paulo">
      <main>
        <DeckSourceLink source="Moxfield" linked={linked}>
          <Editor onChange={onChange} />
        </DeckSourceLink>
      </main>
    </NextIntlClientProvider>,
  );

describe('deck importado: aviso de desvincular da origem', () => {
  it('pergunta antes da primeira mudança; confirmado, não pergunta de novo', async () => {
    const onChange = vi.fn();
    const { container } = renderWith(true, onChange);
    fireEvent.click(screen.getByRole('button', { name: 'Mudar a lista' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Desvincular do Moxfield?' });
    expect(dialog.textContent).toMatch(/deixa de sincronizar com o Moxfield/);
    const results = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    });
    expect(results.violations.map((v) => v.id)).toEqual([]);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Desvincular e alterar' }));
    });
    expect(onChange).toHaveBeenLastCalledWith(true);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Mudar a lista' }));
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith(true);
  });

  it('cancelar não muda nada; sem vínculo, não pergunta', async () => {
    const onChange = vi.fn();
    renderWith(true, onChange);
    fireEvent.click(screen.getByRole('button', { name: 'Mudar a lista' }));
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    });
    expect(onChange).toHaveBeenLastCalledWith(false);
    cleanup();
    const free = vi.fn();
    renderWith(false, free);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Mudar a lista' }));
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(free).toHaveBeenCalledWith(true);
  });
});
