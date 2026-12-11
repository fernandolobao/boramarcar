'use client';

import {
  acceptsDraftDecks,
  FORMAT_RULES,
  GAME_FORMATS,
  type GameFormat,
  type GameResult,
} from '@boramarcar/core';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { FormError, useApiAction } from './use-api-action';
import { Icon } from './icons';
import { NumberField } from './ds/number-field';
import { Choices } from './ds/choices';
import { Select } from '@/components/ds/select';
import { Checkbox } from '@/components/ds/checkbox';
import { toggleIn } from '@boramarcar/ui';

export interface GamePlayerOption {
  userId: string;
  name: string;
  decks: { id: string; name: string }[];
  /** Decks em rascunho do jogador (só os seus): entram só em partida de Draft. */
  draftDecks?: { id: string; name: string }[];
}

export interface GameInitial {
  format: GameFormat;
  firstPlayerId: string | null;
  winningTurn: number | null;
  durationMinutes: number | null;
  notes: string | null;
  players: {
    userId: string;
    result: GameResult;
    deckId: string | null;
    team: number | null;
    eliminatedOrder: number | null;
    /** Mulligans (17.9); `null` = não registrado. Partidas antigas não têm. */
    mulligans?: number | null;
  }[];
}

type Props = {
  players: GamePlayerOption[];
  defaultFormat: GameFormat;
  /** Registrar nova partida neste encontro… */
  eventId?: string;
  /** …ou editar uma partida existente. */
  gameId?: string;
  initial?: GameInitial;
  onSaved?: () => void;
};

const toNumber = (value: string) => (value === '' ? null : Number(value));

/**
 * Formulário de partida (registrar ou editar). As regras mudam com o tipo de jogo:
 * todos contra todos (um vencedor), duelo (2 jogadores) ou times (vence o time).
 */
/** O deck escolhido vale neste tipo de jogo (rascunho só no Draft). */
function deckAllowed(
  players: GamePlayerOption[],
  format: GameFormat,
  userId: string,
  deckId: string | undefined,
) {
  const player = players.find((p) => p.userId === userId);
  if (!player || !deckId) return false;
  return (
    player.decks.some((d) => d.id === deckId) ||
    (acceptsDraftDecks(format) && (player.draftDecks ?? []).some((d) => d.id === deckId))
  );
}

