'use client';

import { GAME_FORMATS, type GameFormat } from '@boramarcar/core';
import { tournamentShape, type TournamentStructure } from '@boramarcar/core/tournaments';
import { zonedLocalToUtc } from '@boramarcar/core/time';
import { useFormatter, useTimeZone, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { api } from '@/lib/api';
import { Checkbox } from '../ds/checkbox';
import { DateTimeField, fromLocalDateTime, toLocalDateTime } from '../ds/date-time-field';
import { Choices } from '../ds/choices';
import { NumberField } from '../ds/number-field';
import { Select } from '../ds/select';
import { Icon } from '../icons';
import { FormError, useApiAction } from '../use-api-action';
import { StructureSelect } from './structure-select';
import { TopCutSelect } from './top-cut-select';

/** Valor do seletor de encontro que cria um encontro novo junto com o torneio. */
const NEW_EVENT = 'novo';

/**
 * Criar torneio (9.1): encontro, nome, formato e, se quiser, melhor de N, rodadas e pontos.
 * O encontro padrão é o próximo marcado; sem nenhum, cria um encontro novo (data e hora) junto
 * com o torneio, em vez de escolher em silêncio um encontro que já aconteceu.
 */
export function TournamentForm({
  groupId,
  events,
  defaultEventId,
  defaultFormat,
}: {
  groupId: string;
  events: { id: string; title: string; startsAt: string; past: boolean }[];
  defaultEventId: string | null;
  defaultFormat: GameFormat;
}) {
  const t = useTranslations('tournaments');
  const tf = useTranslations('formats');
  const format = useFormatter();
  const router = useRouter();
  const id = useId();
  const { run, error, pending } = useApiAction();
  const tds = useTranslations('ds');
  const timeZone = useTimeZone() ?? 'America/Sao_Paulo';
  const [eventId, setEventId] = useState(defaultEventId ?? NEW_EVENT);
  const [startsAt, setStartsAt] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);
  const creating = eventId === NEW_EVENT;
  const [name, setName] = useState('');
  const [game, setGame] = useState<GameFormat>(defaultFormat);
  const shape = tournamentShape(game);
  const [bestOf, setBestOf] = useState<'1' | '3'>('3');
  const [rounds, setRounds] = useState<number | null>(null);
  const [win, setWin] = useState<number | null>(3);
  const [draw, setDraw] = useState<number | null>(1);
  const [loss, setLoss] = useState<number | null>(0);
  const [counts, setCounts] = useState(true);
  const [topCut, setTopCut] = useState<number | null>(null);
  const [structure, setStructure] = useState<TournamentStructure>('swiss');
  // Pods só no suíço (o campo nem aparece).
  const chosen: TournamentStructure = shape.table === 'pair' ? structure : 'swiss';
  const swiss = chosen === 'swiss';
  const hint = shape.entrantSize === 2 ? t('tableHint.duo') : t(`tableHint.${shape.table}`);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (creating && !startsAt) return setDateError(tds('dateRequired'));
        void run(
          async () => {
            const target = creating
              ? (
                  await api<{ event: { id: string } }>(`/api/v1/groups/${groupId}/events`, {
                    method: 'POST',
                    body: {
                      title: name.trim(),
                      startsAt: zonedLocalToUtc(startsAt, timeZone).toISOString(),
                    },
                  })
                ).event.id
              : eventId;
            return api<{ tournament: { id: string } }>(`/api/v1/events/${target}/tournaments`, {
              method: 'POST',
              body: {
                name,
                format: game,
                bestOf: shape.table === 'pair' ? Number(bestOf) : 1,
                rounds: swiss ? rounds : null,
                structure: chosen,
                points: { win: win ?? 0, draw: draw ?? 0, loss: loss ?? 0 },
                countsInRanking: counts,
                topCut: swiss && shape.entrantSize === 1 ? topCut : null,
              },
            });
          },
          (r) => router.push(`/torneios/${r.tournament.id}`),
        );
      }}
    >
      <Select
        label={t('eventLabel')}
        value={eventId}
        onChange={setEventId}
        options={[
          { value: NEW_EVENT, label: t('newEventOption') },
          ...events.map((e) => {
            const date = format.dateTime(new Date(e.startsAt), { dateStyle: 'medium' });
            return {
              value: e.id,
              label: e.past
                ? t('pastEventOption', { title: e.title, date })
                : `${e.title} · ${date}`,
            };
          }),
        ]}
      />
      {creating && (
        <div className="space-y-1">
          <p className="muted text-sm">{t('newEventHint')}</p>
          <DateTimeField
            legend={t('newEventWhen')}
            value={fromLocalDateTime(startsAt)}
            onChange={(v) => {
              setStartsAt(toLocalDateTime(v));
              setDateError(null);
            }}
            error={dateError ?? undefined}
          />
        </div>
      )}
      <div>
        <label className="label" htmlFor={`${id}-name`}>
          {t('name')}
        </label>
        <input
          id={`${id}-name`}
          className="input"
          required
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <Select
        label={t('format')}
        value={game}
        onChange={setGame}
        description={hint}
        options={GAME_FORMATS.map((f) => ({ value: f, label: tf(f) }))}
      />
      {shape.table === 'pair' && (
        <Choices
          label={t('bestOf')}
          value={bestOf}
          onChange={setBestOf}
          options={[
            { value: '1', label: t('bestOfOption', { count: 1 }) },
            { value: '3', label: t('bestOfOption', { count: 3 }) },
          ]}
        />
      )}
      <StructureSelect table={shape.table} value={structure} onChange={setStructure} />
      {swiss && (
        <NumberField
          label={t('rounds')}
          value={rounds}
          onChange={setRounds}
          min={1}
          max={15}
          description={t('roundsHint')}
        />
      )}
      {/* Top cut: um contra um e pods (no 2HG ainda não). */}
      {swiss && shape.entrantSize === 1 && (
        <TopCutSelect table={shape.table} value={topCut} onChange={setTopCut} />
      )}
      <fieldset>
        <legend className="label">{t('points')}</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <NumberField label={t('pointsWin')} value={win} onChange={setWin} min={0} max={20} />
          <NumberField label={t('pointsDraw')} value={draw} onChange={setDraw} min={0} max={20} />
          <NumberField label={t('pointsLoss')} value={loss} onChange={setLoss} min={0} max={20} />
        </div>
      </fieldset>
      <Checkbox label={t('countsInRanking')} checked={counts} onChange={setCounts} />
      <FormError message={error} />
      <button className="btn-primary" disabled={pending || !eventId || !name.trim()}>
        <Icon name="add" />
        {t('create')}
      </button>
    </form>
  );
}
