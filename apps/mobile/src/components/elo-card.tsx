import {
  ELO_K,
  ELO_MIN_EVENT_PLAYERS,
  ELO_PROVISIONAL_GAMES,
  ELO_START,
} from '@boramarcar/core/ranking';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppText, Card, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useAsync } from '@/lib/use-async';

/** "+16" / "−5" / "0": o sinal em texto (não só na cor). */
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/** Linha que abre e fecha um trecho (como o `<details>` do site). */
function Disclosure({
  label,
  open,
  onToggle,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={onToggle}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
    >
      <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
        <Icon name="chevronDown" color={colors.text} />
      </View>
      <AppText style={{ fontWeight: '600' }}>{label}</AppText>
    </Pressable>
  );
}

/**
 * Rating (ELO) no Ranking do app, como no site: só para análise (a ordem do ranking continua pelos
 * pontos), com a explicação à vista e "Como funciona" recolhido; decks também recolhidos.
 */
export function EloCard({ groupId }: { groupId: string }) {
  const colors = useColors();
  const elo = useAsync(() => api.ranking.elo(groupId), [groupId]);
  const [how, setHow] = useState(false);
  const [decks, setDecks] = useState(false);
  const data = elo.data;
  if (!data) return null;
  return (
    <Card style={{ gap: 10 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t('eloTitle')}
      </AppText>
      <AppText>{t('eloIntro')}</AppText>
      <AppText muted>{t('eloAnalysisOnly')}</AppText>
      <Disclosure label={t('eloHowTitle')} open={how} onToggle={() => setHow((v) => !v)} />
      {how && (
        <View style={{ gap: 6 }}>
          {[
            t('eloHowStart', { start: ELO_START }),
            t('eloHowWin'),
            t('eloHowPod', { k: ELO_K }),
            t('eloHowEvents', { min: ELO_MIN_EVENT_PLAYERS }),
            t('eloHowSeason', { games: ELO_PROVISIONAL_GAMES }),
            t('eloHowDecks'),
            t('eloHowExample'),
          ].map((line) => (
            <AppText key={line}>• {line}</AppText>
          ))}
        </View>
      )}
      {data.people.length === 0 ? (
        <AppText>{t('eloEmpty', { min: ELO_MIN_EVENT_PLAYERS })}</AppText>
      ) : (
        <>
          <AppText muted>{t('eloCounted', { counted: data.counted, total: data.total })}</AppText>
          {data.people.map((p) => (
            <Pressable
              key={p.userId}
              accessibilityRole="link"
              accessibilityLabel={t('eloRow', {
                name: p.name,
                rating: p.rating,
                games: p.games,
                last: signed(p.last),
              })}
              onPress={() => router.push({ pathname: '/jogadores/[id]', params: { id: p.userId } })}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                minHeight: 44,
                borderTopWidth: 1,
                borderTopColor: colors.line,
              }}
            >
              <AppText style={{ flex: 1, fontWeight: '600' }}>{p.name}</AppText>
              {/* "provisório" embaixo do número: os números ficam alinhados. */}
              <View style={{ alignItems: 'flex-end' }}>
                <AppText style={{ fontVariant: ['tabular-nums'] }}>{p.rating}</AppText>
                {p.provisional ? (
                  <AppText muted style={{ fontSize: 12 }}>
                    {t('eloProvisional')}
                  </AppText>
                ) : null}
              </View>
              <AppText muted style={{ width: 40, textAlign: 'right' }}>
                {signed(p.last)}
              </AppText>
            </Pressable>
          ))}
        </>
      )}
      {data.decks.length > 0 && (
        <>
          <Disclosure
            label={t('eloDecksTitle', { count: data.decks.length })}
            open={decks}
            onToggle={() => setDecks((v) => !v)}
          />
          {decks &&
            data.decks.map((d) => (
              <Pressable
                key={d.deckId}
                accessibilityRole="link"
                accessibilityLabel={t('eloDeckRow', {
                  name: d.name,
                  owner: d.ownerName,
                  rating: d.rating,
                  games: d.games,
                })}
                onPress={() => router.push({ pathname: '/decks/[id]', params: { id: d.deckId } })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}
              >
                <View style={{ flex: 1 }}>
                  <AppText style={{ fontWeight: '600' }}>{d.name}</AppText>
                  <AppText muted>{d.ownerName}</AppText>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <AppText style={{ fontVariant: ['tabular-nums'] }}>{d.rating}</AppText>
                  {d.provisional ? (
                    <AppText muted style={{ fontSize: 12 }}>
                      {t('eloProvisional')}
                    </AppText>
                  ) : null}
                </View>
              </Pressable>
            ))}
        </>
      )}
    </Card>
  );
}
