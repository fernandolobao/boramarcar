'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import { api } from '@/lib/api';
import { CardNames } from './card-dialog';
import { Icon } from './icons';
import { FormError, useApiAction } from './use-api-action';

type Axis = 'speed' | 'power' | 'interaction' | 'protection' | 'resilience' | 'consistency';

interface Indicator {
  key: string;
  value: number | null;
  score: number;
  weight: number;
  cards?: string[];
}

interface ArcanaView {
  result: {
    engine: {
      cards: string[];
      source: 'owner' | 'combo' | 'commander' | 'route' | 'none';
      mode: 'all' | 'any';
      combos: { cards: string[] }[];
    };
    axes: { axis: Axis; score: number; raw: number; indicators: Indicator[] }[];
    simulation: { games: number; engineTurn: number | null; goldTurn: number | null };
  };
  ownerEngine: boolean;
  isOwner: boolean;
  candidates: string[];
}

/** Indicadores que o core devolve (as chaves das mensagens `decks.arcana.indicators`). */
type IndicatorKey =
  | 'engineTurn'
  | 'goldTurn'
  | 'ramp'
  | 'burst'
  | 'reach'
  | 'pressure'
  | 'answers.creature'
  | 'answers.wide'
  | 'answers.artifact'
  | 'answers.enchantment'
  | 'answers.stack'
  | 'covered'
  | 'engineGuards'
  | 'lifeDefense'
  | 'winRoutes'
  | 'commanderDependence'
  | 'redundancy'
  | 'locks'
  | 'engineByTurn6'
  | 'drawAndTutors'
  | 'openingHand'
  | 'colorFixing';

/** Como mostrar o valor de cada indicador. */
const KIND: Record<string, 'turn' | 'percent' | 'count' | 'damage'> = {
  engineTurn: 'turn',
  goldTurn: 'turn',
  engineByTurn6: 'percent',
  openingHand: 'percent',
  colorFixing: 'percent',
  reach: 'percent',
  commanderDependence: 'percent',
  removalsStopped: 'percent',
  survivesRemoval: 'percent',
  burst: 'damage',
  pressure: 'damage',
};

