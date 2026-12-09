import { describe, expect, it, vi } from 'vitest';
import { sanitizeRichText } from './rich-text';

vi.mock('server-only', () => ({}));

const IMG = 'https://abc.public.blob.vercel-storage.com/announcements/x.webp';

describe('texto rico dos avisos', () => {
  it('mantém a formatação do editor (negrito, itálico, sublinhado, listas, alinhamento)', () => {
    const html =
      '<h2 style="text-align: center">Título</h2><p><strong>a</strong> <em>b</em> <u>c</u> <s>d</s></p><ul><li><p>um</p></li></ul><blockquote><p>citação</p></blockquote>';
    expect(sanitizeRichText(html)).toBe(html.replace('text-align: center', 'text-align:center'));
  });

  it('tira script, eventos, javascript: e estilos que não são alinhamento', () => {
    const out = sanitizeRichText(
      '<p style="color: red; text-align: right" onclick="x()">oi</p><script>alert(1)</script><a href="javascript:alert(1)">x</a><iframe src="https://e.com"></iframe>',
    );
    expect(out).toBe(
      '<p style="text-align:right">oi</p><a target="_blank" rel="noopener noreferrer nofollow">x</a>',
    );
  });

  it('links abrem em outra aba sem passar a origem; imagens só as enviadas ao ArcanaKin', () => {
    expect(sanitizeRichText('<a href="https://wizards.com" target="_self">site</a>')).toBe(
      '<a href="https://wizards.com" target="_blank" rel="noopener noreferrer nofollow">site</a>',
    );
    expect(sanitizeRichText(`<img src="${IMG}" alt="Mesa" onerror="x()">`)).toBe(
      `<img src="${IMG}" alt="Mesa" />`,
    );
    expect(sanitizeRichText('<p>a</p><img src="https://evil.example/p.gif" alt="">')).toBe(
      '<p>a</p>',
    );
  });
});
