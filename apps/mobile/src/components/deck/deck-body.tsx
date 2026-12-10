import type { DeckDetail, DeckLine } from '@boramarcar/api-client';
import type { BracketEstimate } from '@boramarcar/core/analysis';
import { groupEntriesByType, sortDeckLines, type CardOrder } from '@boramarcar/core/decks';
import type { GameFormat } from '@boramarcar/core/games';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { BracketChecklist } from './bracket-checklist';
import { DeckCompare, RoleAlternatives } from './deck-compare';
import { DeckUpgrades } from './deck-upgrades';
import { deckFormatProfile } from '@boramarcar/core/analysis';
import { api } from '@/lib/api';
import { useAsync } from '@/lib/use-async';
import { CardGrid, CardTile } from '@/components/card-tile';
import { Choices } from '@/components/ds/choices';
import { CardViewer } from './card-viewer';
import { AddCardForm, LineEditor, usePrintPicker } from './deck-edit';
import { colorNames, commanderIdentity, IdentityFix, OutsideIdentityBadge } from './identity';
import { outsideIdentity } from '@boramarcar/core/analysis';
import { ManaCost, manaCostLabel } from '@/components/mana';
import { formatLabel } from '@/components/table/labels';
import { StackSection } from '@/components/stack';
import { Tip } from '@/components/tip';
import { AppText, Button, styles } from '@/components/ui';
import { locale, t, type MessageKey } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { Icon } from '@/components/icons';
import { useLayout } from '@/lib/layout';
import { router } from 'expo-router';
import { confirmUnlink, linkedSource } from '@/lib/deck-unlink';
import { Foil } from '@/components/foil';

const cap = (s: string) =>
  s
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');
/** Texto de uma chave gerada a partir de um código (ex.: `deckIssue` + `banned`). */
const tKey = (prefix: string, code: string, values: Record<string, string | number> = {}) =>
  t(`${prefix}${cap(code)}` as MessageKey, values);

const CURVE = ['0', '1', '2', '3', '4', '5', '6', '7+'] as const;

/** Seção do deck: cartão da pilha (ao rolar, desliza por cima da anterior). */
/** Servidor antigo pode mandar só o número: a lista precisa dos motivos e da fonte. */
const isBracketEstimate = (
  b: DeckDetail['bracket'],
): b is NonNullable<DeckDetail['bracket']> & {
  minimum: 2 | 3 | 4;
  reasons: BracketEstimate['reasons'];
  source: 'spellbook' | 'local';
} => Boolean(b && Array.isArray(b.reasons) && (b.source === 'spellbook' || b.source === 'local'));

function Section({
  title,
  index,
  children,
}: {
  title: string;
  index: number;
  children: React.ReactNode;
}) {
  return (
    <StackSection index={index} title={title}>
      {children}
    </StackSection>
  );
}

/**
 * Uma linha de carta: toque abre a carta grande (imagem, verso, edição e texto). `outside`: as
 * cores fora da identidade do comandante (11.5), com o selo.
 */
