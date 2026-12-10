import type { DeckLine } from '@boramarcar/api-client';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { AppText } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { CardViewer } from './card-viewer';

/**
 * Nome de carta que abre a carta em tela cheia (como o `CardName` do site): busca a carta pelo
 * nome no primeiro toque. Use em toda lista com nome de carta fora do deck (sugestões,
 * alternativas, coleção do grupo).
 */
export function CardNameButton({ name, bold = false }: { name: string; bold?: boolean }) {
  const colors = useColors();
  const [line, setLine] = useState<DeckLine | null>(null);
  const [busy, setBusy] = useState(false);
  const open = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const card = await api.cards.named(name);
      // O visualizador recebe uma "linha"; sem a carta no Scryfall, mostra só o nome.
      setLine({
        key: name,
        name,
        board: 'mainboard',
        quantity: 1,
        proxies: 0,
        foils: 0,
        scryfallId: (card as { scryfallId?: string } | null)?.scryfallId ?? null,
        card: card as DeckLine['card'],
      } as DeckLine);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityHint={t('deckOpenCard', { name })}
        accessibilityState={{ busy }}
        onPress={() => void open()}
        hitSlop={6}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, flexShrink: 1, minHeight: 24 })}
      >
        <AppText
          style={{
            fontWeight: bold ? '600' : '400',
            color: colors.link,
            textDecorationLine: 'underline',
          }}
        >
          {name}
        </AppText>
      </Pressable>
      <CardViewer line={line} onClose={() => setLine(null)} />
    </>
  );
}
