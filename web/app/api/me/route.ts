import { z } from 'zod';
import { sql } from '@/lib/db';
import { destroySession, requireUser } from '@/lib/auth';
import { assertSameOrigin, audit, body, HttpError, json, route } from '@/lib/http';

// Exportar dados (LGPD)
export const GET = route(async () => {
  const u = await requireUser();
  const [archs, comments, jobs, devices, brains, brainComments, brainRecords] = await Promise.all([
    sql`select slug, name, description, config, visibility, created_at from architectures where owner_id = ${u.id}`,
    sql`select body, created_at from comments where author_id = ${u.id}`,
    sql`select kind, status, params, result, created_at from jobs where user_id = ${u.id}`,
    sql`select name, created_at, last_seen from devices where user_id = ${u.id}`,
    sql`select slug, kind, world, name, description, data, visibility, created_at from brains where owner_id = ${u.id}`,
    sql`select body, created_at from brain_comments where author_id = ${u.id}`,
    sql`select board, data, size, score, created_at from brain_records where user_id = ${u.id}`,
  ]);
  return new Response(JSON.stringify({ user: u, architectures: archs, comments, jobs, devices, brains, brainComments, brainRecords }, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="meus-dados-thinking.json"' },
  });
});

export const PATCH = route(async (req: Request) => {
  assertSameOrigin(req);
  const u = await requireUser();
  const input = await body(
    req,
    z.object({
      name: z.string().trim().max(60).optional(),
      bio: z.string().trim().max(300).optional(),
      handle: z.string().regex(/^[a-z0-9_]{3,24}$/, 'use 3 a 24 letras minúsculas, números ou _').optional(),
    }),
  );
  if (input.handle && input.handle !== u.handle) {
    const [x] = await sql`select 1 from users where handle = ${input.handle}`;
    if (x) throw new HttpError(409, 'Esse nome de usuário já existe');
  }
  await sql`update users set name = ${input.name ?? u.name}, bio = ${input.bio ?? u.bio}, handle = ${input.handle ?? u.handle} where id = ${u.id}`;
  return json({ ok: true });
});

// Apagar a conta e todos os dados (LGPD)
export const DELETE = route(async (req: Request) => {
  assertSameOrigin(req);
  const u = await requireUser();
  await audit(u.id, 'account_deleted', u.id);
  await sql`delete from users where id = ${u.id}`;
  await destroySession();
  return json({ ok: true });
});
