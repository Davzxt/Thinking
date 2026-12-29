import { sql } from '@/lib/db';
import { prontoBanco } from '@/lib/banco-cerebros';
import { requireUser } from '@/lib/auth';
import { assertSameOrigin, json, rateLimit, route } from '@/lib/http';
import { verCerebro } from '@/lib/cerebros';

type Ctx = { params: Promise<{ id: string }> };

export const POST = route(async (req: Request, ctx: Ctx) => {
  await prontoBanco();
  assertSameOrigin(req);
  const u = await requireUser();
  await rateLimit(`brain:like:${u.id}`, 300, 3600);
  const b = await verCerebro((await ctx.params).id, u.id);
  const r = await sql`insert into brain_likes (user_id, brain_id) values (${u.id}, ${b.id}) on conflict do nothing returning 1`;
  if (r.length) {
    await sql`update brains set likes_count = likes_count + 1 where id = ${b.id}`;
    if (b.owner_id !== u.id) await sql`update users set reputation = reputation + 1 where id = ${b.owner_id}`;
  }
  return json({ curtiu: true, total: b.likes_count + r.length });
});

export const DELETE = route(async (req: Request, ctx: Ctx) => {
  await prontoBanco();
  assertSameOrigin(req);
  const u = await requireUser();
  const b = await verCerebro((await ctx.params).id, u.id);
  const r = await sql`delete from brain_likes where user_id = ${u.id} and brain_id = ${b.id} returning 1`;
  if (r.length) {
    await sql`update brains set likes_count = greatest(likes_count - 1, 0) where id = ${b.id}`;
    if (b.owner_id !== u.id) await sql`update users set reputation = greatest(reputation - 1, 0) where id = ${b.owner_id}`;
  }
  return json({ curtiu: false, total: Math.max(0, b.likes_count - r.length) });
});
