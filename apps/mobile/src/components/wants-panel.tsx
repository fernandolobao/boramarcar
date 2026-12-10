import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { CardNameButton } from '@/components/deck/card-name';
import { Switch } from '@/components/ds/switch';
import { AppText, Button, Card, Loading, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useAsync } from '@/lib/use-async';

/**
 * Procuro / Tenho (17.5, como no site) na Coleção: participar (opcional, desligado por padrão) e o
 * que o grupo procura e você tem livre. O que você procura vem dos decks (`MissingCards`).
 */
export function WantsPanel() {
  const colors = useColors();
  const view = useAsync(() => api.me.wants(), []);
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
    } catch {
      setError(t('loadError'));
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
          <Button
            label={t('wantsSeeDecks')}
            variant="secondary"
            onPress={() => router.push('/decks')}
            style={{ alignSelf: 'flex-start' }}
          />
          <AppText accessibilityLiveRegion="polite">{message}</AppText>
          {error ? (
            <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
              {error}
            </AppText>
          ) : null}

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
