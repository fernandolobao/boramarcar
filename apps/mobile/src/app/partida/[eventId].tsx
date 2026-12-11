import { ApiError } from '@boramarcar/api-client';
import {
  acceptsDraftDecks,
  buildSimpleGame,
  GAME_FORMATS,
  isGameFormat,
  type GameFormat,
  type SimpleGameError,
} from '@boramarcar/core/games';
import { tableSupportsFormat } from '@boramarcar/core/table';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { TextField } from '@/components/fields';
import { MulliganFields, parseMulligans } from '@/components/mulligan-fields';
import { formatLabel } from '@/components/table/labels';
import { AppText, Button, Card, ErrorState, Loading, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useAsync } from '@/lib/use-async';
import { Choices } from '@/components/ds/choices';
import { Checkbox } from '@/components/ds/checkbox';

/** Formatos do formulário simples: todos contra todos e duelo (times seguem no site). */
const FORMATS = GAME_FORMATS.filter(tableSupportsFormat);

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Card style={{ gap: 10 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </AppText>
      {hint ? <AppText muted>{hint}</AppText> : null}
      {children}
    </Card>
  );
}

function errorMessage(error: SimpleGameError): string {
  switch (error.code) {
    case 'players':
      return error.min === error.max
        ? t('gameNeedPlayersExact', { count: error.min })
        : t('gameNeedPlayers', { min: error.min, max: error.max });
    case 'result':
      return t('gameNeedResult');
    case 'turn':
      return t('gameTurnInvalid');
    case 'duration':
      return t('gameDurationInvalid');
    case 'teams':
      return t('gameTeamsWeb');
    case 'invalid':
      return t('gameError', { message: error.message });
  }
}

/**
 * Registrar partida pelo formulário (5.4), sem o contador de vida do modo mesa: tipo de jogo, quem
 * jogou (com o deck, na ordem da mesa), vencedor ou empate, quem começou, turno da vitória, duração e
 * observações. As regras são as do servidor (`buildSimpleGame` do core). Partidas em times seguem
 * no site.
 */
