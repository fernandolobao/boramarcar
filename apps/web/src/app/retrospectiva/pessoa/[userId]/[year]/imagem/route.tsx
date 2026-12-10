import { getPersonalYearRecap } from '@boramarcar/db';
import { themes } from '@boramarcar/tokens';
import { headers } from 'next/headers';
import { ImageResponse } from 'next/og';
import { getFormatter, getTranslations } from 'next-intl/server';
import { getDb } from '@/server/db';
import { canSeePersonalRecap } from '@/server/monthly-link';
import { FRAUNCES_600, SYMBOL_GOLD, WORDMARK_DARK } from '@/server/og/assets';
import { getSessionUser } from '@/server/session';

const SIZE = { width: 1080, height: 1350 } as const;
const c = themes.light;
const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

/**
 * Imagem do ano da pessoa (17.1) para compartilhar: partidas, vitórias, aproveitamento, o deck, o
 * rival e a sequência. Mesmas regras da página: o código (`?k=`) ou ser a própria pessoa.
 */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ userId: string; year: string }> },
) {
  const { userId, year } = await ctx.params;
  const key = new URL(req.url).searchParams.get('k') ?? undefined;
  const viewerId = await getSessionUser(await headers())
    .then((u) => u?.id ?? null)
    .catch(() => null);
  if (!canSeePersonalRecap({ userId, year, key, viewerId })) {
    return new Response('Não encontrado', { status: 404 });
  }
  const view = await getPersonalYearRecap(getDb(), { userId, year }).catch(() => null);
  if (!view) return new Response('Não encontrado', { status: 404 });

  const [t, format] = await Promise.all([getTranslations('personal'), getFormatter()]);
  const r = view.recap;
  const name = view.names[userId] ?? t('someone');
  const numbers = [
    { value: String(r.games), label: t('imageGames', { games: r.games }) },
    { value: String(r.wins), label: t('imageWins', { wins: r.wins }) },
    {
      value: format.number(r.winRate ?? 0, { style: 'percent', maximumFractionDigits: 0 }),
      label: t('imageRate'),
    },
  ];
  const lines = [
    r.topDeck ? t('imageDeck', { name: r.topDeck.commanders }) : null,
    r.rival ? t('imageRival', { name: view.names[r.rival.userId] ?? t('someone') }) : null,
    r.longestStreak ? t('imageStreak', { count: r.longestStreak }) : null,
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
        {t('eyebrow')}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', fontSize: 72, lineHeight: 1.05 }}>{clip(name, 22)}</div>
        <div style={{ display: 'flex', fontSize: 180, lineHeight: 1, color: c.primary }}>
          {year}
        </div>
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
            <div style={{ display: 'flex', fontSize: 96, lineHeight: 1 }}>{n.value}</div>
            <div style={{ display: 'flex', fontSize: 34, color: c.fgMuted }}>{n.label}</div>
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
            {clip(line, 60)}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', fontSize: 34, color: c.link }}>arcanakin.com.br</div>
    </div>,
    {
      ...SIZE,
      fonts: [{ name: 'Fraunces', data: FRAUNCES_600, weight: 600, style: 'normal' }],
      headers: { 'Cache-Control': 'private, max-age=300' },
    },
  );
}
