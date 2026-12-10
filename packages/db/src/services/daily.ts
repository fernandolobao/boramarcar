import {
  DEFAULT_TIME_ZONE,
  DomainError,
  addLocalDays,
  dailyItemTitle,
  dailyQuestion,
  dailyStreak,
  localDateIn,
  publicDailyQuestion,
  type LearnLocale,
} from '@boramarcar/core';
import { and, desc, eq, gte, inArray, like, ne } from 'drizzle-orm';
import type { Database } from '../client';
import { dailyAnswers, groupMembers, user } from '../schema';

/** Dias guardados para a sequência e o histórico (a sequência conta até aqui). */
const HISTORY_DAYS = 400;
/** Quantos dias o histórico mostra. */
const SHOWN_DAYS = 14;

/** O dia local de hoje no fuso da pessoa (sem fuso salvo, o padrão). */
export async function dailyToday(db: Database, userId: string, now = new Date()) {
  const [row] = await db
    .select({ timeZone: user.timeZone })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return localDateIn(now, row?.timeZone ?? DEFAULT_TIME_ZONE);
}

/** Resultado de uma resposta: certa ou não e as respostas com o porquê (na ordem exibida). */
function resultOf(day: string, locale: LearnLocale, choice: number, correct: boolean) {
  const q = dailyQuestion(day, locale);
  return { choice, correct, options: q.options };
}

/** Quem dos grupos da pessoa (e ela) participa do ranking. */
async function rankingPeople(db: Database, userId: string) {
  const mine = await db
    .select({ groupId: groupMembers.groupId })
    .from(groupMembers)
    .where(eq(groupMembers.userId, userId));
  const mates = mine.length
    ? await db
        .selectDistinct({ userId: groupMembers.userId })
        .from(groupMembers)
        .where(
          and(
            inArray(
              groupMembers.groupId,
              mine.map((g) => g.groupId),
            ),
            ne(groupMembers.userId, userId),
          ),
        )
    : [];
  return [userId, ...mates.map((m) => m.userId)];
}

/**
 * O desafio do dia de quem está vendo: a pergunta (sem as respostas certas, até responder), a
 * resposta de hoje, a sequência, o histórico recente e o ranking do mês entre as pessoas dos
 * grupos dela (acertos no mês; zera todo mês).
 */
export async function getDailyView(
  db: Database,
  input: { userId: string; locale: LearnLocale; now?: Date },
) {
  const today = await dailyToday(db, input.userId, input.now);
  const since = addLocalDays(today, -HISTORY_DAYS);
  const mine = await db
    .select({
      day: dailyAnswers.day,
      itemId: dailyAnswers.itemId,
      choice: dailyAnswers.choice,
      correct: dailyAnswers.correct,
    })
    .from(dailyAnswers)
    .where(and(eq(dailyAnswers.userId, input.userId), gte(dailyAnswers.day, since)))
    .orderBy(desc(dailyAnswers.day));
  const todays = mine.find((a) => a.day === today) ?? null;
  const month = today.slice(0, 7);
  const people = await rankingPeople(db, input.userId);
  const monthRows = await db
    .select({ userId: dailyAnswers.userId, name: user.name, correct: dailyAnswers.correct })
    .from(dailyAnswers)
    .innerJoin(user, eq(user.id, dailyAnswers.userId))
    .where(and(inArray(dailyAnswers.userId, people), like(dailyAnswers.day, `${month}-%`)));
  const board = new Map<
    string,
    { userId: string; name: string; correct: number; answered: number }
  >();
  for (const r of monthRows) {
    const row = board.get(r.userId) ?? { userId: r.userId, name: r.name, correct: 0, answered: 0 };
    row.answered++;
    if (r.correct) row.correct++;
    board.set(r.userId, row);
  }
  const ranking = [...board.values()].sort(
    (a, b) => b.correct - a.correct || a.answered - b.answered || a.name.localeCompare(b.name),
  );
  const question = dailyQuestion(today, input.locale);
  return {
    day: today,
    question: publicDailyQuestion(question),
    answer: todays ? resultOf(today, input.locale, todays.choice, todays.correct) : null,
    streak: dailyStreak(
      mine.map((a) => a.day),
      today,
    ),
    month,
    ranking,
    history: mine
      .filter((a) => a.day !== today)
      .slice(0, SHOWN_DAYS)
      .map((a) => ({
        day: a.day,
        title: dailyItemTitle(a.itemId, input.locale),
        correct: a.correct,
      })),
  };
}

/**
 * Responde o desafio de hoje. Vale a primeira resposta do dia: responder de novo devolve a que
 * ficou salva (o resultado não muda).
 */
export async function answerDaily(
  db: Database,
  input: { userId: string; locale: LearnLocale; choice: number; now?: Date },
) {
  const today = await dailyToday(db, input.userId, input.now);
  const question = dailyQuestion(today, input.locale);
  if (
    !Number.isInteger(input.choice) ||
    input.choice < 0 ||
    input.choice >= question.options.length
  )
    throw new DomainError('invalid_input', 'Resposta inválida');
  await db
    .insert(dailyAnswers)
    .values({
      userId: input.userId,
      day: today,
      itemId: question.itemId,
      choice: input.choice,
      correct: question.options[input.choice]!.correct,
    })
    .onConflictDoNothing();
  const [saved] = await db
    .select({ choice: dailyAnswers.choice, correct: dailyAnswers.correct })
    .from(dailyAnswers)
    .where(and(eq(dailyAnswers.userId, input.userId), eq(dailyAnswers.day, today)));
  return resultOf(today, input.locale, saved!.choice, saved!.correct);
}