export default function RecordGameScreen() {
  const { eventId, gameId } = useLocalSearchParams<{ eventId: string; gameId?: string }>();
  const colors = useColors();
  const setup = useAsync(() => api.table.get(eventId), [eventId]);
  // Editar: carrega a partida do encontro e preenche o formulário uma vez.
  const existing = useAsync(
    () => (gameId ? api.events.get(eventId) : Promise.resolve(null)),
    [eventId, gameId],
  );
  const [format, setFormat] = useState<GameFormat | null>(null);
  const [selected, setSelected] = useState<string[] | null>(null);
  const [decks, setDecks] = useState<Record<string, string | null>>({});
  const [winner, setWinner] = useState<string | null>(null);
  const [first, setFirst] = useState<string | null>(null);
  const [turn, setTurn] = useState('');
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');
  /** Mulligans de cada pessoa (17.9), opcional; em branco = não registrado. */
  const [mulligans, setMulligans] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const game = existing.data?.games.find((g) => g.id === gameId);
    if (!game || filled) return;
    setFilled(true);
    const ordered = [...game.players].sort((a, b) => (a.seat ?? 99) - (b.seat ?? 99));
    if (isGameFormat(game.format)) setFormat(game.format);
    setSelected(ordered.map((p) => p.userId));
    setDecks(Object.fromEntries(ordered.map((p) => [p.userId, p.deckId ?? null])));
    setWinner(game.isDraw ? 'draw' : (game.winners[0]?.userId ?? null));
    setFirst(game.firstPlayerId ?? null);
    setTurn(game.winningTurn ? String(game.winningTurn) : '');
    setDuration(game.durationMinutes ? String(game.durationMinutes) : '');
    setNotes(game.notes ?? '');
    setMulligans(
      Object.fromEntries(
        ordered.map((p) => [p.userId, p.mulligans == null ? '' : String(p.mulligans)]),
      ),
    );
  }, [existing.data, gameId, filled]);

  if (setup.loading || (gameId && existing.loading)) return <Loading />;
  if (setup.error || !setup.data) return <ErrorState error={setup.error} onRetry={setup.refresh} />;
  const data = setup.data;
  if (data.status === 'cancelled') {
    return (
      <View style={{ padding: 16, gap: 16 }}>
        <Stack.Screen options={{ title: t('gameTitle') }} />
        <AppText accessibilityRole="alert">{t('gameCancelled')}</AppText>
        <Button label={t('tableBack')} variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }

  const chosenFormat: GameFormat =
    format ??
    (isGameFormat(data.defaultFormat) && tableSupportsFormat(data.defaultFormat)
      ? data.defaultFormat
      : 'commander');
  const players = selected ?? data.players.filter((p) => p.confirmed).map((p) => p.userId);
  const byId = new Map(data.players.map((p) => [p.userId, p]));
  const nameOf = (userId: string) => byId.get(userId)?.name ?? '';
  /** Decks do jogador neste tipo de jogo: rascunhos só no Draft. */
  const deckChoices = (userId: string) => {
    const p = byId.get(userId);
    if (!p) return [];
    return [
      ...p.decks,
      ...(acceptsDraftDecks(chosenFormat)
        ? p.draftDecks.map((d) => ({ ...d, name: t('tableDraftDeck', { name: d.name }) }))
        : []),
    ];
  };
  // Rascunho escolhido e depois troca de tipo de jogo: não vai junto.
  const validDecks = Object.fromEntries(
    players.map((id) => [
      id,
      deckChoices(id).some((d) => d.id === decks[id]) ? (decks[id] ?? null) : null,
    ]),
  );

  const toggle = (userId: string) => {
    const next = players.includes(userId)
      ? players.filter((id) => id !== userId)
      : [...players, userId];
    setSelected(next);
    if (winner && winner !== 'draw' && !next.includes(winner)) setWinner(null);
    if (first && !next.includes(first)) setFirst(null);
  };

  const save = async () => {
    setError('');
    const built = buildSimpleGame({
      format: chosenFormat,
      playerIds: players,
      decks: validDecks,
      winner,
      firstPlayerId: first,
      winningTurn: turn,
      durationMinutes: duration,
      notes,
    });
    if (!built.ok) return setError(errorMessage(built.error));
    // Mulligans (17.9): opcionais, por pessoa (em branco = não registrado).
    const game = {
      ...built.game,
      players: built.game.players.map((p) => ({
        ...p,
        mulligans: parseMulligans(mulligans[p.userId]),
      })),
    };
    setSaving(true);
    try {
      if (gameId) await api.games.update(gameId, game);
      else await api.games.record(eventId, game);
      // A tela do encontro recarrega ao voltar a ter o foco e mostra a partida nova.
      router.back();
    } catch (e) {
      setError(t('gameError', { message: e instanceof ApiError ? e.message : t('loadError') }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title: t(gameId ? 'gameEditTitle' : 'gameTitle') }} />
      <View>
        <AppText accessibilityRole="header" style={styles.title}>
          {t(gameId ? 'gameEditTitle' : 'gameTitle')}
        </AppText>
        <AppText muted>{data.title}</AppText>
      </View>

      <Section title={t('tableFormat')} hint={t('gameTeamsWeb')}>
        <Choices
          label={t('tableFormat')}
          hideLabel
          value={chosenFormat}
          onChange={setFormat}
          options={FORMATS.map((f) => ({ value: f, label: formatLabel(f) }))}
        />
      </Section>

      <Section title={t('gamePlayers')} hint={t('gamePlayersHint')}>
        {data.players.map((p) => {
          const seat = players.indexOf(p.userId);
          const checked = seat >= 0;
          const label = `${checked ? `${seat + 1}. ` : ''}${p.name}${
            p.confirmed ? ` (${t('tableConfirmed')})` : ''
          }`;
          return (
            <View key={p.userId} style={{ gap: 6 }}>
              <Checkbox
                label={label}
                checked={checked}
                onChange={() => toggle(p.userId)}
                style={{ alignItems: 'flex-start' }}
              />
              {checked && deckChoices(p.userId).length > 0 && (
                <View style={{ paddingStart: 12 }}>
                  <Choices
                    label={t('gameDeckOf', { name: p.name })}
                    hideLabel
                    // '' = sem deck.
                    value={validDecks[p.userId] ?? ''}
                    onChange={(v) =>
                      setDecks((all) => ({ ...all, [p.userId]: v === '' ? null : v }))
                    }
                    options={[{ id: null, name: t('tableNoDeck') }, ...deckChoices(p.userId)].map(
                      (d) => ({
                        value: d.id ?? '',
                        label: d.name,
                      }),
                    )}
                    optionLabel={(o) => `${t('gameDeckOf', { name: p.name })}: ${o.label}`}
                  />
                </View>
              )}
            </View>
          );
        })}
      </Section>

      <Section title={t('gameResult')}>
        {players.length === 0 ? (
          <AppText muted>{t('gameChoosePlayers')}</AppText>
        ) : (
          <Choices
            label={t('gameResult')}
            hideLabel
            orientation="vertical"
            value={winner}
            onChange={setWinner}
            options={[
              ...players.map((userId) => ({
                value: userId,
                label: t('gameWinnerOption', { name: nameOf(userId) }),
              })),
              { value: 'draw', label: t('tableDraw') },
            ]}
          />
        )}
      </Section>

      <Section title={t('gameDetails')}>
        <Choices
          label={t('tableFirstPlayer')}
          // '' = nenhum (sem local / não sei).
          value={first ?? ''}
          onChange={(v) => setFirst(v === '' ? null : v)}
          options={[
            { id: null as string | null, name: t('tableUnknown') },
            ...players.map((id) => ({ id, name: nameOf(id) })),
          ].map((p) => ({ value: p.id ?? '', label: p.name }))}
        />
        <TextField
          label={t('tableWinningTurn')}
          keyboardType="number-pad"
          maxLength={2}
          value={turn}
          onChangeText={setTurn}
        />
        <TextField
          label={t('gameDuration')}
          keyboardType="number-pad"
          maxLength={4}
          value={duration}
          onChangeText={setDuration}
        />
        <TextField
          label={t('gameNotes')}
          maxLength={500}
          multiline
          value={notes}
          onChangeText={setNotes}
        />
        <MulliganFields
          players={players.map((userId) => ({ userId, name: nameOf(userId) }))}
          values={mulligans}
          onChange={(userId, v) => setMulligans((prev) => ({ ...prev, [userId]: v }))}
        />
      </Section>

      {error !== '' && (
        <AppText
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          style={{ color: colors.danger }}
        >
          {error}
        </AppText>
      )}
      <Button label={t('tableSave')} disabled={saving} onPress={() => void save()} />
    </ScrollView>
  );
}
