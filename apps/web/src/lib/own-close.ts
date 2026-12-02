import type { SyntheticEvent } from 'react';

/**
 * Para o `onClose` de um `<dialog>`: o evento é do próprio diálogo? O React repassa o `close` de
 * um diálogo aninhado (mesmo num portal) para os diálogos de fora na árvore de componentes:
 * fechar o "Trocar edição" fechava a leitura pela câmera inteira (e perdia a lista). Uso:
 * `onClose={(e) => { if (!isOwnEvent(e)) return; ... }}`.
 */
export function isOwnEvent(e: SyntheticEvent) {
  return e.target === e.currentTarget;
}
