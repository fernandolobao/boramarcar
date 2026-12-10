import { ApiError } from '@boramarcar/api-client';
import { formatRules, GAME_FORMATS, type GameFormat } from '@boramarcar/core/games';
import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { CardSuggestions, useCardSuggestions } from '@/components/deck/card-suggestions';
import { Checkbox } from '@/components/ds/checkbox';
import { Choices } from '@/components/ds/choices';
import { TextField } from '@/components/fields';
import { formatLabel } from '@/components/table/labels';
import { AppText, Button, Card, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';

/**
 * Deck do zero (11.1, paridade com /decks/novo): nome, tipo de jogo e, se o formato tiver, o
 * comandante. Começa como rascunho (11.2); as cartas entram depois, pelo editor do deck.
 */
export default function NewDeckScreen() {
  const [name, setName] = useState('');
  const [format, setFormat] = useState<GameFormat>('commander');
  const [commander, setCommander] = useState('');
  const [suggestions, setSuggestions] = useCardSuggestions(commander);
  const [draft, setDraft] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const usesCommander = formatRules(format).usesCommander;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const deck = await api.decks.create({
        name: name.trim(),
        format,
        commander: usesCommander && commander.trim() ? commander.trim() : undefined,
        draft,
      });
      router.replace({ pathname: '/decks/[id]', params: { id: deck.id } });
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'not_found'
          ? t('deckCreateCommanderNotFound', { name: commander.trim() })
          : e instanceof ApiError
            ? e.message
            : t('loadError'),
      );
      setBusy(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title: t('deckCreateTitle') }} />
      <View style={{ gap: 4 }}>
        <AppText accessibilityRole="header" style={[styles.title, { marginBottom: 0 }]}>
          {t('deckCreateTitle')}
        </AppText>
        <AppText muted>{t('deckCreateIntro')}</AppText>
      </View>
      <Card style={{ gap: 14 }}>
        <TextField
          label={t('deckImportName')}
          value={name}
          onChangeText={setName}
          maxLength={120}
        />
        <Choices
          label={t('deckFormat')}
          value={format}
          onChange={setFormat}
          options={GAME_FORMATS.map((f) => ({ value: f, label: formatLabel(f) }))}
        />
        {/* Só nos formatos com comandante (Commander, Brawl, Oathbreaker…). */}
        {usesCommander && (
          <View style={{ gap: 8 }}>
            <TextField
              label={t('deckCreateCommander')}
              hint={t('deckCreateCommanderHint')}
              value={commander}
              onChangeText={setCommander}
              autoCorrect={false}
              autoCapitalize="words"
              maxLength={200}
            />
            <CardSuggestions
              suggestions={suggestions}
              onPick={(picked) => {
                setCommander(picked);
                setSuggestions([]);
              }}
            />
          </View>
        )}
        <Checkbox label={t('deckDraftStart')} checked={draft} onChange={setDraft} />
        <AppText muted>{t('deckDraftCreateHint')}</AppText>
        <Button
          label={busy ? t('deckCreating') : t('deckCreateSubmit')}
          icon="add"
          disabled={busy || name.trim().length === 0}
          onPress={() => void submit()}
        />
        {error ? (
          <AppText accessibilityRole="alert" style={{ fontWeight: '600' }}>
            {error}
          </AppText>
        ) : null}
      </Card>
      <Button
        label={t('deckCreateOrImport')}
        variant="secondary"
        icon="upload"
        onPress={() => router.replace('/decks/importar')}
      />
    </ScrollView>
  );
}
