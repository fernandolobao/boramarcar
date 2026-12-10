import type { AnnouncementFormat } from '@boramarcar/core';

/**
 * O texto de um aviso: texto simples (com as quebras de linha) ou texto rico. O HTML do texto rico
 * já foi limpo pelo servidor ao gravar (lista branca em `server/rich-text.ts`), por isso pode ser
 * mostrado como está.
 */
export function AnnouncementBody({
  body,
  format,
  className = '',
}: {
  body: string;
  format: AnnouncementFormat;
  className?: string;
}) {
  if (format === 'html')
    return (
      <div
        className={`rich-text ${className}`}
        // HTML já limpo pela lista branca do servidor ao gravar.
        dangerouslySetInnerHTML={{ __html: body }}
      />
    );
  return <span className={`block whitespace-pre-line ${className}`}>{body}</span>;
}