export function GameForm({ players, defaultFormat, eventId, gameId, initial, onSaved }: Props) {
  const t = useTranslations('events');
  const tf = useTranslations('formats');
  const id = useId();
  const { run, error, pending } = useApiAction();

  const [format, setFormat] = useState<GameFormat>(initial?.format ?? defaultFormat);
  const rules = FORMAT_RULES[format];
  const [playing, setPlaying] = useState<string[]>(
    initial?.players.map((p) => p.userId) ??
      players.slice(0, rules.defaultTableSize).map((p) => p.userId),
  );
  const initialWinner = initial?.players.find((p) => p.result === 'win');
  const [winner, setWinner] = useState(initialWinner?.userId ?? '');
  const [winningTeam, setWinningTeam] = useState<number | null>(initialWinner?.team ?? null);
  const [isDraw, setIsDraw] = useState(
    initial ? initial.players.every((p) => p.result !== 'win') : false,
  );
  const [teamBy, setTeamBy] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      initial?.players.filter((p) => p.team).map((p) => [p.userId, p.team!]) ??
        players.slice(0, 4).map((p, i) => [p.userId, (i % 2) + 1]),
    ),
  );
  const [deckBy, setDeckBy] = useState<Record<string, string>>(() =>
    Object.fromEntries(initial?.players.map((p) => [p.userId, p.deckId ?? '']) ?? []),
  );
  const [eliminatedBy, setEliminatedBy] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      initial?.players.map((p) => [p.userId, p.eliminatedOrder?.toString() ?? '']) ?? [],
    ),
  );
  const [mulligansBy, setMulligansBy] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(initial?.players.map((p) => [p.userId, p.mulligans ?? null]) ?? []),
  );
  const [firstPlayerId, setFirstPlayerId] = useState(initial?.firstPlayerId ?? '');
  const [winningTurn, setWinningTurn] = useState<number | null>(initial?.winningTurn ?? null);
  const [duration, setDuration] = useState<number | null>(initial?.durationMinutes ?? null);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [saved, setSaved] = useState(false);

  const isTeams = rules.structure === 'teams';
  const teamCount = isTeams ? Math.max(2, Math.round(rules.maxPlayers / (rules.teamSize ?? 2))) : 0;
  const ordered = playing
    .map((userId) => players.find((p) => p.userId === userId))
    .filter((p): p is GamePlayerOption => Boolean(p));
  const countOk = playing.length >= rules.minPlayers && playing.length <= rules.maxPlayers;
  const resultOk = isDraw || (isTeams ? winningTeam !== null : playing.includes(winner));

  const payload = useMemo(
    () => ({
      format,
      firstPlayerId: playing.includes(firstPlayerId) ? firstPlayerId : null,
      winningTurn,
      durationMinutes: duration,
      notes: notes || null,
      players: playing.map((userId, index) => {
        const team = isTeams ? (teamBy[userId] ?? 1) : null;
        const result: GameResult = isDraw
          ? 'draw'
          : isTeams
            ? team === winningTeam
              ? 'win'
              : 'loss'
            : userId === winner
              ? 'win'
              : 'loss';
        return {
          userId,
          seat: index + 1,
          team,
          result,
          // Rascunho escolhido e depois troca para outro tipo de jogo: não vai junto.
          deckId: deckAllowed(players, format, userId, deckBy[userId]) ? deckBy[userId]! : null,
          eliminatedOrder: result === 'win' ? null : toNumber(eliminatedBy[userId] ?? ''),
          mulligans: mulligansBy[userId] ?? null,
        };
      }),
    }),
    [
      format,
      playing,
      firstPlayerId,
      winningTurn,
      duration,
      notes,
      isTeams,
      teamBy,
      isDraw,
      winningTeam,
      winner,
      deckBy,
      eliminatedBy,
      mulligansBy,
      players,
    ],
  );

  /** Decks que o jogador pode usar neste tipo de jogo (rascunhos só no Draft). */
  function deckOptions(userId: string) {
    const player = players.find((p) => p.userId === userId);
    if (!player) return [];
    return [
      ...player.decks,
      ...(acceptsDraftDecks(format)
        ? (player.draftDecks ?? []).map((d) => ({ ...d, name: t('draftDeck', { name: d.name }) }))
        : []),
    ];
  }

  function changeFormat(next: GameFormat) {
    const nextRules = FORMAT_RULES[next];
    setFormat(next);
    setSaved(false);
    // Ajusta a seleção ao novo número de jogadores, sem perder quem já estava marcado.
    setPlaying((prev) => {
      const base = prev.length ? prev : players.map((p) => p.userId);
      const filled = [
        ...base,
        ...players.map((p) => p.userId).filter((u) => !base.includes(u)),
      ].slice(0, Math.max(nextRules.minPlayers, Math.min(base.length, nextRules.maxPlayers)));
      if (nextRules.structure === 'teams') {
        setTeamBy(Object.fromEntries(filled.map((u, i) => [u, (i % 2) + 1])));
      }
      return filled;
    });
  }

  const showElimination = !isTeams && playing.length >= 3;
  const countHint =
    rules.minPlayers === rules.maxPlayers
      ? t('playersExact', { min: rules.minPlayers, count: playing.length })
      : t('playersRange', { min: rules.minPlayers, max: rules.maxPlayers, count: playing.length });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        void run(
          () =>
            gameId
              ? api(`/api/v1/games/${gameId}`, { method: 'PUT', body: payload })
              : api(`/api/v1/events/${eventId}/games`, { method: 'POST', body: payload }),
          () => {
            setSaved(true);
            if (!gameId) {
              setWinner('');
              setWinningTeam(null);
              setIsDraw(false);
              setNotes('');
              setWinningTurn(null);
              setDuration(null);
              setEliminatedBy({});
              setFirstPlayerId('');
            }
            onSaved?.();
          },
        );
      }}
    >
      <div className="max-w-xs">
        <Select
          label={t('format')}
          id={`${id}-format`}
          value={String(format)}
          onChange={(v) => changeFormat(v as GameFormat)}
          options={GAME_FORMATS.map((f) => ({ value: String(f), label: tf(f) }))}
        />
      </div>

      <fieldset>
        <legend className="label">{t('playing')}</legend>
        <p
          id={`${id}-count`}
          className={`text-sm ${countOk ? 'muted' : 'font-medium text-amber-800 dark:text-amber-300'}`}
        >
          {countHint}
        </p>
        <ul className="mt-2 divide-y divide-ink-200 rounded-xl border border-ink-300 dark:divide-ink-800 dark:border-ink-700">
          {players.map((player) => {
            const isPlaying = playing.includes(player.userId);
            return (
              <li
                key={player.userId}
                className="grid gap-2 px-3 py-2.5 sm:grid-cols-[minmax(10rem,1fr)_auto_minmax(10rem,14rem)] sm:items-center"
              >
                <Checkbox
                  label={player.name}
                  checked={isPlaying}
                  describedBy={`${id}-count`}
                  onChange={(on) => {
                    setSaved(false);
                    setPlaying((prev) => toggleIn(prev, player.userId, on));
                  }}
                  className="font-medium"
                />

                <div className="flex flex-wrap items-center gap-3 ps-7 sm:ps-0">
                  {isTeams ? (
                    <Select
                      label={t('teamOf', { name: player.name })}
                      hideLabel
                      value={String(teamBy[player.userId] ?? 1)}
                      onChange={(v) =>
                        setTeamBy((prev) => ({ ...prev, [player.userId]: Number(v) }))
                      }
                      disabled={!isPlaying}
                      className="w-auto"
                      options={Array.from({ length: teamCount }, (_, i) => ({
                        value: String(i + 1),
                        label: t('teamName', { number: i + 1 }),
                      }))}
                    />
                  ) : (
                    <label className="flex min-h-6 items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={`${id}-winner`}
                        aria-label={`${t('result.win')}: ${player.name}`}
                        disabled={!isPlaying || isDraw}
                        checked={winner === player.userId}
                        onChange={() => setWinner(player.userId)}
                      />
                      {t('result.win')}
                    </label>
                  )}
                </div>

                <div className="ps-7 sm:ps-0">
                  {deckOptions(player.userId).length > 0 ? (
                    <Select
                      label={t('deckOf', { name: player.name })}
                      hideLabel
                      value={
                        deckOptions(player.userId).some((d) => d.id === deckBy[player.userId])
                          ? String(deckBy[player.userId])
                          : ''
                      }
                      onChange={(v) => setDeckBy((prev) => ({ ...prev, [player.userId]: v }))}
                      disabled={!isPlaying}
                      options={[
                        { value: '', label: `${t('deck')}: —` },
                        ...deckOptions(player.userId).map((deck) => ({
                          value: String(deck.id),
                          label: deck.name,
                        })),
                      ]}
                    />
                  ) : (
                    <span className="muted text-sm">{t('noDeck')}</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </fieldset>

      {isTeams && (
        <Choices
          label={t('winningTeam')}
          value={winningTeam === null ? null : String(winningTeam)}
          onChange={(v) => setWinningTeam(Number(v))}
          options={Array.from({ length: teamCount }, (_, i) => {
            const team = i + 1;
            const names = ordered
              .filter((p) => (teamBy[p.userId] ?? 1) === team)
              .map((p) => p.name);
            return {
              value: String(team),
              label: t('teamName', { number: team }),
              description: names.length > 0 ? `(${names.join(', ')})` : undefined,
              disabled: isDraw,
            };
          })}
        />
      )}

      <Checkbox label={t('isDraw')} checked={isDraw} onChange={setIsDraw} />

      <details
        className="rounded-xl border border-ink-300 px-3 py-2 dark:border-ink-700"
        open={Boolean(initial?.winningTurn || initial?.firstPlayerId || initial?.durationMinutes)}
      >
        <summary className="cursor-pointer py-1 font-medium">{t('details')}</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <Select
              label={t('firstPlayer')}
              id={`${id}-first`}
              value={String(playing.includes(firstPlayerId) ? firstPlayerId : '')}
              onChange={(v) => setFirstPlayerId(v)}
              options={[
                { value: '', label: '—' },
                ...ordered.map((p) => ({ value: String(p.userId), label: p.name })),
              ]}
            />
          </div>
          <div>
            <NumberField
              id={`${id}-turn`}
              label={t('winningTurn')}
              value={winningTurn}
              onChange={setWinningTurn}
              min={1}
              max={99}
            />
          </div>
          <div>
            <NumberField
              id={`${id}-duration`}
              label={t('duration')}
              value={duration}
              onChange={setDuration}
              min={1}
              max={1440}
            />
          </div>
        </div>
        {showElimination && (
          <fieldset className="mt-4">
            <legend className="label">{t('eliminatedOrder')}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {ordered
                .filter((p) => isDraw || p.userId !== winner)
                .map((p) => (
                  <div key={p.userId}>
                    <Select
                      label={p.name}
                      id={`${id}-out-${p.userId}`}
                      value={String(eliminatedBy[p.userId] ?? '')}
                      onChange={(v) => setEliminatedBy((prev) => ({ ...prev, [p.userId]: v }))}
                      options={[
                        { value: '', label: t('notEliminated') },
                        ...Array.from({ length: playing.length - 1 }, (_, i) => ({
                          value: String(i + 1),
                          label: t('eliminatedPosition', { position: i + 1 }),
                        })),
                      ]}
                    />
                  </div>
                ))}
            </div>
          </fieldset>
        )}
        {/* Mulligans (17.9): opcional; em branco = não registrado (não conta como zero). */}
        <fieldset className="mt-4">
          <legend className="label">{t('mulligans')}</legend>
          <p className="muted mb-2 text-sm">{t('mulligansHint')}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {ordered.map((p) => (
              <div key={p.userId}>
                <NumberField
                  id={`${id}-mull-${p.userId}`}
                  label={p.name}
                  value={mulligansBy[p.userId] ?? null}
                  onChange={(v) => setMulligansBy((prev) => ({ ...prev, [p.userId]: v }))}
                  min={0}
                  max={7}
                />
              </div>
            ))}
          </div>
        </fieldset>
      </details>

      <div>
        <label className="label" htmlFor={`${id}-notes`}>
          {t('notes')}
        </label>
        <input
          id={`${id}-notes`}
          className="input"
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={pending || !countOk || !resultOk}>
          <Icon name={gameId ? 'save' : 'add'} />
          {gameId ? t('saveGame') : t('recordGame')}
        </button>
        {saved && !error && (
          <span role="status" className="muted">
            {t('gameSaved')}
          </span>
        )}
      </div>
      <FormError message={error} />
    </form>
  );
}