function LineRow({
  line,
  outside = [],
  onOpen,
}: {
  line: DeckLine;
  outside?: readonly string[];
  onOpen: () => void;
}) {
  const colors = useColors();
  const set = line.card?.setCode?.toUpperCase();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        t('deckLine', { quantity: line.quantity, name: line.name }),
        manaCostLabel(line.card?.manaCost),
        set,
        line.proxies ? t('deckProxiesOf', { count: line.proxies }) : '',
        outside.length ? t('deckIdentityBadgeLabel', { colors: colorNames(outside) }) : '',
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={t('deckOpenCard', { name: line.name })}
      onPress={onOpen}
      style={({ pressed }) => ({
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 6,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <AppText style={{ minWidth: 28, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
        {line.quantity}
      </AppText>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText numberOfLines={2}>{line.name}</AppText>
        <OutsideIdentityBadge colors={outside} />
      </View>
      <ManaCost cost={line.card?.manaCost} size={14} />
      {line.proxies > 0 && (
        <AppText
          style={{
            fontSize: 12,
            fontWeight: '700',
            color: colors.onAccent,
            backgroundColor: colors.accent,
            borderRadius: 6,
            paddingHorizontal: 6,
            overflow: 'hidden',
          }}
        >
          {line.proxies < line.quantity
            ? `${line.proxies} ${t('deckProxyTag')}`
            : t('deckProxyTag')}
        </AppText>
      )}
      {set ? (
        <AppText muted style={{ fontSize: 12 }}>
          {set}
        </AppText>
      ) : null}
    </Pressable>
  );
}

/** Conteúdo do deck (5.8): resumo, nota, validação, curva, funções e cartas por tipo. */
export function DeckBody({
  deck,
  onChanged,
}: {
  deck: DeckDetail;
  /** Depois de editar cartas (dono): recarrega o deck. */
  onChanged?: () => Promise<void> | void;
}) {
  const colors = useColors();
  const { wide } = useLayout();
  const [open, setOpen] = useState<DeckLine | null>(null);
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState<'list' | 'gallery'>('list');
  /** Ordem das cartas (como no site): número de coleção, nome ou valor de mana. */
  const [order, setOrder] = useState<CardOrder>('number');
  // Editando, sempre em lista (cada linha tem os controles).
  const gallery = view === 'gallery' && !editing;
  const [editMessage, setEditMessage] = useState('');
  const changed = async (message?: string) => {
    if (message) setEditMessage(message);
    await onChanged?.();
  };
  const printPicker = usePrintPicker(deck.id, changed);
  /** Identidade de cor do comandante (11.5): selo, aviso ao adicionar e busca filtrada. */
  const identity = commanderIdentity(deck);
  const tile = (line: DeckLine) => (
    <CardTile
      name={line.name}
      imageUri={line.card?.imageUri}
      quantity={line.quantity}
      proxies={line.proxies}
      foil={line.foils > 0}
      accessibilityLabel={[
        t('deckLine', { quantity: line.quantity, name: line.name }),
        line.card?.setCode?.toUpperCase(),
        line.proxies ? t('deckProxiesOf', { count: line.proxies }) : '',
        line.foils ? t('collectionFoil') : '',
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() => setOpen(line)}
    />
  );
  /** As cartas de um grupo: grade (galeria) ou linhas. */
  const list = (lines: readonly DeckLine[]) =>
    gallery ? <CardGrid items={lines} keyOf={(l) => l.key} render={tile} /> : lines.map(row);
  const row = (line: DeckLine) =>
    editing ? (
      <LineEditor
        key={line.key}
        deckId={deck.id}
        line={line}
        onChanged={changed}
        onPickPrint={printPicker.open}
      />
    ) : (
      <LineRow
        key={line.key}
        line={line}
        outside={
          identity && line.card && (line.board === 'mainboard' || line.board === 'sideboard')
            ? outsideIdentity(line.card.colorIdentity ?? [], identity.colors)
            : []
        }
        onOpen={() => setOpen(line)}
      />
    );
  const a = deck.analysis;
  // Comparação com outros decks do mesmo comandante (só com comandante; carrega depois).
  const comparison = useAsync(
    () => (a.commanders.length ? api.decks.comparison(deck.id) : Promise.resolve(null)),
    [deck.id, a.commanders.join('|')],
  );
  const commanders = sortDeckLines(
    deck.lines.filter((l) => l.board === 'commander'),
    order,
  );
  const art = commanders.find((l) => l.card?.imageUri)?.card?.imageUri;
  const maxCurve = Math.max(1, ...CURVE.map((b) => a.manaCurve[b] ?? 0));
  const roles = Object.entries(a.roles).filter(([, count]) => count > 0);
  const groups = groupEntriesByType(
    deck.lines.filter((l) => l.board === 'mainboard').map((l) => ({ ...l, isProxy: false })),
  ).map((g) => ({ ...g, entries: sortDeckLines(g.entries, order) }));
  const others = (['sideboard', 'maybeboard', 'tokens'] as const)
    .map((board) => ({
      board,
      lines: sortDeckLines(
        deck.lines.filter((l) => l.board === board),
        order,
      ),
    }))
    .filter((b) => b.lines.length > 0);
  const count = (lines: readonly DeckLine[]) => lines.reduce((sum, l) => sum + l.quantity, 0);
  /** Carrossel: a mesma ordem da tela (comandante, tipos do deck principal, outros boards). */
  const sequence: DeckLine[] = [
    ...commanders,
    ...groups.flatMap((g) => g.entries as DeckLine[]),
    ...others.flatMap((o) => o.lines),
  ];
  const position = open ? sequence.findIndex((l) => l.key === open.key) : -1;
  const navigation =
    position >= 0
      ? {
          index: position + 1,
          total: sequence.length,
          prev: sequence[position - 1]?.name ?? null,
          next: sequence[position + 1]?.name ?? null,
          onPrev: () => setOpen(sequence[position - 1] ?? null),
          onNext: () => setOpen(sequence[position + 1] ?? null),
        }
      : undefined;
  // Posição de cada seção na pilha (algumas só aparecem quando há dados).
  let stackIndex = 0;
  const next = () => stackIndex++;

  // As seções, na ordem da pilha (o índice segue a ordem em que são montadas).
  const analysisSections = (
    <>
      {(a.score !== null || deck.bracket) && (
        <Section title={t('deckScore')} index={next()}>
          {a.score !== null && <Tip id="deck-analysis" />}
          {a.score !== null && (
            <>
              <AppText style={{ fontSize: 28, fontWeight: '800' }}>
                {t('deckScoreValue', { score: a.score })}
              </AppText>
              <View
                accessible={false}
                importantForAccessibility="no-hide-descendants"
                style={{ height: 10, borderRadius: 5, backgroundColor: colors.surfaceMuted }}
              >
                <View
                  style={{
                    width: `${Math.max(0, Math.min(100, a.score))}%`,
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: colors.brand,
                  }}
                />
              </View>
            </>
          )}
          {deck.bracket && (
            <AppText>
              {t('deckBracket', {
                bracket:
                  deck.bracket.minimum >= 4
                    ? t('deckBracketPlus', { bracket: 4 })
                    : deck.bracket.minimum,
              })}
            </AppText>
          )}
          {deck.bracket && isBracketEstimate(deck.bracket) && (
            <BracketChecklist bracket={deck.bracket} />
          )}
        </Section>
      )}

      <Section title={t('deckValidation')} index={next()}>
        {a.validation.length === 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="ok" color={colors.success} />
            <AppText style={{ color: colors.success, flex: 1 }}>{t('deckValid')}</AppText>
          </View>
        ) : (
          a.validation.map((issue, i) => (
            <View key={i} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
                <View style={{ paddingTop: 3 }}>
                  <Icon name="warning" color={colors.danger} />
                </View>
                <AppText style={{ color: colors.danger, flex: 1 }}>
                  {tKey('deckIssue', issue.code, issue as Record<string, string | number>)}
                </AppText>
              </View>
              {/* Fora da identidade (11.5): as cores e, para o dono, mover ou remover. */}
              {issue.code === 'color_identity' && (
                <IdentityFix
                  deck={deck}
                  name={String((issue as { name?: string }).name ?? '')}
                  colors={(issue as { colors?: string[] }).colors ?? []}
                  onChanged={onChanged}
                />
              )}
            </View>
          ))
        )}
      </Section>

      <Section title={t('deckCurve')} index={next()}>
        {CURVE.map((bucket) => {
          const value = a.manaCurve[bucket] ?? 0;
          return (
            <View
              key={bucket}
              accessible
              accessibilityLabel={t('deckCurveBar', { bucket, count: value })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <AppText style={{ width: 28, fontWeight: '700' }}>{bucket}</AppText>
              <View style={{ flex: 1, height: 14 }}>
                <View
                  style={{
                    width: `${(value / maxCurve) * 100}%`,
                    minWidth: value ? 4 : 0,
                    height: 14,
                    borderRadius: 4,
                    backgroundColor: colors.brand,
                  }}
                />
              </View>
              <AppText style={{ width: 28, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                {value}
              </AppText>
            </View>
          );
        })}
      </Section>

      {/* Base de mana e mão inicial: as mesmas partes da análise do site. */}
      {a.manaBase && a.manaBase.length > 0 && (
        <Section title={t('deckManaBase')} index={next()}>
          <AppText muted>{t('deckManaBaseHint')}</AppText>
          {a.manaBase.map((row) => {
            const sources = row.landSources + row.otherSources;
            const low = row.status !== 'ok';
            return (
              <View
                key={row.color}
                accessible
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}
              >
                <ManaCost cost={`{${row.color}}`} size={18} />
                <AppText style={{ flex: 1 }}>
                  {t('deckManaRow', {
                    color: t(`recordsColor${row.color}` as MessageKey),
                    sources,
                    target: row.recommended,
                    share: Math.round(row.share * 100),
                  })}
                </AppText>
                {low && (
                  <AppText style={{ color: colors.danger, fontWeight: '700' }}>
                    {t(row.status === 'low' ? 'deckManaLow' : 'deckManaUnknown')}
                  </AppText>
                )}
              </View>
            );
          })}
        </Section>
      )}

      {a.handOdds && (
        <Section title={t('deckHandOdds')} index={next()}>
          <AppText style={{ fontSize: 22, fontWeight: '800' }}>
            {t('deckHandKeepable', { percent: Math.round(a.handOdds.keepable * 100) })}
          </AppText>
          <AppText>
            {t('deckHandExpected', {
              count: a.handOdds.expectedLands.toLocaleString(locale, { maximumFractionDigits: 1 }),
            })}
          </AppText>
          {a.handOdds.landDrops
            .filter((d) => d.turn >= 2 && d.turn <= 4)
            .map((d) => (
              <AppText key={d.turn} muted>
                {t('deckHandLandDrop', {
                  turn: d.turn,
                  onPlay: Math.round(d.onPlay * 100),
                  onDraw: Math.round(d.onDraw * 100),
                })}
              </AppText>
            ))}
        </Section>
      )}

      {/* Melhore com o que você já tem (17.2): só o dono, em formatos com metas por função. */}
      {deck.isOwner && onChanged && deckFormatProfile(deck.format).roleTargets && (
        <Section title={t('upgradesTitle')} index={next()}>
          <DeckUpgrades deck={deck} onChanged={changed} />
        </Section>
      )}

      {roles.length > 0 && (
        <Section title={t('deckRoles')} index={next()}>
          {roles.map(([role, value]) => (
            <View key={role} style={{ gap: 4, paddingVertical: 2 }}>
              <AppText>{t('deckRoleRow', { role: tKey('role', role), count: value })}</AppText>
              <RoleAlternatives deckId={deck.id} role={role} />
            </View>
          ))}
        </Section>
      )}

      {comparison.data && (
        <Section title={t('compareTitle')} index={next()}>
          <DeckCompare comparison={comparison.data} commander={a.commanders.join(' & ')} />
        </Section>
      )}
    </>
  );
  const cardsSection = (
    <Section title={t('deckCardsTitle')} index={next()}>
      {deck.isOwner && onChanged && (
        <View style={{ gap: 8 }}>
          <Button
            label={editing ? t('deckEditDone') : t('deckEditCards')}
            variant="secondary"
            accessibilityState={{ expanded: editing }}
            onPress={() => {
              // Deck importado com link: entrar na edição avisa que mudar a lista desvincula.
              if (editing) return setEditing(false);
              void confirmUnlink(linkedSource(deck)).then((ok) => ok && setEditing(true));
            }}
            style={{ alignSelf: 'flex-start' }}
          />
          <AppText muted accessibilityLiveRegion="polite">
            {editMessage}
          </AppText>
          {editing && <AddCardForm deckId={deck.id} identity={identity} onChanged={changed} />}
        </View>
      )}
      {!editing && (
        <Choices
          label={t('deckViewLabel')}
          value={view}
          options={[
            { value: 'list', label: t('deckViewList') },
            { value: 'gallery', label: t('deckViewGallery') },
          ]}
          onChange={setView}
        />
      )}
      <Choices
        label={t('deckOrderLabel')}
        value={order}
        options={[
          { value: 'number', label: t('deckOrderNumber') },
          { value: 'name', label: t('deckOrderName') },
          { value: 'mana', label: t('deckOrderMana') },
        ]}
        onChange={setOrder}
      />
      {commanders.length > 0 && (
        <View>
          <AppText accessibilityRole="header" style={{ fontWeight: '700', marginTop: 4 }}>
            {t('deckGroupCount', {
              group: t('deckBoardCommander'),
              count: count(commanders),
            })}
          </AppText>
          {list(commanders)}
        </View>
      )}
      {groups.map(({ group, entries, count: total }) => (
        <View key={group}>
          <AppText accessibilityRole="header" style={{ fontWeight: '700', marginTop: 8 }}>
            {t('deckGroupCount', { group: tKey('deckType', group), count: total })}
          </AppText>
          {list(entries)}
        </View>
      ))}
      {others.map(({ board, lines }) => (
        <View key={board}>
          <AppText accessibilityRole="header" style={{ fontWeight: '700', marginTop: 8 }}>
            {t('deckGroupCount', { group: tKey('deckBoard', board), count: count(lines) })}
          </AppText>
          {list(lines)}
        </View>
      ))}
    </Section>
  );

  return (
    <>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        {art ? (
          // O comandante leva o foil raro (como no site).
          <Foil rarity="rare" radius={8}>
            <Image
              source={{ uri: art }}
              accessibilityIgnoresInvertColors
              accessible={false}
              style={{ width: 96, aspectRatio: 63 / 88, borderRadius: 8 }}
            />
          </Foil>
        ) : null}
        <View style={{ flex: 1, gap: 4 }}>
          <AppText accessibilityRole="header" style={styles.title}>
            {deck.name}
          </AppText>
          <AppText muted>
            {formatLabel(deck.format as GameFormat)} · {t('deckOwner', { name: deck.ownerName })}
          </AppText>
          <AppText muted>
            {t('deckSummary', {
              cards: a.totalCards,
              lands: a.lands,
              cmc: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(a.averageCmc),
            })}
          </AppText>
          {a.proxies > 0 && <AppText muted>{t('deckProxiesCount', { count: a.proxies })}</AppText>}
          {/* Mesa de testes solo (11.4). */}
          <Button
            label={t('ptOpen')}
            icon="play"
            variant="secondary"
            onPress={() => router.push({ pathname: '/testar/[id]', params: { id: deck.id } })}
            style={{ alignSelf: 'flex-start', marginTop: 4 }}
          />
        </View>
      </View>

      {wide ? (
        // Tablet: análise à esquerda e cartas à direita (a pilha fica desligada).
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
          <View style={{ flex: 1, gap: 16 }}>{analysisSections}</View>
          <View style={{ flex: 1.3, gap: 16 }}>{cardsSection}</View>
        </View>
      ) : (
        <>
          {analysisSections}
          {cardsSection}
        </>
      )}

      {printPicker.picker}
      <CardViewer line={open} onClose={() => setOpen(null)} navigation={navigation} />
    </>
  );
}
