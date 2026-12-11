import { TextInput, View } from 'react-native';
import { AppText } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

/** Texto do campo → mulligans (0 a 7) ou `null` (em branco = não registrado). */
export function parseMulligans(text: string | undefined): number | null {
  if (!text?.trim()) return null;
  const n = Number(text);
  return Number.isInteger(n) && n >= 0 && n <= 7 ? n : null;
}

/**
 * Mulligans de cada pessoa na partida (17.9, como no site): um campo curto por pessoa, opcional.
 * Em branco não é zero: a partida fica fora da conta de "vitórias por mulligan".
 */
export function MulliganFields({
  players,
  values,
  onChange,
}: {
  players: readonly { userId: string; name: string }[];
  values: Record<string, string>;
  onChange: (userId: string, value: string) => void;
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 8 }}>
      <AppText style={{ fontWeight: '700' }}>{t('gameMulligans')}</AppText>
      <AppText muted>{t('gameMulligansHint')}</AppText>
      {players.map((p) => (
        <View key={p.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <AppText style={{ flex: 1 }}>{p.name}</AppText>
          <TextInput
            accessibilityLabel={t('gameMulligansOf', { name: p.name })}
            keyboardType="number-pad"
            maxLength={1}
            value={values[p.userId] ?? ''}
            onChangeText={(v) => onChange(p.userId, v.replace(/[^0-7]/g, ''))}
            placeholder="—"
            placeholderTextColor={colors.muted}
            maxFontSizeMultiplier={2}
            style={{
              width: 56,
              minHeight: 44,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 12,
              textAlign: 'center',
              fontSize: 18,
              color: colors.text,
              backgroundColor: colors.background,
            }}
          />
        </View>
      ))}
    </View>
  );
}
