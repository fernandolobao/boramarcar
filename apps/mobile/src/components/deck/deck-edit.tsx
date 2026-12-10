import type { CardPrint, DeckLine } from '@boramarcar/api-client';
import { ApiError } from '@boramarcar/api-client';
import { DECK_BOARDS, type DeckBoard } from '@boramarcar/core/decks';
import { useEffect, useState } from 'react';
import { FlatList, Image, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConfirmButton } from '@/components/confirm-button';
import { TextField } from '@/components/fields';
import { AppText, Button, Loading, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { t, type MessageKey } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { NumberField } from '@/components/ds/number-field';
import { Choices } from '@/components/ds/choices';
import { Checkbox } from '@/components/ds/checkbox';
import { Icon } from '@/components/icons';
import { outsideIdentity } from '@boramarcar/core/analysis';
import { colorNames } from './identity';

const CARD_RATIO = 63 / 88;
const BOARD_LABEL: Record<DeckBoard, MessageKey> = {
  commander: 'deckBoardCommander',
  mainboard: 'deckBoardMainboard',
  sideboard: 'deckBoardSideboard',
  maybeboard: 'deckBoardMaybeboard',
  tokens: 'deckBoardTokens',
};

/** Mesmo filtro do site: código + número, parte do nome da edição, ilustrador ou "português". */
export function matchesPrint(p: CardPrint, filter: string) {
  const tokens = filter.toLowerCase().replace(/#/g, ' ').split(/\s+/).filter(Boolean);
  const setName = p.setName.toLowerCase();
  const artist = (p.artist ?? '').toLowerCase();
  const code = p.setCode.toLowerCase();
  const number = p.collectorNumber.toLowerCase();
  const words = tokens.filter((x) => x !== code && x !== number).join(' ');
  // "português" ou "pt" acha as edições em português.
  const language = p.lang === 'pt' ? 'pt português portugues portuguese' : '';
  return (
    words.length === 0 ||
    setName.includes(words) ||
    (artist !== '' && artist.includes(words)) ||
    (language !== '' && language.split(' ').includes(words))
  );
}

/** Escolher a edição (impressão) de uma carta: lista do Scryfall com filtro. */
function PrintPicker({
  line,
  onClose,
  onPick,
}: {
  line: DeckLine | null;
  onClose: () => void;
  onPick: (print: CardPrint) => Promise<void>;
}) {
  const colors = useColors();
  const [prints, setPrints] = useState<CardPrint[] | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!line) return;
    setPrints(null);
    setFilter('');
    setError('');
    api.cards
      .prints(line.name)
      .then(setPrints)
      .catch(() => setError(t('deckPrintsUnavailable')));
  }, [line]);
  const visible = (prints ?? []).filter((p) => matchesPrint(p, filter));
  return (
    <Modal visible={line !== null} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <FlatList
          data={visible.slice(0, 60)}
          keyExtractor={(p) => p.scryfallId}
          numColumns={2}
          columnWrapperStyle={{ gap: 8 }}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View style={{ gap: 10, marginBottom: 8 }}>
              <AppText accessibilityRole="header" style={styles.title}>
                {t('deckPrintTitle', { name: line?.name ?? '' })}
              </AppText>
              <TextField
                label={t('deckPrintFilter')}
                value={filter}
                onChangeText={setFilter}
                autoCorrect={false}
                autoCapitalize="none"
              />
              <AppText muted accessibilityLiveRegion="polite">
                {prints === null && !error
                  ? t('deckPrintsLoading')
                  : error || t('deckPrintsCount', { count: visible.length })}
              </AppText>
              <Button label={t('deckClose')} variant="secondary" onPress={onClose} />
            </View>
          }
          ListEmptyComponent={prints === null && !error ? <Loading /> : undefined}
          renderItem={({ item }) => {
            const inUse = item.scryfallId === line?.scryfallId;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.setName}${item.lang === 'pt' ? `, ${t('deckPrintPortuguese')}` : ''}, ${item.setCode.toUpperCase()} #${item.collectorNumber}${item.artist ? `, ${item.artist}` : ''}${inUse ? `, ${t('deckPrintInUse')}` : ''}`}
                disabled={busy}
                onPress={async () => {
                  setBusy(true);
                  try {
                    await onPick(item);
                  } finally {
                    setBusy(false);
                  }
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  gap: 4,
                  padding: 6,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: inUse ? colors.brand : 'transparent',
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <View
                  style={{
                    aspectRatio: CARD_RATIO,
                    borderRadius: 10,
                    overflow: 'hidden',
                    backgroundColor: colors.surfaceMuted,
                  }}
                >
                  {item.imageUri && (
                    <Image
                      source={{ uri: item.imageUri }}
                      style={{ width: '100%', height: '100%' }}
                    />
                  )}
                </View>
                <AppText style={{ fontWeight: '600', fontSize: 13 }} numberOfLines={2}>
                  {item.setName}
                </AppText>
                {/* Mesma edição e número da inglesa: o selo diz a língua. */}
                {item.lang === 'pt' && (
                  <AppText
                    style={{
                      alignSelf: 'flex-start',
                      fontSize: 11,
                      fontWeight: '700',
                      paddingHorizontal: 6,
                      paddingVertical: 1,
                      borderRadius: 6,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    {t('deckPrintPortuguese')}
                  </AppText>
                )}
                <AppText muted style={{ fontSize: 12 }}>
                  {item.setCode.toUpperCase()} #{item.collectorNumber}
                  {item.priceUsd ? ` · US$ ${item.priceUsd}` : ''}
                </AppText>
                {item.artist ? (
                  <AppText muted style={{ fontSize: 12 }}>
                    {item.artist}
                  </AppText>
                ) : null}
                {inUse && (
                  <AppText style={{ fontSize: 12, fontWeight: '700' }}>
                    {t('deckPrintInUse')}
                  </AppText>
                )}
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

/** Uma linha em modo de edição: cópias, proxies, edição e remover. */
export function LineEditor({
  deckId,
  line,
  onChanged,
  onPickPrint,
}: {
  deckId: string;
  line: DeckLine;
  onChanged: (message?: string) => Promise<void>;
  onPickPrint: (line: DeckLine) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (quantity: number, proxies: number) => {
    setBusy(true);
    setError('');
    try {
      await api.decks.setLine(deckId, {
        name: line.name,
        board: line.board,
        quantity,
        proxies: Math.min(proxies, quantity),
        scryfallId: line.scryfallId,
      });
      await onChanged(quantity === 0 ? t('deckLineRemoved', { name: line.name }) : undefined);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('loadError'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 6, paddingVertical: 8 }}>
      <AppText style={{ fontWeight: '600' }}>
        {t('deckLine', { quantity: line.quantity, name: line.name })}
        {line.card?.setCode ? ` · ${line.card.setCode.toUpperCase()}` : ''}
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <NumberField
          compact
          label={t('deckCopies')}
          value={line.quantity}
          min={1}
          max={250}
          disabled={busy}
          onChange={(q) => q !== null && void save(q, line.proxies)}
        />
        <NumberField
          compact
          label={t('deckProxyTag')}
          value={line.proxies}
          min={0}
          max={line.quantity}
          disabled={busy}
          onChange={(p) => p !== null && void save(line.quantity, p)}
        />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button
          label={t('deckPrintChoose')}
          variant="secondary"
          accessibilityLabel={`${t('deckPrintChoose')}: ${line.name}`}
          disabled={busy}
          onPress={() => onPickPrint(line)}
        />
        <ConfirmButton
          label={t('deckLineRemove')}
          confirmLabel={t('groupConfirmRemove')}
          context={line.name}
          disabled={busy}
          onConfirm={() => save(0, 0)}
        />
      </View>
      {error && (
        <AppText accessibilityRole="alert" style={{ fontWeight: '600' }}>
          {error}
        </AppText>
      )}
    </View>
  );
}

/**
 * Adicionar carta pelo nome (com sugestões do Scryfall), board e cópias. Com comandante (11.5):
 * a busca fica, por padrão, só na identidade de cor dele, e uma carta fora avisa antes de entrar
 * ("Adicionar mesmo assim" ou "Adicionar ao Talvez").
 */
export function AddCardForm({
  deckId,
  identity = null,
  onChanged,
}: {
  deckId: string;
  identity?: { colors: string[]; label: string } | null;
  onChanged: (message?: string) => Promise<void>;
}) {
  const colors = useColors();
  const [name, setName] = useState('');
  /** Busca só cartas da identidade do comandante (11.5); ligado por padrão. */
  const [onlyIdentity, setOnlyIdentity] = useState(true);
  /** Carta escolhida fora da identidade: as cores que quebram a regra. */
  const [warning, setWarning] = useState<{ name: string; colors: string[] } | null>(null);
  const [suggestions, setSuggestions] = useState<{ name: string; printedName: string | null }[]>(
    [],
  );
  const [board, setBoard] = useState<DeckBoard>('mainboard');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const playing = board === 'mainboard' || board === 'sideboard';
  const filter = identity && onlyIdentity ? identity.colors.join('') || 'C' : undefined;
  useEffect(() => {
    const query = name.trim();
    if (query.length < 2) return setSuggestions([]);
    const timer = setTimeout(() => {
      api.cards
        .autocomplete(query, filter)
        .then((found) => setSuggestions(found.filter((s) => s.name !== query).slice(0, 6)))
        .catch(() => setSuggestions([]));
    }, 400);
    return () => clearTimeout(timer);
  }, [name, filter]);

  /** Cores fora da identidade da carta com esse nome (vazio = cabe, ou não deu para saber). */
  const checkIdentity = async (cardName: string) => {
    if (!identity) return [];
    const card = await api.cards.named(cardName).catch(() => null);
    return card ? outsideIdentity(card.colorIdentity ?? [], identity.colors) : [];
  };

  const add = async (target: DeckBoard = board) => {
    const cardName = name.trim();
    // Antes de pôr no deck uma carta fora da identidade, avisa uma vez (11.5).
    if (identity && target === board && playing && warning?.name !== cardName) {
      const out = await checkIdentity(cardName);
      if (out.length) return setWarning({ name: cardName, colors: out });
    }
    setBusy(true);
    setError('');
    try {
      const r = await api.decks.addCard(deckId, {
        name: cardName,
        board: target,
        quantity,
        proxies: 0,
      });
      if (!r.found) {
        setError(t('deckCardNotFound', { name: name.trim() }));
        return;
      }
      const added = name.trim();
      setName('');
      setSuggestions([]);
      setQuantity(1);
      setWarning(null);
      await onChanged(t('deckCardAdded', { name: added }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('loadError'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 10, paddingTop: 8 }}>
      <AppText accessibilityRole="header" style={styles.sectionTitle}>
        {t('deckAddCard')}
      </AppText>
      {/* Antes da busca: o filtro muda as sugestões (ordem de leitura e de foco). */}
      {identity && (
        <Checkbox
          label={t('deckIdentityOnly', { commander: identity.label })}
          checked={onlyIdentity}
          onChange={setOnlyIdentity}
        />
      )}
      <TextField
        label={t('collectionAddCard')}
        value={name}
        onChangeText={(v) => {
          setName(v);
          if (warning && v.trim() !== warning.name) setWarning(null);
        }}
        autoCorrect={false}
        autoCapitalize="words"
        maxLength={200}
      />
      {suggestions.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {suggestions.map((s) => {
            const label = s.printedName ? `${s.printedName} (${s.name})` : s.name;
            return (
              <Button
                key={s.name}
                label={label}
                variant="secondary"
                accessibilityLabel={t('collectionUseSuggestion', { name: label })}
                onPress={() => {
                  setName(s.name);
                  setSuggestions([]);
                  if (!identity || !playing) return;
                  void checkIdentity(s.name).then((out) =>
                    setWarning(out.length ? { name: s.name, colors: out } : null),
                  );
                }}
              />
            );
          })}
        </View>
      )}
      <Choices
        label={t('deckBoard')}
        hideLabel
        value={board}
        onChange={setBoard}
        options={DECK_BOARDS.map((b) => ({ value: b, label: t(BOARD_LABEL[b]) }))}
      />
      <NumberField
        label={t('deckCopies')}
        value={quantity}
        min={1}
        max={250}
        onChange={(q) => setQuantity(q ?? 1)}
      />
      <Button
        label={
          busy
            ? t('collectionAdding')
            : warning && playing
              ? t('deckIdentityAddAnyway')
              : t('deckAddCard')
        }
        disabled={busy || name.trim().length === 0}
        onPress={() => void add()}
      />
      {warning && playing && identity && (
        <View
          accessibilityLiveRegion="polite"
          style={{
            gap: 8,
            padding: 12,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
            <View style={{ paddingTop: 3 }}>
              <Icon name="warning" color={colors.danger} />
            </View>
            <AppText style={{ flex: 1 }}>
              {t('deckIdentityWarning', {
                card: warning.name,
                commander: identity.label,
                identity: colorNames(identity.colors),
                colors: colorNames(warning.colors),
              })}
            </AppText>
          </View>
          <Button
            label={t('deckIdentityAddToMaybe')}
            variant="secondary"
            disabled={busy}
            onPress={() => void add('maybeboard')}
            style={{ alignSelf: 'flex-start' }}
          />
        </View>
      )}
      {error && (
        <AppText accessibilityRole="alert" style={{ fontWeight: '600' }}>
          {error}
        </AppText>
      )}
    </View>
  );
}

/** Estado e modal de troca de edição, compartilhados pelas linhas em edição. */
export function usePrintPicker(deckId: string, onChanged: (message?: string) => Promise<void>) {
  const [line, setLine] = useState<DeckLine | null>(null);
  const picker = (
    <PrintPicker
      line={line}
      onClose={() => setLine(null)}
      onPick={async (print) => {
        if (!line) return;
        try {
          await api.decks.changePrint(deckId, {
            name: line.name,
            board: line.board,
            fromScryfallId: line.scryfallId,
            toScryfallId: print.scryfallId,
            quantity: line.quantity,
          });
          setLine(null);
          await onChanged(
            t('deckPrintChanged', {
              name: line.name,
              print: `${print.setCode.toUpperCase()} #${print.collectorNumber}`,
            }),
          );
        } catch {
          await onChanged(t('loadError'));
        }
      }}
    />
  );
  return { picker, open: setLine };
}
