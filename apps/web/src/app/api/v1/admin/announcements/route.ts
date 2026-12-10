import {
  ANNOUNCEMENT_FORMATS,
  ANNOUNCEMENT_HTML_MAX,
  ANNOUNCEMENT_TITLE_MAX,
} from '@boramarcar/core';
import { createAnnouncement, listAnnouncements, listGroupsForBeta } from '@boramarcar/db';
import { z } from 'zod';
import { assertAdmin } from '@/server/admin';
import { authed, parseJson } from '@/server/http';
import { sanitizeRichText } from '@/server/rich-text';

const schema = z.object({
  title: z.string().max(ANNOUNCEMENT_TITLE_MAX),
  body: z.string().max(ANNOUNCEMENT_HTML_MAX),
  format: z.enum(ANNOUNCEMENT_FORMATS).default('text'),
  groupId: z.string().min(1).nullable(),
});

/** Avisos (rascunhos e publicados) e os grupos para escolher o público. */
export const GET = authed(async ({ db, user }) => {
  assertAdmin(user.email);
  const [announcements, groups] = await Promise.all([listAnnouncements(db), listGroupsForBeta(db)]);
  return { announcements, groups };
});

/** Novo aviso, como rascunho. */
export const POST = authed(
  async ({ req, db, user }) => {
    assertAdmin(user.email);
    const input = await parseJson(req, schema);
    // Texto rico: só fica o que a lista branca permite (o serviço confere o tamanho).
    const body = input.format === 'html' ? sanitizeRichText(input.body) : input.body;
    return {
      announcement: await createAnnouncement(db, { ...input, body, createdBy: user.id }),
    };
  },
  { status: 201 },
);
