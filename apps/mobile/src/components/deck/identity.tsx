import type { DeckDetail } from '@boramarcar/api-client';
import { formatRules } from '@boramarcar/core/games';
import { useState } from 'react';
import { View } from 'react-native';
import { ConfirmButton } from '@/components/confirm-button';
import { Icon } from '@/components/icons';
import { ManaCost, manaSymbolName } from '@/components/mana';
import { AppText, Button } from '@/components/ui';
import { api } from '@/lib/api';
import { confirmUnlink, linkedSource } from '@/lib/deck-unlink';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

/**
 * Identidade de cor do comandante (11.5), como na página do deck no site: só em formatos com
 * comandante e com o comandante na lista. `null` = o deck não tem essa regra.
 */
export function commanderIdentity(deck: Pick<DeckDetail, 'format' | 'lines'>) {
  const commanders = deck.lines.filter((l) => l.board === 'commander' && l.card);
  if (!formatRules(deck.format).usesCommander || !commanders.length) return null;
  return {
    colors: [...new Set(commanders.flatMap((l) => l.card!.colorIdentity ?? []))],
    label: commanders.map((l) => l.name).join(' & '),
  };
}

/** Cores em símbolos de mana (`{G}{U}`; sem cor, `{C}`). */
export const manaColors = (colors: readonly string[]) =>
  colors.length ? colors.map((c) => `{${c}}`).join('') : '{C}';

/** As cores por extenso, para leitores de tela ("verde, azul"). */
export const colorNames = (colors: readonly string[]) =>
  (colors.length ? colors : ['C']).map(manaSymbolName).join(', ');

/** Selo da carta fora da identidade: ícone, texto e as cores que quebram a regra (não só cor). */
export function OutsideIdentityBadge({ colors }: { colors: readonly string[] }) {
  const palette = useColors();
  if (!colors.length) return null;
  return (
    <View
      // O nome da linha já diz "fora da identidade" com as cores por extenso.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
    >
      <Icon name="warning" size={13} color={palette.danger} />
      <AppText style={{ fontSize: 12, fontWeight: '600', color: palette.danger }}>
        {t('deckIdentityBadge')}
      </AppText>
      <ManaCost cost={manaColors(colors)} size={12} />
    </View>
  );
}

/**
 * Na validação, a carta fora da identidade: as cores e, para o dono, "Mover para Talvez" ou
 * "Remover" (dois toques), como no site.
 */
export function IdentityFix({
  deck,
  name,
  colors,
  onChanged,
}: {
  deck: DeckDetail;
  name: string;
  colors: readonly string[];
  onChanged?: () => Promise<void> | void;
}) {
  const palette = useColors();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const move = async (to: 'maybeboard' | null) => {
    if (!(await confirmUnlink(linkedSource(deck)))) return;
    setBusy(true);
    setError('');
    try {
      await api.decks.moveCard(deck.id, { name, from: 'mainboard', to });
      await onChanged?.();
    } catch {
      setError(t('loadError'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 6, paddingStart: 22 }}>
      <View
        accessible
        accessibilityLabel={`${t('deckIdentityColors')} ${colorNames(colors)}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
      >
        <AppText muted>{t('deckIdentityColors')}</AppText>
        <ManaCost cost={manaColors(colors)} size={14} />
      </View>
      {deck.isOwner && onChanged && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button
            label={t('deckIdentityToMaybe')}
            icon="next"
            variant="secondary"
            accessibilityLabel={t('deckIdentityToMaybeLabel', { name })}
            disabled={busy}
            onPress={() => void move('maybeboard')}
          />
          <ConfirmButton
            label={t('deckIdentityRemove')}
            confirmLabel={t('deckIdentityConfirmRemove')}
            context={name}
            disabled={busy}
            onConfirm={() => move(null)}
          />
        </View>
      )}
      {error ? (
        <AppText accessibilityRole="alert" style={{ color: palette.danger, fontWeight: '600' }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
