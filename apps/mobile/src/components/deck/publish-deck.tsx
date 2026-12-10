import type { DeckDetail } from '@boramarcar/api-client';
import { ApiError } from '@boramarcar/api-client';
import {
  defaultCollectionPick,
  DECK_VISIBILITIES,
  outsideDeck,
  type DeckVisibility,
} from '@boramarcar/core/decks';
import { useState } from 'react';
import { View } from 'react-native';
import { Icon } from '@/components/icons';
import { Choices } from '@/components/ds/choices';
import { Select } from '@/components/ds/select';
import { AppText, Button, Card, Loading, styles } from '@/components/ui';
import { api } from '@/lib/api';
import { t, type MessageKey } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

const VISIBILITY_LABEL: Record<DeckVisibility, MessageKey> = {
  private: 'deckVisibilityPrivate',
  group: 'deckVisibilityGroup',
  public: 'deckVisibilityPublic',
};
const VISIBILITY_HINT: Record<DeckVisibility, MessageKey> = {
  private: 'deckVisibilityPrivateHint',
  group: 'deckVisibilityGroupHint',
  public: 'deckVisibilityPublicHint',
};

type Matches = Awaited<ReturnType<typeof api.decks.collectionMatches>>;

interface Candidate {
  key: string;
  name: string;
  board: string;
  fromScryfallId: string | null;
  fromLabel: string | null;
  options: { scryfallId: string | null; foil: boolean; free: number; label: string | null }[];
}

const printLabel = (setCode?: string | null, number?: string | null) =>
  setCode ? `${setCode.toUpperCase()}${number ? ` #${number}` : ''}` : null;

/** Cartas do rascunho com cópias livres na coleção (a mesma conta da página do deck no site). */
function candidatesOf(deck: DeckDetail, matches: Matches): Candidate[] {
  const matchOf = new Map(matches.map((m) => [m.name.toLowerCase(), m]));
  return deck.lines
    .filter(
      (l) =>
        !outsideDeck(l.board) && l.quantity - l.proxies > 0 && matchOf.has(l.name.toLowerCase()),
    )
    .map((l) => ({
      key: l.key,
      name: l.name,
      board: l.board,
      fromScryfallId: l.scryfallId,
      fromLabel: printLabel(l.card?.setCode, l.card?.collectorNumber),
      options: matchOf.get(l.name.toLowerCase())!.options.map((o) => ({
        scryfallId: o.scryfallId,
        foil: o.foil,
        free: o.free,
        label: printLabel(o.setCode, o.collectorNumber),
      })),
    }));
}

/**
 * Aviso do rascunho e o botão de publicar (11.2, como na página do deck no site). Publicar abre,
 * logo abaixo, quem vê o deck e, para as cartas que você já tem livres na coleção, se o deck usa
 * a da coleção ou se entra uma nova.
 */
export function PublishDeck({
  deck,
  onPublished,
}: {
  deck: DeckDetail;
  onPublished: () => Promise<void> | void;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [picks, setPicks] = useState<Record<string, number | null>>({});
  const [visibility, setVisibility] = useState<DeckVisibility>('group');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next || candidates) return;
    setError('');
    try {
      const list = candidatesOf(deck, await api.decks.collectionMatches(deck.id));
      const lineOf = new Map(deck.lines.map((l) => [l.key, l]));
      setPicks(
        Object.fromEntries(
          list.map((c) => [
            c.key,
            defaultCollectionPick(c.options, {
              scryfallId: c.fromScryfallId,
              foil: (lineOf.get(c.key)?.foils ?? 0) > 0,
            }),
          ]),
        ),
      );
      setCandidates(list);
    } catch {
      setError(t('loadError'));
    }
  };

  const publish = async () => {
    setBusy(true);
    setError('');
    try {
      await api.decks.publish(
        deck.id,
        (candidates ?? []).map((c) => {
          const pick = picks[c.key];
          const option = pick == null ? null : c.options[pick];
          return {
            name: c.name,
            board: c.board,
            fromScryfallId: c.fromScryfallId,
            use: option ? { scryfallId: option.scryfallId, foil: option.foil } : null,
          };
        }),
        visibility,
      );
      await onPublished();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('loadError'));
      setBusy(false);
    }
  };

  const edition = (label: string | null) => label ?? t('deckDraftUnknownEdition');

  return (
    <Card style={{ gap: 10, borderWidth: 1, borderColor: colors.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="draft" size={18} color={colors.text} />
        <AppText accessibilityRole="header" style={styles.sectionTitle}>
          {t('deckDraftTitle')}
        </AppText>
      </View>
      <AppText>{t('deckDraftBody')}</AppText>
      <Button
        label={t('deckPublish')}
        icon="publish"
        accessibilityState={{ expanded: open }}
        onPress={() => void toggle()}
      />
      {open && (
        <View style={{ gap: 12 }}>
          <Choices
            label={t('deckPublishVisibility')}
            value={visibility}
            onChange={setVisibility}
            options={DECK_VISIBILITIES.map((v) => ({ value: v, label: t(VISIBILITY_LABEL[v]) }))}
          />
          <AppText muted>{t(VISIBILITY_HINT[visibility])}</AppText>
          {candidates === null && !error ? (
            <Loading />
          ) : (
            <AppText>
              {candidates?.length ? t('deckPublishIntro') : t('deckPublishNoCandidates')}
            </AppText>
          )}
          {(candidates ?? []).map((c) => {
            const pick = picks[c.key] ?? null;
            const set = (value: number | null) => setPicks((p) => ({ ...p, [c.key]: value }));
            return (
              <View
                key={c.key}
                style={{
                  gap: 8,
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: colors.line,
                }}
              >
                <Choices
                  label={c.name}
                  description={t('deckPublishDeckEdition', { edition: edition(c.fromLabel) })}
                  orientation="vertical"
                  value={pick === null ? 'new' : 'use'}
                  onChange={(v) => set(v === 'use' ? 0 : null)}
                  options={[
                    { value: 'use', label: t('deckPublishUseCollection') },
                    { value: 'new', label: t('deckPublishAddNew') },
                  ]}
                />
                {pick !== null && (
                  <Select
                    label={t('deckPublishCollectionEdition')}
                    value={String(pick)}
                    onChange={(v) => set(Number(v))}
                    options={c.options.map((o, i) => ({
                      value: String(i),
                      label: t(o.foil ? 'deckPublishOptionFoil' : 'deckPublishOption', {
                        edition: edition(o.label),
                        free: o.free,
                      }),
                    }))}
                  />
                )}
              </View>
            );
          })}
          {candidates !== null && (
            <Button
              label={busy ? t('deckPublishing') : t('deckPublishConfirm')}
              icon="publish"
              disabled={busy}
              onPress={() => void publish()}
            />
          )}
        </View>
      )}
      {error ? (
        <AppText accessibilityRole="alert" style={{ fontWeight: '600' }}>
          {error}
        </AppText>
      ) : null}
    </Card>
  );
}
