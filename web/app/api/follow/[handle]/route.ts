import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { assertSameOrigin, HttpError, json, route } from '@/lib/http';

type Ctx = { params: Promise<{ handle: string }> };

async function target(handle: string) {
  const [t] = await sql<{ id: string }[]>`select id from users where handle = ${handle}`;
  if (!t) throw new HttpError(404, 'Pessoa não encontrada');
  return t.id;
}

export const POST = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const u = await requireUser();
  const id = await target((await ctx.params).handle);
  if (id === u.id) throw new HttpError(400, 'Você não pode seguir a si mesmo');
  await sql`insert into follows (follower_id, followee_id) values (${u.id}, ${id}) on conflict do nothing`;
  return json({ following: true });
});

export const DELETE = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const u = await requireUser();
  const id = await target((await ctx.params).handle);
  await sql`delete from follows where follower_id = ${u.id} and followee_id = ${id}`;
  return json({ following: false });
});
