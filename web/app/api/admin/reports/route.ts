import { z } from 'zod';
import { sql } from '@/lib/db';
import { requireModerator } from '@/lib/admin';
import { assertSameOrigin, audit, body, HttpError, json, route } from '@/lib/http';

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const u = await requireModerator();
  const { id, action } = await body(req, z.object({ id: z.string().uuid(), action: z.enum(['hide', 'ban', 'dismiss']) }));
  const [r] = await sql<{ target_type: string; target_id: string }[]>`select target_type, target_id from reports where id = ${id} and status = 'open'`;
  if (!r) throw new HttpError(404, 'Denúncia não encontrada');
  if (action === 'hide') {
    if (r.target_type === 'comment') await sql`update comments set hidden = true where id = ${r.target_id}`;
    else if (r.target_type === 'architecture') await sql`update architectures set visibility = 'private' where id = ${r.target_id}`;
    else if (r.target_type === 'brain') await sql`update brains set visibility = 'private' where id = ${r.target_id}`;
    else if (r.target_type === 'brain_comment') await sql`update brain_comments set hidden = true where id = ${r.target_id}`;
    else if (r.target_type === 'dataset') await sql`update datasets set status = 'rejected' where id = ${r.target_id}`;
    else throw new HttpError(400, 'Use "banir" para uma conta');
  }
  if (action === 'ban') {
    let userId = r.target_type === 'user' ? r.target_id : null;
    if (r.target_type === 'comment') userId = (await sql`select author_id from comments where id = ${r.target_id}`)[0]?.author_id;
    if (r.target_type === 'architecture') userId = (await sql`select owner_id from architectures where id = ${r.target_id}`)[0]?.owner_id;
    if (r.target_type === 'brain') userId = (await sql`select owner_id from brains where id = ${r.target_id}`)[0]?.owner_id;
    if (r.target_type === 'brain_comment') userId = (await sql`select author_id from brain_comments where id = ${r.target_id}`)[0]?.author_id;
    if (!userId) throw new HttpError(404, 'Conta não encontrada');
    await sql`update users set banned = true where id = ${userId} and role = 'user'`;
    await sql`delete from sessions where user_id = ${userId}`;
    await sql`update devices set revoked = true where user_id = ${userId}`;
  }
  await sql`update reports set status = ${action === 'dismiss' ? 'dismissed' : 'actioned'} where id = ${id}`;
  await audit(u.id, 'report_' + action, id, r);
  return json({ ok: true });
});
