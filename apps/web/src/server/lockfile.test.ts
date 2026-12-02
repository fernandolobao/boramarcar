import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const lockfile = readFileSync(new URL('../../../../pnpm-lock.yaml', import.meta.url), 'utf8');

describe('pnpm-lock.yaml', () => {
  it('uma cópia só do Vitest (duas cópias quebram os mocks e o expect, com erros sem sentido)', () => {
    // Na seção `snapshots`, cada combinação de dependências do Vitest vira uma entrada. Mais de
    // uma = alguma atualização trouxe outra versão de @types/node (ou parecido) para um pacote.
    // Correção: fixar a versão em `pnpm.overrides` (package.json da raiz).
    const snapshots = lockfile.slice(lockfile.indexOf('\nsnapshots:\n'));
    const copies = snapshots.split('\n').filter((line) => /^ {2}vitest@/.test(line));
    expect(copies, copies.join('\n')).toHaveLength(1);
  });
});
