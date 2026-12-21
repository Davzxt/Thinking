import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { assertSameOrigin, json, route } from '@/lib/http';
import { getVisibleArch, logActivity } from '@/lib/archs';

type Ctx = { params: Promise<{ id: string }> };

export const POST = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const u = await requireUser();
  const a = await getVisibleArch((await ctx.params).id, u.id);
  const r = await sql`insert into stars (user_id, arch_id) values (${u.id}, ${a.id}) on conflict do nothing returning 1`;
  if (r.length) {
    await sql`update architectures set stars_count = stars_count + 1 where id = ${a.id}`;
    if (a.owner_id !== u.id) {
      await sql`update users set reputation = reputation + 1 where id = ${a.owner_id}`;
      await logActivity(u.id, 'starred', a.id);
    }
  }
  return json({ starred: true });
});

export const DELETE = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const u = await requireUser();
  const a = await getVisibleArch((await ctx.params).id, u.id);
  const r = await sql`delete from stars where user_id = ${u.id} and arch_id = ${a.id} returning 1`;
  if (r.length) await sql`update architectures set stars_count = greatest(stars_count - 1, 0) where id = ${a.id}`;
  return json({ starred: false });
});
