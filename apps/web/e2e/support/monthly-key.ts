import { createHmac } from 'node:crypto';

/** O mesmo código de `server/monthly-link.ts`, com o segredo do servidor de teste. */
export function monthlyKey(groupId: string, month: string): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error('BETTER_AUTH_SECRET ausente no E2E');
  return createHmac('sha256', secret)
    .update(`retrospectiva:${groupId}:${month}`)
    .digest('base64url')
    .slice(0, 22);
}

/** O mesmo código de `personalKey` (retrospectiva de cada pessoa, 17.1). */
export function personalKey(userId: string, year: string): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error('BETTER_AUTH_SECRET ausente no E2E');
  return createHmac('sha256', secret)
    .update(`retrospectiva-pessoa:${userId}:${year}`)
    .digest('base64url')
    .slice(0, 22);
}
