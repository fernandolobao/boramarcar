import {
  ANNOUNCEMENT_FORMATS,
  ANNOUNCEMENT_HTML_MAX,
  ANNOUNCEMENT_TITLE_MAX,
} from '@boramarcar/core';
import { deleteAnnouncement, updateAnnouncement } from '@boramarcar/db';
import { z } from 'zod';
import { assertAdmin } from '@/server/admin';
import { authed, parseJson } from '@/server/http';
import { sanitizeRichText } from '@/server/rich-text';

const schema = z
  .object({
    title: z.string().max(ANNOUNCEMENT_TITLE_MAX).optional(),
    body: z.string().max(ANNOUNCEMENT_HTML_MAX).optional(),
    format: z.enum(ANNOUNCEMENT_FORMATS).optional(),
    groupId: z.string().min(1).nullable().optional(),
  })
  // Texto novo sempre com o formato: sem ele, um rascunho rico gravaria HTML sem limpar.
  .refine((v) => v.body === undefined || v.format !== undefined, {
    message: 'Informe o formato junto com o texto',
    path: ['format'],
  });

/** Edita um rascunho. */
export const PATCH = authed<{ announcementId: string }>(async ({ req, db, user, params }) => {
  assertAdmin(user.email);
  const input = await parseJson(req, schema);
  // Texto rico: só fica o que a lista branca permite (o serviço confere o tamanho).
  const body =
    input.body !== undefined && input.format === 'html' ? sanitizeRichText(input.body) : input.body;
  return {
    announcement: await updateAnnouncement(db, { ...input, body, id: params.announcementId }),
  };
});

/** Exclui um rascunho. */
export const DELETE = authed<{ announcementId: string }>(async ({ db, user, params }) => {
  assertAdmin(user.email);
  await deleteAnnouncement(db, { id: params.announcementId });
});
