// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isOwnEvent } from './own-close';

function Nested({
  outer,
  inner,
  guarded,
}: {
  outer: () => void;
  inner: () => void;
  guarded: boolean;
}) {
  return (
    <dialog
      data-testid="outer"
      onClose={(e) => {
        if (!guarded || isOwnEvent(e)) outer();
      }}
    >
      <dialog data-testid="inner" onClose={inner} />
    </dialog>
  );
}

afterEach(cleanup);

describe('isOwnEvent', () => {
  it('sem ele, fechar o diálogo de dentro aciona o onClose do de fora (o bug do scanner)', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(<Nested outer={outer} inner={inner} guarded={false} />);
    fireEvent(screen.getByTestId('inner'), new Event('close'));
    expect(inner).toHaveBeenCalledOnce();
    expect(outer).toHaveBeenCalledOnce();
  });

  it('com ele, o de fora só reage ao próprio fechamento', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(<Nested outer={outer} inner={inner} guarded />);
    fireEvent(screen.getByTestId('inner'), new Event('close'));
    expect(inner).toHaveBeenCalledOnce();
    expect(outer).not.toHaveBeenCalled();
    fireEvent(screen.getByTestId('outer'), new Event('close'));
    expect(outer).toHaveBeenCalledOnce();
  });
});
