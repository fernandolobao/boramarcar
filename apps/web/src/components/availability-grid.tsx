'use client';

import type { WeekGrid } from '@boramarcar/core/availability';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import * as Sentry from '@sentry/nextjs';
import { api, ApiError } from '@/lib/api';
import { FormError, useApiAction } from './use-api-action';

/**
 * DIAGNÓSTICO TEMPORÁRIO (03/12/2026): no Samsung Internet, tocar nas células não marca para
 * uma jogadora (outros botões funcionam; não reproduz em emulação). Avisa o Sentry (sem dados
 * pessoais: o navegador e a versão vêm do próprio Sentry) em que ponto o toque se perde. Remover
 * depois de achar a causa.
 */
const diag = (step: string, extra: Record<string, unknown> = {}) =>
  Sentry.captureMessage(`[grade-disponibilidade] ${step}`, {
    level: 'warning',
    tags: { diag: 'availability-grid' },
    extra,
  });

interface Props {
  groupId: string;
  grid: WeekGrid;
  members: { userId: string; name: string }[];
  minPlayers: number;
}

/**
 * Grade semanal (padrão ARIA "grid"): uma parada de Tab, navegação pelas setas,
 * Home/End na linha e Enter/Espaço para marcar ou desmarcar a própria disponibilidade.
 */
