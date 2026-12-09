import { assertAdmin } from '@/server/admin';
import { authed } from '@/server/http';
import { rateLimit } from '@/server/limits';
import { fileFromRequest, saveUploadedImage } from '@/server/uploads';

/**
 * Imagem para o texto de um aviso (editor do `/admin`): multipart, campo `file` (JPEG, PNG ou WebP
 * até 4 MB). O servidor reduz para até 1200 px de largura, converte para WebP e tira os metadados.
 * Devolve o endereço para o editor inserir.
 */
export const POST = authed(
  async ({ req, db, user }) => {
    assertAdmin(user.email);
    await rateLimit(db, user.id, 'upload');
    const url = await saveUploadedImage(await fileFromRequest(req), {
      folder: 'announcements',
      ownerId: user.id,
    });
    return { url };
  },
  { status: 201 },
);
