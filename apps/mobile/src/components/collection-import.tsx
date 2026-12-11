import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { TextField } from '@/components/fields';
import { Icon } from '@/components/icons';
import { AppText, Button, Card } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

/**
 * Importar uma lista para a coleção (como no site): colar a lista em texto ("2 Sol Ring (CMM)
 * 400 *F*") ou o conteúdo de uma planilha CSV com cabeçalho. As cópias somam com as que já estão
 * na coleção. Recolhido por padrão (a maior parte do tempo, adiciona-se uma carta por vez).
 */
export function CollectionImport({ onImported }: { onImported: () => void }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const r = await api.collection.importList(text);
      setMessage(
        [
          r.copies === 1
            ? t('importAddedOne', { lines: r.lines })
            : t('importAddedMany', { copies: r.copies, lines: r.lines }),
          r.notFound.length ? t('importNotFound', { names: r.notFound.join(', ') }) : '',
        ]
          .filter(Boolean)
          .join(' '),
      );
      if (r.copies > 0) {
        setText('');
        onImported();
      }
    } catch {
      setError(t('importError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ gap: 10 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
      >
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="chevronDown" color={colors.text} />
        </View>
        <AppText style={{ fontWeight: '700' }}>{t('importTitle')}</AppText>
      </Pressable>
      {open && (
        <>
          <AppText muted>{t('importIntro')}</AppText>
          <TextField
            label={t('importText')}
            value={text}
            onChangeText={setText}
            multiline
            autoCorrect={false}
            autoCapitalize="none"
            placeholder={'2 Sol Ring (CMM) 400\n1 Cultivate *F*'}
            style={{ minHeight: 140, textAlignVertical: 'top' }}
          />
          <Button
            label={busy ? t('importing') : t('importSubmit')}
            icon="upload"
            disabled={busy || !text.trim()}
            onPress={() => void submit()}
            style={{ alignSelf: 'flex-start' }}
          />
          <AppText accessibilityLiveRegion="polite">{message}</AppText>
          {error ? (
            <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
              {error}
            </AppText>
          ) : null}
        </>
      )}
    </Card>
  );
}
