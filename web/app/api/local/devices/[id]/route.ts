import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { assertSameOrigin, json, route } from '@/lib/http';

export const DELETE = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  const u = await requireUser();
  await sql`update devices set revoked = true where id = ${(await ctx.params).id} and user_id = ${u.id}`;
  return json({ ok: true });
});
