import { getDailyView } from '@boramarcar/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { ChallengeArea } from '@/components/challenge-board';
import { DailyQuiz } from '@/components/daily-quiz';
import { Icon } from '@/components/icons';
import { Logo } from '@/components/logo';
import { ManaText } from '@/components/mana';
import { PlayerLink } from '@/components/player-link';
import { getDb } from '@/server/db';
import { exampleCardImages } from '@/server/learn-cards';
import { pageMetadata } from '@/server/seo';
import { learnContext } from '../content';

const PATH = '/aprender/desafio-do-dia';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('daily');
  return pageMetadata({
    section: 'learn',
    path: PATH,
    title: t('title'),
    description: t('metaDescription'),
  });
}

/** Desafio do dia (17.6): a pergunta de hoje, a sequência, o ranking do mês e o histórico. */
export default async function DailyChallengePage() {
  const { user, locale, content } = await learnContext();
  if (!user) redirect(`/entrar?para=${PATH}`);
  const db = getDb();
  const view = await getDailyView(db, { userId: user.id, locale });
  const q = view.question;
  const t = await getTranslations('daily');
  const tl = await getTranslations('learn');
  const tc = await getTranslations('common');
  const format = await getFormatter();
  const images =
    q.you && q.opponent
      ? await exampleCardImages(db, [
          ...q.you.cards.map((c) => c.name),
          ...q.opponent.cards.map((c) => c.name),
        ])
      : new Map<string, string>();
  const lesson = content.lessons.find((l) => l.id === q.lesson);
  const dayLabel = (day: string) =>
    format.dateTime(new Date(`${day}T12:00:00Z`), {
      dateStyle: 'medium',
      timeZone: 'UTC',
    });

  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="mx-auto max-w-3xl space-y-8 px-4 py-10 focus:outline-none sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="rounded-lg py-1">
          <Logo title={tc('appName')} className="h-6 w-auto text-arcano dark:text-pergaminho" />
        </Link>
        <Link
          href="/aprender"
          className="inline-flex min-h-6 items-center gap-1.5 text-sm font-medium text-link underline-offset-2 hover:underline"
        >
          <Icon name="back" />
          {tc('back')}
        </Link>
      </div>

      <header className="space-y-2">
        <p className="muted text-sm">
          {t('title')} · {dayLabel(view.day)} · {t(`kind.${q.kind}`)}
        </p>
        <h1 className="page-title">{q.title}</h1>
        {q.situation && (
          <p>
            <ManaText text={q.situation} />
          </p>
        )}
        <p className="flex items-center gap-2 text-sm font-medium">
          <Icon name="streak" />
          <span>
            {t('streak', { count: view.streak })}
            <span className="muted block font-normal">{t('streakHint')}</span>
          </span>
        </p>
      </header>

      {q.you && q.opponent && (
        <section aria-labelledby="mesa" className="space-y-3">
          <h2 id="mesa" className="section-title mb-0">
            {tl('challenges.board')}
          </h2>
          <ChallengeArea
            label={tl('challenges.opponent')}
            side={q.opponent}
            images={images}
            lifeLabel={tl('challenges.life')}
            cardLinks
          />
          <ChallengeArea
            label={tl('challenges.you')}
            side={q.you}
            images={images}
            lifeLabel={tl('challenges.life')}
            cardLinks
          />
        </section>
      )}

      <DailyQuiz
        key={`${view.day}-${locale}`}
        question={q.question}
        options={q.options}
        locale={locale}
        initial={view.answer}
      />

      {lesson && (
        <p className="text-sm">
          <Link href={`/aprender/${lesson.id}`} className="text-link underline underline-offset-2">
            {t('review', { lesson: lesson.title })}
          </Link>
        </p>
      )}

      <section className="card space-y-3" aria-labelledby="daily-ranking">
        <h2 id="daily-ranking" className="section-title mb-0">
          {t('rankingTitle')}
        </h2>
        <p className="muted text-sm">{t('rankingIntro')}</p>
        {view.ranking.length === 0 ? (
          <p className="text-sm">{t('rankingEmpty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-start">
                  <th scope="col" className="py-2 pe-3 text-start font-semibold">
                    {t('position')}
                  </th>
                  <th scope="col" className="py-2 pe-3 text-start font-semibold">
                    {t('person')}
                  </th>
                  <th scope="col" className="py-2 pe-3 text-end font-semibold">
                    {t('correctCount')}
                  </th>
                  <th scope="col" className="py-2 text-end font-semibold">
                    {t('answeredCount')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {view.ranking.map((p, i) => (
                  <tr key={p.userId} className="border-b border-line last:border-0">
                    <td className="py-2 pe-3 tabular-nums">{i + 1}º</td>
                    <td className="py-2 pe-3">
                      <PlayerLink userId={p.userId} name={p.name} />
                      {p.userId === user.id && <span className="muted"> {t('you')}</span>}
                    </td>
                    <td className="py-2 pe-3 text-end tabular-nums">{p.correct}</td>
                    <td className="py-2 text-end tabular-nums">{p.answered}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card space-y-3" aria-labelledby="daily-history">
        <h2 id="daily-history" className="section-title mb-0">
          {t('historyTitle')}
        </h2>
        {view.history.length === 0 ? (
          <p className="muted text-sm">{t('historyEmpty')}</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {view.history.map((h) => (
              <li key={h.day} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <span className="muted">{dayLabel(h.day)}</span> · {h.title ?? t('historyGone')}
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-medium ${h.correct ? 'text-success' : 'text-danger'}`}
                >
                  <Icon name={h.correct ? 'ok' : 'warning'} />
                  {h.correct ? t('historyRight') : t('historyWrong')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
