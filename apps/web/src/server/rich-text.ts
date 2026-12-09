import 'server-only';
import { isOwnUpload } from '@boramarcar/core/images';
import sanitizeHtml from 'sanitize-html';

/**
 * Limpa o HTML do editor de texto rico (avisos do `/admin`) antes de gravar: lista branca de tags,
 * atributos e estilos. Fica só o que o editor produz (negrito, itálico, sublinhado, riscado,
 * títulos, listas, citação, links, imagens e alinhamento); qualquer outra coisa (script, iframe,
 * eventos `on…`, `javascript:`, estilos além do alinhamento) sai. Links abrem em outra aba, sem
 * passar a página de origem; imagens só as enviadas para o ArcanaKin (Vercel Blob).
 */
export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      'p',
      'br',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'h2',
      'h3',
      'ul',
      'ol',
      'li',
      'blockquote',
      'a',
      'img',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt'],
      p: ['style'],
      h2: ['style'],
      h3: ['style'],
    },
    allowedStyles: {
      '*': { 'text-align': [/^(left|center|right|justify)$/] },
    },
    allowedSchemes: ['https', 'http', 'mailto'],
    allowedSchemesByTag: { img: ['https'] },
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          href: attribs.href ?? '',
          target: '_blank',
          rel: 'noopener noreferrer nofollow',
        },
      }),
    },
    exclusiveFilter: (frame) =>
      frame.tag === 'img' && !isOwnUpload(frame.attribs.src) ? true : false,
  });
}
