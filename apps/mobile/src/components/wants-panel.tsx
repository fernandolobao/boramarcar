import { ApiError } from '@boramarcar/api-client';
import { useState } from 'react';
import { View } from 'react-native';
import { CardNameButton } from '@/components/deck/card-name';
import { CardSuggestions, useCardSuggestions } from '@/components/deck/card-suggestions';
import { Switch } from '@/components/ds/switch';
import { TextField } from '@/components/fields';
import { AppText, Button, Card, Loading, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useAsync } from '@/lib/use-async';

/**
 * Procuro / Tenho (17.5, como no site): as cartas que você procura, com quem dos seus grupos tem
 * cópia livre (entre quem compartilha), e as que o grupo procura e você tem. Compartilhar é
 * opcional e desligado por padrão; mostra só as cartas que alguém procura.
 */
export function WantsPanel() {
  const colors = useColors();
  const view = useAsync(() => api.me.wants(), []);
  const [name, setName] = useState('');
  const [suggestions, setSuggestions] = useCardSuggestions(name);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const call = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError('');
    try {
      await action();
      setMessage(done);
      await view.refresh();
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'not_found' ? t('wantsNotFound') : t('loadError'),
      );
    } finally {
      setBusy(false);
    }
  };

  const data = view.data;
  return (
    <Card style={{ gap: 12 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t('wantsTitle')}
      </AppText>
      <AppText muted>{t('wantsIntro')}</AppText>
      {!data ? (
        view.error ? (
          <AppText accessibilityRole="alert">{t('loadError')}</AppText>
        ) : (
          <Loading />
        )
      ) : (
        <>
          <Switch
            label={t('wantsSharing')}
            description={t('wantsSharingHint')}
            checked={data.sharing}
            disabled={busy}
            onChange={(enabled) =>
              void call(
                () => api.me.setWantSharing(enabled),
                enabled ? t('wantsSharingOn') : t('wantsSharingOff'),
              )
            }
          />
          <TextField
            label={t('wantsCardLabel')}
            value={name}
            onChangeText={setName}
            autoCorrect={false}
            autoCapitalize="words"
            maxLength={200}
          />
          <CardSuggestions
            suggestions={suggestions}
            onPick={(picked) => {
              setName(picked);
              setSuggestions([]);
            }}
          />
          <Button
            label={t('wantsAdd')}
            icon="add"
            disabled={busy || !name.trim()}
            onPress={() => {
              const card = name.trim();
              void call(() => api.me.addWant(card), t('wantsAdded', { name: card })).then(() =>
                setName(''),
              );
            }}
            style={{ alignSelf: 'flex-start' }}
          />
          <AppText accessibilityLiveRegion="polite">{message}</AppText>
          {error ? (
            <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
              {error}
            </AppText>
          ) : null}

          <AppText accessibilityRole="header" style={{ fontWeight: '700' }}>
            {t('wantsMineTitle')}
          </AppText>
          {data.wants.length === 0 ? (
            <AppText muted>{t('wantsMineEmpty')}</AppText>
          ) : (
            data.wants.map((w) => (
              <View
                key={w.id}
                style={{
                  gap: 4,
                  paddingTop: 8,
                  borderTopWidth: 1,
                  borderTopColor: colors.line,
                }}
              >
                <View
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
                >
                  <View style={{ flex: 1, minWidth: 160 }}>
                    <CardNameButton name={w.name} bold />
                  </View>
                  <Button
                    label={t('wantsRemove')}
                    icon="delete"
                    variant="secondary"
                    accessibilityLabel={t('wantsRemoveLabel', { name: w.name })}
                    disabled={busy}
                    onPress={() =>
                      void call(() => api.me.removeWant(w.id), t('wantsRemoved', { name: w.name }))
                    }
                  />
                </View>
                <AppText muted>
                  {w.haves.length
                    ? t('wantsHaves', {
                        list: w.haves
                          .map((h) =>
                            t(h.free === 1 ? 'wantsHaveOne' : 'wantsHaveMany', {
                              name: h.name,
                              count: h.free,
                            }),
                          )
                          .join(', '),
                      })
                    : t('wantsNobody')}
                </AppText>
              </View>
            ))
          )}

          <AppText accessibilityRole="header" style={{ fontWeight: '700' }}>
            {t('wantsIHaveTitle')}
          </AppText>
          {data.iHave.length === 0 ? (
            <AppText muted>{t('wantsIHaveEmpty')}</AppText>
          ) : (
            data.iHave.map((h) => (
              <View key={h.name} style={{ gap: 2 }}>
                <CardNameButton name={h.name} bold />
                <AppText muted>
                  {t(h.free === 1 ? 'wantsWantedByOne' : 'wantsWantedByMany', {
                    names: h.wantedBy.map((p) => p.name).join(', '),
                    count: h.free,
                  })}
                </AppText>
              </View>
            ))
          )}
          {!data.sharing && data.iHave.length > 0 && <AppText>{t('wantsIHaveHint')}</AppText>}
        </>
      )}
    </Card>
  );
}
