import { listMembers, readyForFirstTable, requireMembership } from '@boramarcar/db';
import { authed } from '@/server/http';

export const GET = authed<{ groupId: string }>(async ({ db, user, params }) => {
  await requireMembership(db, params.groupId, user.id);
  const members = await listMembers(db, params.groupId);
  // Quem concluiu "Aprender a jogar" e ainda não jogou: "pronto para a primeira mesa" (12.5).
  const ready = await readyForFirstTable(
    db,
    members.map((m) => m.userId),
  ).catch(() => new Set<string>());
  return { members: members.map((m) => ({ ...m, readyForFirstTable: ready.has(m.userId) })) };
});
