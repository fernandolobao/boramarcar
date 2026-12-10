import type { DeckDetail } from '@boramarcar/api-client';
import { ApiError } from '@boramarcar/api-client';
import { useState } from 'react';
import { View } from 'react-native';
import { ManaCost } from '@/components/mana';
import { AppText, Button } from '@/components/ui';
import { api } from '@/lib/api';
import { confirmUnlink, linkedSource } from '@/lib/deck-unlink';
import { locale, t, type MessageKey } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

type Upgrades = Awaited<ReturnType<typeof api.decks.upgrades>>;
type Cheap = Awaited<ReturnType<typeof api.decks.alternatives>>['cards'];

const roleName = (role: string) =>
  t(`role${role.charAt(0).toUpperCase()}${role.slice(1)}` as MessageKey);
const money = (value: number, currency: 'BRL' | 'USD') =>
  new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value);

/**
 * "Melhore com o que você já tem" (17.2, como no site): para cada função abaixo da meta, as cartas
 * da sua coleção que fazem a função e cabem no deck, com "Adicionar ao deck"; depois, se quiser,
 * as mais baratas para comprar, em reais. Só o dono do deck vê.
 */
export function DeckUpgrades({
  deck,
  onChanged,
}: {
  deck: DeckDetail;
  onChanged: (message?: string) => Promise<void> | void;
}) {
  const colors = useColors();
  const [state, setState] = useState<
    { kind: 'idle' | 'loading' } | { kind: 'done'; roles: Upgrades } | { kind: 'error' }
  >({ kind: 'idle' });
  const load = () => {
    setState({ kind: 'loading' });
    api.decks
      .upgrades(deck.id)
      .then((roles) => setState({ kind: 'done', roles }))
      .catch(() => setState({ kind: 'error' }));
  };
  return (
    <View style={{ gap: 10 }}>
      <AppText muted>{t('upgradesHint')}</AppText>
      {state.kind === 'idle' && (
        <Button
          label={t('upgradesLoad')}
          icon="collection"
          onPress={load}
          style={{ alignSelf: 'flex-start' }}
        />
      )}
      <View accessibilityLiveRegion="polite" style={{ gap: 14 }}>
        {state.kind === 'loading' && <AppText muted>{t('upgradesLoading')}</AppText>}
        {state.kind === 'error' && (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
            {t('loadError')}
          </AppText>
        )}
        {state.kind === 'done' &&
          (state.roles.length === 0 ? (
            <AppText>{t('upgradesAllGood')}</AppText>
          ) : (
            state.roles.map((r) => (
              <RoleUpgrade key={r.role} deck={deck} upgrade={r} onChanged={onChanged} />
            ))
          ))}
      </View>
    </View>
  );
}

function RoleUpgrade({
  deck,
  upgrade,
  onChanged,
}: {
  deck: DeckDetail;
  upgrade: Upgrades[number];
  onChanged: (message?: string) => Promise<void> | void;
}) {
  const colors = useColors();
  const name = roleName(upgrade.role);
  const [added, setAdded] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cheap, setCheap] = useState<
    { kind: 'idle' | 'loading' } | { kind: 'done'; cards: Cheap } | { kind: 'error' }
  >({ kind: 'idle' });

  const add = async (card: string) => {
    if (!(await confirmUnlink(linkedSource(deck)))) return;
    setBusy(true);
    setError('');
    try {
      await api.decks.addCard(deck.id, { name: card, board: 'mainboard', quantity: 1, proxies: 0 });
      setAdded((s) => new Set(s).add(card));
      await onChanged(t('upgradesAdded', { name: card }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('loadError'));
    } finally {
      setBusy(false);
    }
  };
  const loadCheap = () => {
    setCheap({ kind: 'loading' });
    api.decks
      .alternatives(deck.id, upgrade.role, 4, 'price')
      .then((r) => setCheap({ kind: 'done', cards: r.cards.slice(0, 6) }))
      .catch(() => setCheap({ kind: 'error' }));
  };
  const open = cheap.kind !== 'idle';

  return (
    <View style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
      <AppText accessibilityRole="header" style={{ fontWeight: '700' }}>
        {t('upgradesRole', { role: name, have: upgrade.have, target: upgrade.target })}
      </AppText>
      {upgrade.cards.length === 0 ? (
        <AppText>{t('upgradesNone', { role: name.toLowerCase() })}</AppText>
      ) : (
        <>
          <AppText muted>{t('upgradesFromCollection')}</AppText>
          {upgrade.cards.map((c) => (
            <View
              key={c.name}
              style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
            >
              <View style={{ flex: 1, minWidth: 160, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <AppText style={{ fontWeight: '600', flexShrink: 1 }}>{c.name}</AppText>
                  <ManaCost cost={c.manaCost ?? undefined} size={14} />
                </View>
                <AppText muted style={{ fontSize: 13 }}>
                  {c.free > 0
                    ? t(c.free === 1 ? 'upgradesFreeOne' : 'upgradesFree', { count: c.free })
                    : t('upgradesAllInUse')}
                </AppText>
              </View>
              {added.has(c.name) ? (
                <AppText style={{ fontWeight: '600' }}>{t('upgradesInDeck')}</AppText>
              ) : (
                <Button
                  label={t('upgradesAdd')}
                  icon="add"
                  variant="secondary"
                  accessibilityLabel={t('upgradesAddLabel', { name: c.name })}
                  disabled={busy}
                  onPress={() => void add(c.name)}
                />
              )}
            </View>
          ))}
        </>
      )}
      {error ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}
      <Button
        label={open ? t('upgradesHideCheapest') : t('upgradesCheapest')}
        accessibilityLabel={open ? undefined : `${t('upgradesCheapest')} (${name})`}
        accessibilityState={{ expanded: open }}
        variant="secondary"
        icon="price"
        style={{ alignSelf: 'flex-start' }}
        onPress={() => (open ? setCheap({ kind: 'idle' }) : loadCheap())}
      />
      {cheap.kind === 'loading' && <AppText muted>{t('upgradesLoadingCheap')}</AppText>}
      {cheap.kind === 'error' && (
        <AppText style={{ color: colors.danger }}>{t('altUpstream')}</AppText>
      )}
      {cheap.kind === 'done' &&
        (cheap.cards.length === 0 ? (
          <AppText>{t('altNone')}</AppText>
        ) : (
          <View style={{ gap: 6 }}>
            {cheap.cards.map((c) => (
              <View
                key={c.name}
                accessible
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 }}
              >
                <AppText style={{ flex: 1 }} numberOfLines={2}>
                  {c.name}
                </AppText>
                <ManaCost cost={c.manaCost ?? undefined} size={14} />
                <AppText style={{ fontVariant: ['tabular-nums'], fontWeight: '600' }}>
                  {c.priceBrl != null
                    ? money(c.priceBrl, 'BRL')
                    : c.priceUsd
                      ? money(Number(c.priceUsd), 'USD')
                      : t('upgradesNoPrice')}
                </AppText>
              </View>
            ))}
            <AppText muted style={{ fontSize: 12 }}>
              {t('upgradesPriceNote')}
            </AppText>
          </View>
        ))}
    </View>
  );
}
