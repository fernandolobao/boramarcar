import { Stack, useLocalSearchParams } from 'expo-router';
import { RefreshControl } from 'react-native';
import { deckFlow } from '@boramarcar/tokens/flow';
import { Aura } from '@/components/aura';
import { StackScrollView } from '@/components/stack';
import { DeckBody } from '@/components/deck/deck-body';
import { DeckTools } from '@/components/deck/deck-tools';
import { PublishDeck } from '@/components/deck/publish-deck';
import { MissingCards } from '@/components/missing-cards';
import { DeckPerformanceCard } from '@/components/deck/deck-performance';
import { AppText, ErrorState, Loading } from '@/components/ui';
import { api } from '@/lib/api';
import { useAsync } from '@/lib/use-async';
import { useLayout } from '@/lib/layout';
import { useState } from 'react';
import { t } from '@/lib/i18n';

/** Deck no app (5.8): seções em pilha de cartas (nota, validação, curva, funções e cartas). */
export default function DeckScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deck = useAsync(() => api.decks.get(id), [id]);
  const layout = useLayout();
  const [published, setPublished] = useState(false);
  if (deck.loading) return <Loading />;
  if (deck.error || !deck.data) return <ErrorState error={deck.error} onRetry={deck.refresh} />;
  const { analysis } = deck.data;
  // Fluxo de mana nas cores do deck, no peso dos símbolos de mana (base de mana da análise).
  const manaBase = (analysis as { manaBase?: { color: string; pips: number }[] }).manaBase ?? [];
  const flow = deckFlow(
    analysis.colorIdentity,
    Object.fromEntries(manaBase.map((row) => [row.color, row.pips])),
  );
  return (
    <>
      <Aura stops={flow} />
      <StackScrollView
        // Tablet: análise e cartas lado a lado (sem a pilha, que é de uma coluna só).
        stacked={!layout.wide}
        contentContainerStyle={[layout.contentStyle, { gap: 16 }]}
        refreshControl={<RefreshControl refreshing={deck.refreshing} onRefresh={deck.refresh} />}
      >
        <Stack.Screen options={{ title: deck.data.name }} />
        {deck.data.isOwner && deck.data.status === 'draft' && (
          <PublishDeck
            deck={deck.data}
            onPublished={async () => {
              await deck.refresh();
              setPublished(true);
            }}
          />
        )}
        {published && deck.data.status === 'published' && (
          <AppText accessibilityRole="alert" style={{ fontWeight: '600' }}>
            {t('deckPublished')}
          </AppText>
        )}
        {/* Procuro / Tenho (17.5): o que falta neste deck, com quem tem. */}
        {deck.data.isOwner && <MissingCards deckId={deck.data.id} />}
        <DeckBody deck={deck.data} onChanged={() => deck.refresh()} />
        {/* Desempenho nas partidas (17.9): só partidas dos grupos de quem vê. */}
        <DeckPerformanceCard deckId={deck.data.id} />
        {deck.data.isOwner && (
          <DeckTools
            key={`${deck.data.name}-${deck.data.format}-${deck.data.visibility}`}
            deck={deck.data}
            index={99}
            onChanged={() => void deck.refresh()}
          />
        )}
      </StackScrollView>
    </>
  );
}
