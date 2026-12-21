import { z } from 'zod';
import { sql } from '@/lib/db';
import { getUser, requireUser } from '@/lib/auth';
import { assertSameOrigin, body, json, rateLimit, route } from '@/lib/http';
import { getVisibleArch, logActivity } from '@/lib/archs';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, ctx: Ctx) => {
  const u = await getUser();
  const a = await getVisibleArch((await ctx.params).id, u?.id ?? null);
  const items = await sql`
    select c.id, c.body, c.created_at, u.handle, u.name, u.avatar_url
    from comments c join users u on u.id = c.author_id
    where c.arch_id = ${a.id} and not c.hidden order by c.created_at asc limit 200`;
  return json({ items });
});

export const POST = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const u = await requireUser();
  await rateLimit(`comment:${u.id}`, 20, 600);
  const a = await getVisibleArch((await ctx.params).id, u.id);
  const { text } = await body(req, z.object({ text: z.string().trim().min(1).max(4000) }));
  const [c] = await sql`insert into comments (arch_id, author_id, body) values (${a.id}, ${u.id}, ${text}) returning id, created_at`;
  await logActivity(u.id, 'commented', a.id);
  return json({ ...c, body: text, handle: u.handle, name: u.name }, 201);
});
