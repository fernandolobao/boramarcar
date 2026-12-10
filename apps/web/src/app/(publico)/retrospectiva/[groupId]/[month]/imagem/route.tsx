import { getMonthlyRecap } from '@boramarcar/db';
import { themes } from '@boramarcar/tokens';
import { headers } from 'next/headers';
import { ImageResponse } from 'next/og';
import { getFormatter, getTranslations } from 'next-intl/server';
import { getDb } from '@/server/db';
import { canSeeMonthlyRecap } from '@/server/monthly-link';
import { FRAUNCES_600, SYMBOL_GOLD, WORDMARK_DARK } from '@/server/og/assets';
import { getSessionUser } from '@/server/session';

/** Vertical, no tamanho dos stories e do status do WhatsApp (4:5 também cabe no feed). */
const SIZE = { width: 1080, height: 1350 } as const;
const c = themes.light;

/**
 * Imagem da retrospectiva do mês ou do ano (17.1) para compartilhar: os números grandes, o
 * destaque, o comandante e o duelo. Mesmas regras da página: o código do período (`?k=`) ou ser do
 * grupo; só primeiros nomes.
 */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ groupId: string; month: string }> },
) {
  const { groupId, month } = await ctx.params;
  const key = new URL(req.url).searchParams.get('k') ?? undefined;
  const userId = await getSessionUser(await headers())
    .then((u) => u?.id ?? null)
    .catch(() => null);
  const db = getDb();
  if (!(await canSeeMonthlyRecap(db, { groupId, month, key, userId }))) {
    return new Response('Não encontrado', { status: 404 });
  }
  const view = await getMonthlyRecap(db, { groupId, month }).catch(() => null);
  if (!view) return new Response('Não encontrado', { status: 404 });

  const [t, format] = await Promise.all([getTranslations('monthly'), getFormatter()]);
  const r = view.recap;
  const label = view.year
    ? view.month
    : format.dateTime(view.from, { month: 'long', year: 'numeric', timeZone: view.timeZone });
  const name = (id: string) => view.names[id] ?? t('someone');
  const numbers = [
    { value: r.games, label: t('imageGames', { games: r.games }) },
    { value: r.nights, label: t('imageNights', { nights: r.nights }) },
    { value: r.players.length, label: t('imagePlayers', { players: r.players.length }) },
  ];
  const lines = [
    r.winner ? t('imageWinner', { name: name(r.winner.userId) }) : null,
    r.records.topCommander ? t('imageCommander', { name: r.records.topCommander.name }) : null,
    r.duel
      ? t('imageDuel', {
          a: name(r.duel.a),
          b: name(r.duel.b),
          aWins: r.duel.aWins,
          bWins: r.duel.bWins,
        })
      : null,
  ].filter((l): l is string => Boolean(l));

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: c.canvas,
        color: c.fg,
        fontFamily: 'Fraunces',
        padding: '72px 72px 64px',
        gap: 40,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse (satori) usa <img> */}
        <img src={SYMBOL_GOLD} alt="" width={72} height={72} />
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse (satori) usa <img> */}
        <img src={WORDMARK_DARK} alt="" width={283} height={50} />
      </div>
      <div
        style={{
          display: 'flex',
          alignSelf: 'flex-start',
          fontSize: 34,
          color: c.onAccent,
          backgroundColor: c.accent,
          borderRadius: 999,
          padding: '8px 26px',
        }}
      >
        {t(view.year ? 'eyebrowYear' : 'eyebrow')}
      </div>
      <div
        style={{
          display: 'flex',
          fontSize: view.year ? 200 : 110,
          lineHeight: 1,
          color: c.primary,
        }}
      >
        {label.charAt(0).toUpperCase() + label.slice(1)}
      </div>
      <div style={{ display: 'flex', gap: 24 }}>
        {numbers.map((n) => (
          <div
            key={n.label}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '28px 12px',
              borderRadius: 32,
              backgroundColor: c.surface,
              border: `3px solid ${c.line}`,
            }}
          >
            <div style={{ display: 'flex', fontSize: 110, lineHeight: 1 }}>{n.value}</div>
            <div style={{ display: 'flex', fontSize: 36, color: c.fgMuted }}>{n.label}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 22, flex: 1 }}>
        {lines.map((line) => (
          <div
            key={line}
            style={{
              display: 'flex',
              fontSize: 44,
              lineHeight: 1.25,
              paddingLeft: 28,
              borderLeft: `10px solid ${c.accent}`,
            }}
          >
            {line.length > 60 ? `${line.slice(0, 59)}…` : line}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', fontSize: 34, color: c.link }}>arcanakin.com.br</div>
    </div>,
    {
      ...SIZE,
      fonts: [{ name: 'Fraunces', data: FRAUNCES_600, weight: 600, style: 'normal' }],
      // Muda a cada partida registrada e depende do código: sem cache compartilhado.
      headers: { 'Cache-Control': 'private, max-age=300' },
    },
  );
}
