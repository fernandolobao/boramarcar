import {
  tableDurationMinutes,
  tableGamePlayers,
  tableResult,
  type TableState,
} from '@boramarcar/core/table';
import { useState } from 'react';
import { MulliganFields, parseMulligans } from '@/components/mulligan-fields';
import { ScrollView, TextInput } from 'react-native';
import { AppText, Button, Card, styles as ui } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { Choices } from '@/components/ds/choices';

/** Conferir o resultado sugerido pelo contador e registrar a partida no encontro. */
export function TableFinishScreen({
  eventId,
  state,
  onBack,
  onSaved,
  tournament,
}: {
  eventId: string;
  state: TableState;
  onBack: () => void;
  onSaved: () => void;
  /** Mesa de torneio (9.1): o resultado vai para a mesa (e de lá vira partida do grupo). */
  tournament?: { id: string; tableId: string; entrantOf: Record<string, string> };
}) {
  const colors = useColors();
  const result = tableResult(state);
  const order = new Map(result.eliminated.map((e) => [e.userId, e.order]));
  const [winner, setWinner] = useState<string>(result.winnerId ?? '');
  const [first, setFirst] = useState(state.firstPlayerId ?? '');
  const [turn, setTurn] = useState('');
  /** Mulligans de cada pessoa (17.9), opcional; em branco = não registrado. */
  const [mulligans, setMulligans] = useState<Record<string, string>>({});
  /** Mesa equilibrada (17.4): a opinião da mesa, opcional (fora das mesas de torneio). */
  const [balance, setBalance] = useState<'balanced' | 'dominated' | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const turnValue = turn ? Number(turn) : null;
  const turnValid =
    turnValue === null || (Number.isInteger(turnValue) && turnValue >= 1 && turnValue <= 99);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const details = {
        firstPlayerId: first || null,
        winningTurn: turnValue,
        durationMinutes: tableDurationMinutes(state),
      };
      if (tournament) {
        await api.tournaments.report(tournament.id, tournament.tableId, {
          gameWins: winner === 'draw' ? {} : { [tournament.entrantOf[winner]!]: 1 },
          gameDraws: winner === 'draw' ? 1 : 0,
          details,
        });
      } else {
        await api.games.record(eventId, {
          format: state.format,
          ...details,
          balance,
          players: tableGamePlayers(state, winner === 'draw' ? null : winner).map((p) => ({
            ...p,
            mulligans: parseMulligans(mulligans[p.userId]),
          })),
        });
      }
      onSaved();
    } catch {
      setError(t('tableSaveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <AppText accessibilityRole="header" style={ui.title}>
        {t('tableFinishTitle')}
      </AppText>
      <Card>
        <AppText accessibilityRole="header" style={ui.sectionTitle}>
          {t('tableWinner')}
        </AppText>
        <AppText muted>{t('tableWinnerHint')}</AppText>
        <Choices
          label={t('tableWinner')}
          hideLabel
          orientation="vertical"
          value={winner || null}
          onChange={setWinner}
          options={[
            ...state.players.map((p) => ({
              value: p.userId,
              label: p.name,
              description: [
                t('tableLifeShort', { life: p.life }),
                order.has(p.userId) ? t('tableOutOrder', { order: order.get(p.userId)! }) : '',
              ]
                .filter(Boolean)
                .join(' · '),
            })),
            { value: 'draw', label: t('tableDraw') },
          ]}
        />
      </Card>

      <Card>
        <AppText accessibilityRole="header" style={ui.sectionTitle}>
          {t('tableFirstPlayer')}
        </AppText>
        <Choices
          label={t('tableFirstPlayer')}
          hideLabel
          // '' = não sei quem começou.
          value={first}
          onChange={setFirst}
          options={[{ userId: '', name: t('tableUnknown') }, ...state.players].map((p) => ({
            value: p.userId,
            label: p.name,
          }))}
        />
      </Card>

      <Card>
        <AppText accessibilityRole="header" style={ui.sectionTitle}>
          {t('tableWinningTurn')}
        </AppText>
        <TextInput
          accessibilityLabel={t('tableWinningTurn')}
          keyboardType="number-pad"
          maxLength={2}
          value={turn}
          onChangeText={setTurn}
          maxFontSizeMultiplier={2}
          style={{
            minHeight: 44,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 12,
            paddingHorizontal: 12,
            fontSize: 18,
            color: colors.text,
            backgroundColor: colors.background,
          }}
        />
        <AppText muted>{t('tableDuration', { minutes: tableDurationMinutes(state) })}</AppText>
      </Card>

      {!tournament && (
        <Card>
          <MulliganFields
            players={state.players}
            values={mulligans}
            onChange={(userId, v) => setMulligans((prev) => ({ ...prev, [userId]: v }))}
          />
        </Card>
      )}

      {!tournament && (
        <Card style={{ gap: 6 }}>
          <AppText accessibilityRole="header" style={ui.sectionTitle}>
            {t('tableBalanceQuestion')}
          </AppText>
          <AppText muted>{t('tableBalanceHint')}</AppText>
          <Choices
            label={t('tableBalanceQuestion')}
            hideLabel
            value={balance}
            onChange={setBalance}
            options={[
              { value: 'balanced' as const, label: t('tableBalanceBalanced') },
              { value: 'dominated' as const, label: t('tableBalanceDominated') },
            ]}
          />
        </Card>
      )}

      <AppText
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        style={{ color: colors.danger }}
      >
        {error}
      </AppText>
      <Button
        label={t('tableSave')}
        disabled={saving || !winner || !turnValid}
        onPress={() => void save()}
      />
      <Button label={t('tableBackToTable')} variant="secondary" onPress={onBack} />
    </ScrollView>
  );
}