/** Hexágono (radar) das seis notas. Decorativo: as notas estão em texto ao lado. */
function Hexagon({ axes, label }: { axes: { name: string; score: number }[]; label: string }) {
  const size = 280;
  const center = size / 2;
  const radius = 104;
  const point = (i: number, value: number) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
    const r = (radius * value) / 10;
    return [center + r * Math.cos(angle), center + r * Math.sin(angle)] as const;
  };
  const ring = (value: number) => axes.map((_, i) => point(i, value).join(',')).join(' ');
  return (
    <svg
      // Margem dos lados para os rótulos (nome e nota) caberem sem corte.
      viewBox={`-56 -6 ${size + 112} ${size + 12}`}
      className="mx-auto w-full"
      aria-hidden="true"
      data-testid="arcana-hexagon"
    >
      <title>{label}</title>
      {[2, 4, 6, 8, 10].map((v) => (
        <polygon key={v} points={ring(v)} className="fill-none stroke-line" strokeWidth={1} />
      ))}
      {axes.map((_, i) => {
        const [x, y] = point(i, 10);
        return (
          <line
            key={i}
            x1={center}
            y1={center}
            x2={x}
            y2={y}
            className="stroke-line"
            strokeWidth={1}
          />
        );
      })}
      <polygon
        points={axes.map((a, i) => point(i, a.score).join(',')).join(' ')}
        className="fill-primary/20 stroke-primary"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {axes.map((a, i) => {
        const [x, y] = point(i, a.score);
        const [lx, ly] = point(i, 11.9);
        return (
          <g key={a.name}>
            <circle cx={x} cy={y} r={4} className="fill-primary stroke-surface" strokeWidth={2}>
              <title>{`${a.name}: ${a.score}`}</title>
            </circle>
            <text
              x={lx}
              y={ly}
              textAnchor={Math.abs(lx - center) < 4 ? 'middle' : lx > center ? 'start' : 'end'}
              dominantBaseline="middle"
              className="fill-fg text-[11px] font-medium"
            >
              {a.name} <tspan className="font-bold">{a.score}</tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Calculando: o hexágono se preenche em ciclo (decorativo; o texto ao lado diz o que acontece). */
function HexagonLoading() {
  const size = 120;
  const c = size / 2;
  const r = 52;
  const points = Array.from({ length: 6 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / 3;
    return `${c + r * Math.cos(angle)},${c + r * Math.sin(angle)}`;
  }).join(' ');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="size-16 shrink-0" aria-hidden="true">
      <polygon points={points} className="fill-none stroke-line" strokeWidth={2} />
      <polygon
        points={points}
        className="arcana-loading-fill fill-primary/60 stroke-primary"
        strokeWidth={2}
      />
    </svg>
  );
}

/** Ajustar o motor (só o dono): escolher as peças entre as cartas do deck. */
function EngineEditor({
  deckId,
  candidates,
  initial,
  ownerEngine,
  onSaved,
  onCancel,
}: {
  deckId: string;
  candidates: string[];
  initial: string[];
  ownerEngine: boolean;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations('decks.arcana');
  const id = useId();
  const { run, error, pending } = useApiAction();
  const [chosen, setChosen] = useState<string[]>(initial.filter((n) => candidates.includes(n)));
  const [filter, setFilter] = useState('');
  const shown = candidates.filter(
    (n) => chosen.includes(n) || n.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const save = (cards: string[] | null) =>
    run(() => api(`/api/v1/decks/${deckId}/arcana`, { method: 'PUT', body: { cards } }), onSaved);
  return (
    <form
      className="space-y-3 rounded-xl border border-line p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (chosen.length) void save(chosen);
      }}
    >
      <fieldset className="space-y-2">
        <legend className="font-semibold">{t('engineEditTitle')}</legend>
        <p className="muted text-sm">{t('engineEditHint')}</p>
        <label htmlFor={`${id}-filter`} className="block text-sm font-medium">
          {t('engineFilter')}
        </label>
        <input
          id={`${id}-filter`}
          type="search"
          className="input"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <p className="muted text-sm" role="status">
          {t('engineChosen', { count: chosen.length })}
        </p>
        <ul className="max-h-64 space-y-1 overflow-y-auto">
          {shown.map((name) => (
            <li key={name}>
              <label className="flex min-h-6 items-center gap-2">
                <input
                  type="checkbox"
                  checked={chosen.includes(name)}
                  onChange={() =>
                    setChosen((c) =>
                      c.includes(name) ? c.filter((x) => x !== name) : [...c, name],
                    )
                  }
                />
                {name}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={pending || chosen.length === 0}>
          <Icon name="save" />
          {t('engineSave')}
        </button>
        {ownerEngine && (
          <button
            type="button"
            className="btn-secondary"
            disabled={pending}
            onClick={() => void save(null)}
          >
            <Icon name="undo" />
            {t('engineAuto')}
          </button>
        )}
        <button type="button" className="btn-secondary" onClick={onCancel}>
          {t('cancel')}
        </button>
      </div>
      <FormError message={error} />
    </form>
  );
}

/**
 * "Discorda de alguma nota?": eixo, se deveria ser mais alta ou mais baixa e um porquê opcional.
 * Vai para quem administra (feedback do tipo `arcana`), com a nota vista e o motor.
 */
function ArcanaFeedback({
  deckId,
  axes,
  engine,
}: {
  deckId: string;
  axes: { axis: Axis; score: number }[];
  engine: string[];
}) {
  const t = useTranslations('decks.arcana');
  const id = useId();
  const { run, error, pending } = useApiAction();
  const [open, setOpen] = useState(false);
  const [axis, setAxis] = useState<Axis>(axes[0]?.axis ?? 'speed');
  const [direction, setDirection] = useState<'higher' | 'lower'>('higher');
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState<Axis | null>(null);
  const score = axes.find((a) => a.axis === axis)?.score ?? 1;
  return (
    <section className="space-y-2" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="section-title mb-0">
        {t('feedbackTitle')}
      </h3>
      <p className="muted text-sm">{t('feedbackHint')}</p>
      <p role="status" className="text-sm">
        {sent ? t('feedbackSent', { axis: t(`axes.${sent}.name`) }) : ''}
      </p>
      <button
        type="button"
        className="btn-secondary"
        aria-expanded={open}
        aria-controls={`${id}-form`}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="feedback" />
        {t('feedbackOpen')}
      </button>
      {open && (
        <form
          id={`${id}-form`}
          className="space-y-3 rounded-xl border border-line p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              () =>
                api(`/api/v1/decks/${deckId}/arcana/feedback`, {
                  method: 'POST',
                  body: { axis, direction, score, engine, comment: comment.trim() || null },
                }),
              () => {
                setSent(axis);
                setComment('');
                setOpen(false);
              },
            );
          }}
        >
          <div className="space-y-1">
            <label htmlFor={`${id}-axis`} className="block text-sm font-medium">
              {t('feedbackAxis')}
            </label>
            <select
              id={`${id}-axis`}
              className="select"
              value={axis}
              onChange={(e) => setAxis(e.target.value as Axis)}
            >
              {axes.map((a) => (
                <option key={a.axis} value={a.axis}>
                  {t(`axes.${a.axis}.name`)} ({t('scoreOf', { score: a.score })})
                </option>
              ))}
            </select>
          </div>
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">{t('feedbackDirection')}</legend>
            {(['higher', 'lower'] as const).map((d) => (
              <label key={d} className="flex min-h-6 items-center gap-2">
                <input
                  type="radio"
                  name={`${id}-direction`}
                  value={d}
                  checked={direction === d}
                  onChange={() => setDirection(d)}
                />
                {t(d === 'higher' ? 'feedbackHigher' : 'feedbackLower')}
              </label>
            ))}
          </fieldset>
          <div className="space-y-1">
            <label htmlFor={`${id}-comment`} className="block text-sm font-medium">
              {t('feedbackComment')}
            </label>
            <textarea
              id={`${id}-comment`}
              className="input min-h-20"
              maxLength={1000}
              aria-describedby={`${id}-comment-hint`}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <p id={`${id}-comment-hint`} className="muted text-sm">
              {t('feedbackCommentHint')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" disabled={pending}>
              {t('feedbackSend')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
              {t('cancel')}
            </button>
          </div>
          <FormError message={error} />
        </form>
      )}
    </section>
  );
}

/**
 * Bracket Arcana (atrás da flag `arcana-bracket`): seis notas de 1 a 10, o hexágono, o porquê de
 * cada nota (indicadores e cartas) e o motor do deck, com "ajustar" para o dono. Carrega quando a
 * aba é aberta (pode consultar o Scryfall Tagger na primeira vez).
 */
/** `duel`: Duel Commander (1 contra 1, sem bracket oficial); o padrão é o Commander. */
export function ArcanaBracket({ deckId, duel = false }: { deckId: string; duel?: boolean }) {
  const t = useTranslations('decks.arcana');
  const format = useFormatter();
  const [view, setView] = useState<ArcanaView | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let alive = true;
    api<{ arcana: ArcanaView }>(`/api/v1/decks/${deckId}/arcana`)
      .then((r) => {
        if (!alive) return;
        setView(r.arcana);
        setError(false);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, [deckId, reload]);

  if (error) {
    return (
      <p role="alert" className="text-danger">
        {t('loadError')}{' '}
        <button
          type="button"
          className="text-link underline"
          onClick={() => setReload((n) => n + 1)}
        >
          {t('retry')}
        </button>
      </p>
    );
  }
  if (!view)
    return (
      <div className="flex items-center gap-4 py-2">
        <HexagonLoading />
        <p className="muted" role="status">
          {t('loading')}
        </p>
      </div>
    );

  const { result } = view;
  const axisName = (a: Axis) => t(`axes.${a}.name`);
  const value = (i: Indicator) => {
    if (i.value === null) return t('never');
    switch (KIND[i.key]) {
      case 'turn':
        return t('turn', { turn: i.value });
      case 'percent':
        return format.number(i.value, { style: 'percent' });
      case 'damage':
        return t('damage', { value: format.number(i.value, { maximumFractionDigits: 1 }) });
      default:
        return format.number(i.value, { maximumFractionDigits: 2 });
    }
  };
  const { engine, simulation } = result;

  return (
    <div className="space-y-6">
      <p className="muted text-sm">{t(duel ? 'introDuel' : 'intro')}</p>

      <div className="grid items-center gap-6 md:grid-cols-2">
        <Hexagon
          label={t('hexagonLabel')}
          axes={result.axes.map((a) => ({ name: axisName(a.axis), score: a.score }))}
        />
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {result.axes.map((a) => (
            <div key={a.axis}>
              <dt className="muted text-sm">{axisName(a.axis)}</dt>
              <dd className="text-2xl font-bold tabular-nums">
                {a.score}
                <span className="muted text-sm font-normal"> / 10</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <section className="space-y-2" aria-labelledby="arcana-motor">
        <h3 id="arcana-motor" className="section-title mb-0">
          {t('engineTitle')}
        </h3>
        <p className="text-sm">
          {t(`engineSource.${engine.source}`, { count: engine.combos.length })}
        </p>
        {engine.cards.length > 0 && (
          <p className="font-medium">
            <CardNames names={engine.cards} separator={engine.mode === 'any' ? ' · ' : ' + '} />
          </p>
        )}
        <p className="muted text-sm">
          {t('simulation', {
            games: format.number(simulation.games),
            engine: simulation.engineTurn ?? 0,
            gold: simulation.goldTurn ?? 0,
            engineReady: simulation.engineTurn === null ? 'no' : 'yes',
            goldReady: simulation.goldTurn === null ? 'no' : 'yes',
          })}
        </p>
        {view.isOwner &&
          (editing ? (
            <EngineEditor
              deckId={deckId}
              candidates={view.candidates}
              initial={engine.cards}
              ownerEngine={view.ownerEngine}
              onCancel={() => setEditing(false)}
              onSaved={() => {
                setEditing(false);
                setView(null);
                setReload((n) => n + 1);
              }}
            />
          ) : (
            <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>
              <Icon name="edit" />
              {t('engineEdit')}
            </button>
          ))}
      </section>

      <section className="space-y-2" aria-labelledby="arcana-porque">
        <h3 id="arcana-porque" className="section-title mb-0">
          {t('howTitle')}
        </h3>
        <ul className="space-y-2">
          {result.axes.map((a) => (
            <li key={a.axis} className="rounded-xl border border-line">
              <details>
                <summary className="flex cursor-pointer items-baseline justify-between gap-3 rounded-xl p-3 focus-visible:outline-2 focus-visible:outline-focus">
                  <span>
                    <span className="font-semibold">{axisName(a.axis)}</span>{' '}
                    <span className="muted text-sm">{t(`axes.${a.axis}.hint`)}</span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums">
                    {t('scoreOf', { score: a.score })}
                  </span>
                </summary>
                <ul className="space-y-3 border-t border-line p-3 text-sm">
                  {a.indicators.map((i) => (
                    <li key={i.key}>
                      <p>
                        <span className="font-medium">
                          {t(`indicators.${i.key as IndicatorKey}`)}
                        </span>
                        : {value(i)}{' '}
                        <span className="muted">
                          ·{' '}
                          {t('weight', {
                            score: format.number(i.score, { style: 'percent' }),
                            weight: format.number(i.weight, { style: 'percent' }),
                          })}
                        </span>
                      </p>
                      {i.cards && i.cards.length > 0 && (
                        <p className="muted">
                          <CardNames names={i.cards.slice(0, 24)} />
                          {i.cards.length > 24 && ` ${t('more', { count: i.cards.length - 24 })}`}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      </section>

      <ArcanaFeedback
        deckId={deckId}
        axes={result.axes.map((a) => ({ axis: a.axis, score: a.score }))}
        engine={engine.cards}
      />
    </div>
  );
}
