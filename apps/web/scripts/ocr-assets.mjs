/**
 * Copia o leitor de texto (Tesseract.js) para `public/ocr`: o worker e os núcleos WebAssembly
 * com LSTM (o que o modelo `eng` usa), da versão instalada. Rode depois de atualizar o
 * tesseract.js (o worker e o núcleo precisam ser da mesma versão da biblioteca):
 *
 *   node apps/web/scripts/ocr-assets.mjs
 */
import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(web, 'package.json'));
const lib = dirname(require.resolve('tesseract.js/package.json'));
const core = dirname(
  createRequire(join(lib, 'package.json')).resolve('tesseract.js-core/package.json'),
);
const out = join(web, 'public', 'ocr');

copyFileSync(join(lib, 'dist', 'worker.min.js'), join(out, 'worker.min.js'));
rmSync(join(out, 'core'), { recursive: true, force: true });
mkdirSync(join(out, 'core'));
for (const file of readdirSync(core).filter((f) => /^tesseract-core.*-lstm\.wasm\.js$/.test(f)))
  copyFileSync(join(core, file), join(out, 'core', file));
process.stdout.write(`ok: ${readdirSync(join(out, 'core')).join(', ')}\n`);
