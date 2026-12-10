import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';

export interface CardSuggestion {
  name: string;
  printedName: string | null;
}

/**
 * Sugestões de nome de carta enquanto se digita (a partir de 2 letras, com uma pausa de 400 ms).
 * `identity` (ex.: `WU`; `C` = incolor): só cartas da identidade do comandante (11.5).
 */
export function useCardSuggestions(query: string, identity?: string) {
  const [suggestions, setSuggestions] = useState<CardSuggestion[]>([]);
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) return setSuggestions([]);
    const timer = setTimeout(() => {
      api.cards
        .autocomplete(text, identity)
        .then((found) => setSuggestions(found.filter((s) => s.name !== text).slice(0, 6)))
        .catch(() => setSuggestions([]));
    }, 400);
    return () => clearTimeout(timer);
  }, [query, identity]);
  return [suggestions, setSuggestions] as const;
}

/** Botões com as sugestões: tocar escolhe o nome (em inglês, o que o servidor procura). */
export function CardSuggestions({
  suggestions,
  onPick,
}: {
  suggestions: readonly CardSuggestion[];
  onPick: (name: string) => void;
}) {
  if (!suggestions.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {suggestions.map((s) => {
        const label = s.printedName ? `${s.printedName} (${s.name})` : s.name;
        return (
          <Button
            key={s.name}
            label={label}
            variant="secondary"
            accessibilityLabel={t('collectionUseSuggestion', { name: label })}
            onPress={() => onPick(s.name)}
          />
        );
      })}
    </View>
  );
}
