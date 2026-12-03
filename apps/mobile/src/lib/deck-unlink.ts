import type { DeckDetail } from '@boramarcar/api-client';
import { Alert } from 'react-native';
import { t } from './i18n';

/** Origem do deck com link (Moxfield/Archidekt), para o aviso; `null` sem vínculo. */
export function linkedSource(deck: Pick<DeckDetail, 'source' | 'sourceUrl' | 'isOwner'>) {
  if (!deck.isOwner || !deck.sourceUrl) return null;
  if (deck.source === 'moxfield') return 'Moxfield';
  if (deck.source === 'archidekt') return 'Archidekt';
  return null;
}

/**
 * Deck importado com link: mudar a lista aqui desvincula da origem (o servidor tira o link, para
 * a sincronização não desfazer as mudanças). Pergunta antes; sem vínculo, só segue.
 */
export function confirmUnlink(source: string | null): Promise<boolean> {
  if (!source) return Promise.resolve(true);
  return new Promise((resolve) =>
    Alert.alert(t('deckUnlinkTitle', { source }), t('deckUnlinkText', { source }), [
      { text: t('deckUnlinkCancel'), style: 'cancel', onPress: () => resolve(false) },
      { text: t('deckUnlinkConfirm'), onPress: () => resolve(true) },
    ]),
  );
}