export function AvailabilityGrid({ groupId, grid, members, minPlayers }: Props) {
  const t = useTranslations('availability');
  const format = useFormatter();
  const { run, error, pending } = useApiAction();
  const [active, setActive] = useState<[number, number]>([0, 0]); // [hora, dia]
  // Atualização otimista: a célula muda no toque (num celular com rede lenta, refazer a página
  // levava ~2,5 s e parecia que o toque não tinha funcionado). Quando os dados novos chegam do
  // servidor, vale o servidor; se o pedido falha, a célula volta e o erro aparece.
  const [optimistic, setOptimistic] = useState<Map<string, 'once' | 'none'>>(() => new Map());
  const [seenGrid, setSeenGrid] = useState(grid);
  if (seenGrid !== grid) {
    setSeenGrid(grid);
    setOptimistic(new Map());
  }
  const mineOf = (dayIndex: number, hourIndex: number) =>
    optimistic.get(`${dayIndex}:${hourIndex}`) ?? grid.cells[dayIndex]![hourIndex]!.mine;
  const cellRefs = useRef<(HTMLButtonElement | null)[][]>([]);
  /** Toque terminado que ainda não virou clique (diagnóstico). */
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Onde o toque começou e quantos avisos de toque cancelado já foram (diagnóstico). */
  const tapStart = useRef<{ x: number; y: number } | null>(null);
  const cancelReports = useRef(0);
  const tableRef = useRef<HTMLTableElement>(null);
  // Diagnóstico: toque dentro da área visível da grade que o navegador entrega a OUTRO elemento
  // (hipótese: o recorte/transform das seções empilhadas desatualizado no hit-test). Avisa quem
  // recebeu o toque e o que está empilhado no ponto (tag, classes, data-stack; nada pessoal).
  useEffect(() => {
    let reports = 0;
    const describe = (node: EventTarget | Element | null) => {
      if (!(node instanceof Element)) return String(node);
      const classes = (node.getAttribute('class') ?? '').split(/\s+/).slice(0, 3).join('.');
      const stack = node.closest('[data-stack]')?.getAttribute('data-stack');
      return `${node.tagName.toLowerCase()}${classes ? `.${classes}` : ''}${stack ? ` [stack=${stack}]` : ''}`;
    };
    const onDown = (e: PointerEvent) => {
      const table = tableRef.current;
      if (!table || e.pointerType === 'mouse' || reports >= 3) return;
      const r = table.getBoundingClientRect();
      const inside =
        e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside || (e.target instanceof Node && table.contains(e.target))) return;
      reports += 1;
      diag('toque na grade caiu fora dela', {
        pointerType: e.pointerType,
        target: describe(e.target),
        stack:
          typeof document.elementsFromPoint === 'function'
            ? document.elementsFromPoint(e.clientX, e.clientY).slice(0, 3).map(describe)
            : null,
      });
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, []);
  // Diagnóstico: a grade abriu no Samsung Internet (o navegador do problema)? Sem dado pessoal: só
  // a largura da tela; navegador e versão vêm do próprio Sentry.
  useEffect(() => {
    if (/SamsungBrowser/.test(navigator.userAgent))
      diag('grade aberta', { width: window.innerWidth });
  }, []);
  const names = new Map(members.map((m) => [m.userId, m.name]));
  const dayDate = (day: string) => new Date(`${day}T12:00:00Z`);

  const focusCell = (row: number, col: number) => {
    const r = Math.max(0, Math.min(grid.hours.length - 1, row));
    const c = Math.max(0, Math.min(grid.days.length - 1, col));
    setActive([r, c]);
    cellRefs.current[r]?.[c]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent, row: number, col: number) => {
    const moves: Record<string, [number, number]> = {
      ArrowUp: [row - 1, col],
      ArrowDown: [row + 1, col],
      ArrowLeft: [row, col - 1],
      ArrowRight: [row, col + 1],
      Home: [row, 0],
      End: [row, grid.days.length - 1],
      PageUp: [0, col],
      PageDown: [grid.hours.length - 1, col],
    };
    const target = moves[e.key];
    if (!target) return;
    e.preventDefault();
    focusCell(...target);
  };

  const toggle = (dayIndex: number, hourIndex: number) => {
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = null;
    const cell = grid.cells[dayIndex]![hourIndex]!;
    const mine = mineOf(dayIndex, hourIndex);
    if (mine === 'weekly') return;
    if (pending) diag('clique com outro pedido em andamento');
    const key = `${dayIndex}:${hourIndex}`;
    const next = mine === 'none' ? 'once' : 'none';
    // O otimista só entra quando o pedido sai de fato (um segundo toque com outro no ar é
    // ignorado pelo useApiAction e não deve mudar a célula).
    void run(async () => {
      setOptimistic((m) => new Map(m).set(key, next));
      try {
        return await api(`/api/v1/groups/${groupId}/availability/range`, {
          method: 'PUT',
          body: { start: cell.start, end: cell.end, available: mine === 'none' },
        });
      } catch (error) {
        setOptimistic((m) => {
          const copy = new Map(m);
          copy.delete(key);
          return copy;
        });
        diag('pedido falhou', {
          status: error instanceof ApiError ? error.status : null,
          code: error instanceof ApiError ? error.code : String(error),
        });
        throw error;
      }
    });
  };

  const first = grid.days[0]!;
  const last = grid.days[grid.days.length - 1]!;

  return (
    <div className="space-y-3">
      <p id="grid-hint" className="muted">
        {t('gridHint')}
      </p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label={t('legend')}>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block size-3 rounded bg-brand-600" />
          {t('legendFull', { min: minPlayers })}
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block size-3 rounded ring-2 ring-ink-900 ring-inset dark:ring-ink-100"
          />
          {t('legendMine')}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true">↻</span>
          {t('legendWeekly')}
        </li>
      </ul>
      <div className="overflow-x-auto">
        {/* <table role="grid"> é o padrão de grade de dados do ARIA APG; a regra do lint é um falso positivo. */}
        <table
          ref={tableRef}
          role="grid" // eslint-disable-line jsx-a11y/no-noninteractive-element-to-interactive-role
          aria-describedby="grid-hint"
          aria-readonly={false}
          className="w-full min-w-[15rem] table-fixed border-separate border-spacing-0.5 text-xs sm:border-spacing-1"
        >
          <caption className="sr-only">
            {t('gridCaption', {
              start: format.dateTime(dayDate(first), {
                day: '2-digit',
                month: 'short',
                timeZone: 'UTC',
              }),
              end: format.dateTime(dayDate(last), {
                day: '2-digit',
                month: 'short',
                timeZone: 'UTC',
              }),
            })}
          </caption>
          <thead>
            <tr>
              <th scope="col" className="w-10 text-left font-medium text-ink-600 dark:text-ink-400">
                <span className="sr-only">{t('hour')}</span>
              </th>
              {grid.days.map((day) => (
                <th key={day} scope="col" className="font-medium">
                  <span className="block capitalize">
                    {format.dateTime(dayDate(day), { weekday: 'short', timeZone: 'UTC' })}
                  </span>
                  <span className="block text-ink-600 dark:text-ink-400">
                    {format.dateTime(dayDate(day), {
                      day: '2-digit',
                      month: '2-digit',
                      timeZone: 'UTC',
                    })}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.hours.map((hour, hourIndex) => (
              <tr key={hour}>
                <th
                  scope="row"
                  className="pr-1 text-right font-medium tabular-nums text-ink-600 dark:text-ink-400"
                >
                  {String(hour).padStart(2, '0')}h
                </th>
                {grid.days.map((day, dayIndex) => {
                  const cell = grid.cells[dayIndex]![hourIndex]!;
                  const mine = mineOf(dayIndex, hourIndex);
                  // Contagem com o toque ainda não confirmado pelo servidor (±1 da própria pessoa).
                  const count =
                    cell.userIds.length +
                    (cell.mine === 'none' && mine !== 'none'
                      ? 1
                      : cell.mine !== 'none' && mine === 'none'
                        ? -1
                        : 0);
                  const full = count >= minPlayers;
                  const isActive = active[0] === hourIndex && active[1] === dayIndex;
                  const label = t('cellLabel', {
                    day: format.dateTime(dayDate(day), {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      timeZone: 'UTC',
                    }),
                    time: `${String(hour).padStart(2, '0')}h`,
                    count,
                    names: count
                      ? ` (${cell.userIds.map((id) => names.get(id) ?? id).join(', ')})`
                      : '',
                    mine: t(
                      mine === 'once'
                        ? 'cellMineOnce'
                        : mine === 'weekly'
                          ? 'cellMineWeekly'
                          : 'cellMineNone',
                    ),
                  });
                  return (
                    <td key={day} role="gridcell" className="p-0">
                      <button
                        ref={(el) => {
                          (cellRefs.current[hourIndex] ??= [])[dayIndex] = el;
                        }}
                        type="button"
                        tabIndex={isActive ? 0 : -1}
                        aria-label={label}
                        aria-pressed={mine !== 'none'}
                        aria-disabled={mine === 'weekly' || pending}
                        title={label}
                        onFocus={() => setActive([hourIndex, dayIndex])}
                        onKeyDown={(e) => onKeyDown(e, hourIndex, dayIndex)}
                        onClick={() => toggle(dayIndex, hourIndex)}
                        // Diagnóstico: toque cancelado (o navegador tratou como rolagem; não
                        // vira clique nem pointerup). Até 5 avisos por página.
                        onPointerDown={(e) => {
                          tapStart.current = { x: e.clientX, y: e.clientY };
                        }}
                        onPointerCancel={(e) => {
                          if (e.pointerType === 'mouse' || cancelReports.current >= 5) return;
                          cancelReports.current += 1;
                          const start = tapStart.current;
                          diag('toque cancelado', {
                            pointerType: e.pointerType,
                            moved: start
                              ? Math.round(Math.hypot(e.clientX - start.x, e.clientY - start.y))
                              : null,
                          });
                        }}
                        // Diagnóstico: toque que termina sem virar clique em 1,2 s.
                        onPointerUp={(e) => {
                          if (e.pointerType === 'mouse') return;
                          if (tapTimer.current) clearTimeout(tapTimer.current);
                          tapTimer.current = setTimeout(
                            () => diag('toque sem clique', { pointerType: e.pointerType }),
                            1200,
                          );
                        }}
                        className={[
                          // touch-manipulation: sem a espera do toque duplo (zoom) e menos chance
                          // de o navegador confundir o toque com um gesto na área que rola.
                          'flex h-8 w-full touch-manipulation items-center justify-center gap-0.5 rounded-md tabular-nums',
                          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500',
                          'aria-disabled:cursor-not-allowed',
                          full
                            ? 'bg-brand-600 font-semibold text-white'
                            : count
                              ? 'bg-brand-100 text-brand-700 dark:bg-brand-700/40 dark:text-brand-100'
                              : 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-400',
                          mine !== 'none' ? 'ring-2 ring-ink-900 ring-inset dark:ring-ink-100' : '',
                        ].join(' ')}
                      >
                        <span aria-hidden="true">{count || ''}</span>
                        {mine === 'weekly' && <span aria-hidden="true">↻</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <FormError message={error} />
    </div>
  );
}
