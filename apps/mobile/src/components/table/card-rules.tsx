import type { CardRules as CardRulesView } from '@boramarcar/api-client';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { CardSuggestions, useCardSuggestions } from '@/components/deck/card-suggestions';
import { TextField } from '@/components/fields';
import { Icon } from '@/components/icons';
import { learnLocale } from '@/components/learn';
import { ManaText } from '@/components/mana';
import { AppText, Button } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

const KIND = {
  triggered: 'rulesKindTriggered',
  activated: 'rulesKindActivated',
  static: 'rulesKindStatic',
} as const;

/**
 * Regras de uma carta no modo mesa (17.10, como no site): procurar pelo nome (ou tocar num
 * comandante da mesa) e ver o texto (em português quando houver), cada habilidade com a condição
 * (ou o custo) separada do efeito, as palavras-chave e as decisões oficiais (em inglês).
 */
export function CardRules({ commanders }: { commanders: readonly string[] }) {
  const colors = useColors();
  const [name, setName] = useState('');
  const [suggestions, setSuggestions] = useCardSuggestions(name);
  const [view, setView] = useState<CardRulesView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rulingsOpen, setRulingsOpen] = useState(false);

  const look = async (card: string) => {
    if (!card.trim()) return;
    setBusy(true);
    setError('');
    setSuggestions([]);
    setRulingsOpen(false);
    try {
      setView(await api.cards.rules(card.trim(), learnLocale));
    } catch {
      setError(t('rulesError'));
    } finally {
      setBusy(false);
    }
  };

  const c = view?.card;
  return (
    <View style={{ gap: 10 }}>
      <TextField
        label={t('rulesCardLabel')}
        value={name}
        onChangeText={setName}
        autoCorrect={false}
        autoCapitalize="words"
        maxLength={200}
        onSubmitEditing={() => void look(name)}
      />
      <CardSuggestions
        suggestions={suggestions}
        onPick={(picked) => {
          setName(picked);
          void look(picked);
        }}
      />
      <Button
        label={busy ? t('rulesLoading') : t('rulesSee')}
        icon="lessons"
        disabled={busy || !name.trim()}
        onPress={() => void look(name)}
        style={{ alignSelf: 'flex-start' }}
      />
      {commanders.length > 0 && (
        <View style={{ gap: 6 }}>
          <AppText style={{ fontWeight: '600' }}>{t('rulesCommanders')}</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {commanders.map((cmd) => (
              <Button
                key={cmd}
                label={cmd}
                variant="secondary"
                onPress={() => {
                  setName(cmd);
                  void look(cmd);
                }}
              />
            ))}
          </View>
        </View>
      )}
      {error ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}

      <View accessibilityLiveRegion="polite" style={{ gap: 10 }}>
        {view && !c && <AppText>{t('rulesNotFound')}</AppText>}
        {c && (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {c.imageUri ? (
                <Image
                  source={{ uri: c.imageUri }}
                  accessibilityIgnoresInvertColors
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                  style={{ width: 90, aspectRatio: 488 / 680, borderRadius: 5 }}
                />
              ) : null}
              <View style={{ flex: 1, gap: 2 }}>
                <AppText accessibilityRole="header" style={{ fontWeight: '700', fontSize: 18 }}>
                  {c.printedName ?? c.name}
                </AppText>
                {c.printedName ? <AppText muted>{c.name}</AppText> : null}
                <AppText muted>{c.typeLine}</AppText>
                {learnLocale === 'pt-BR' && c.textLang === 'en' ? (
                  <AppText>{t('rulesEnglishText')}</AppText>
                ) : null}
              </View>
            </View>

            {(view.abilities?.length ?? 0) > 0 && (
              <View style={{ gap: 6 }}>
                <AppText accessibilityRole="header" style={{ fontWeight: '700' }}>
                  {t('rulesHowToRead')}
                </AppText>
                {view.abilities!.map((a, i) => (
                  <View
                    key={i}
                    style={{
                      gap: 2,
                      padding: 10,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: colors.line,
                    }}
                  >
                    <AppText muted style={{ fontSize: 12 }}>
                      {t(KIND[a.kind])}
                    </AppText>
                    {a.condition ? (
                      <AppText>
                        <AppText style={{ fontWeight: '700' }}>{t('rulesWhen')}: </AppText>
                        {a.condition}
                      </AppText>
                    ) : null}
                    {a.cost ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                        <AppText style={{ fontWeight: '700' }}>{t('rulesCost')}:</AppText>
                        <ManaText text={a.cost} />
                      </View>
                    ) : null}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                      {a.kind !== 'static' && (
                        <AppText style={{ fontWeight: '700' }}>{t('rulesEffect')}:</AppText>
                      )}
                      <ManaText text={a.effect} />
                    </View>
                  </View>
                ))}
              </View>
            )}

            {(view.keywords?.length ?? 0) > 0 && (
              <View style={{ gap: 4 }}>
                <AppText accessibilityRole="header" style={{ fontWeight: '700' }}>
                  {t('rulesKeywords')}
                </AppText>
                {view.keywords!.map((k) => (
                  <AppText key={k.id}>
                    <AppText style={{ fontWeight: '700' }}>{k.term}: </AppText>
                    {k.text}
                  </AppText>
                ))}
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: rulingsOpen }}
              onPress={() => setRulingsOpen((v) => !v)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
            >
              <View style={{ transform: [{ rotate: rulingsOpen ? '180deg' : '0deg' }] }}>
                <Icon name="chevronDown" color={colors.text} />
              </View>
              <AppText style={{ fontWeight: '600' }}>
                {t('rulesRulings', { count: view.rulings?.length ?? 0 })}
              </AppText>
            </Pressable>
            {rulingsOpen &&
              (view.rulings === null ? (
                <AppText>{t('rulesRulingsUnavailable')}</AppText>
              ) : view.rulings?.length ? (
                <View style={{ gap: 8 }}>
                  <AppText muted>{t('rulesRulingsEnglish')}</AppText>
                  {view.rulings.map((r, i) => (
                    <View key={i} style={{ gap: 2 }}>
                      <AppText muted style={{ fontSize: 12 }}>
                        {r.date} · {r.source === 'wotc' ? 'Wizards of the Coast' : 'Scryfall'}
                      </AppText>
                      <ManaText text={r.text} />
                    </View>
                  ))}
                </View>
              ) : (
                <AppText>{t('rulesRulingsNone')}</AppText>
              ))}
          </>
        )}
      </View>
    </View>
  );
}
