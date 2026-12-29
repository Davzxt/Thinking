import { z } from 'zod';
import { sql } from '@/lib/db';
import { prontoBanco } from '@/lib/banco-cerebros';
import { requireUser } from '@/lib/auth';
import { assertSameOrigin, body, HttpError, json, rateLimit, route } from '@/lib/http';
import { UUID, verCerebro } from '@/lib/cerebros';

type Ctx = { params: Promise<{ id: string }> };

export const POST = route(async (req: Request, ctx: Ctx) => {
  await prontoBanco();
  assertSameOrigin(req);
  const u = await requireUser();
  await rateLimit(`comment:${u.id}`, 20, 600);
  const b = await verCerebro((await ctx.params).id, u.id);
  const { texto } = await body(req, z.object({ texto: z.string().trim().min(1).max(2000) }));
  const [c] = await sql`insert into brain_comments (brain_id, author_id, body) values (${b.id}, ${u.id}, ${texto}) returning id, created_at`;
  return json({ ...c, body: texto, handle: u.handle, name: u.name, meu: true }, 201);
});

// Apaga um comentário: quem escreveu ou o dono da criação.
export const DELETE = route(async (req: Request, ctx: Ctx) => {
  await prontoBanco();
  assertSameOrigin(req);
  const u = await requireUser();
  const b = await verCerebro((await ctx.params).id, u.id);
  const c = new URL(req.url).searchParams.get('c') ?? '';
  if (!UUID.test(c)) throw new HttpError(400, 'Comentário inválido');
  const r = await sql`delete from brain_comments where id = ${c} and brain_id = ${b.id} and (author_id = ${u.id} or ${b.owner_id === u.id}) returning 1`;
  if (!r.length) throw new HttpError(404, 'Comentário não encontrado');
  return json({ ok: true });
});
