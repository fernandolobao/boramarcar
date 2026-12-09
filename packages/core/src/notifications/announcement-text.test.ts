import { describe, expect, it } from 'vitest';
import { announcementText } from './index';

describe('aviso em texto simples', () => {
  it('texto continua igual', () => {
    expect(announcementText('Linha 1\nLinha 2')).toBe('Linha 1\nLinha 2');
  });

  it('HTML vira linhas: parágrafos, listas, quebras, imagens pelo texto alternativo', () => {
    const html =
      '<h2>Novidades</h2><p style="text-align: center"><strong>Negrito</strong> e <em>itálico</em> &amp; <u>sublinhado</u></p><ul><li><p>Um</p></li><li><p>Dois</p></li></ul><p>Veja<br>a <a href="https://arcanakin.com.br">loja</a></p><img src="https://x.public.blob.vercel-storage.com/a.webp" alt="Mesa cheia">';
    expect(announcementText(html, 'html')).toBe(
      'Novidades\nNegrito e itálico & sublinhado\n• Um\n• Dois\n\nVeja\na loja\nMesa cheia',
    );
  });
});
