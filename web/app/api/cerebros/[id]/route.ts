import { z } from 'zod';
import { sql } from '@/lib/db';
import { prontoBanco } from '@/lib/banco-cerebros';
import { getUser, requireUser } from '@/lib/auth';
import { assertSameOrigin, body, json, rateLimit, route } from '@/lib/http';
import { brainSelect, lerCriacao, meuCerebro, verCerebro, type BrainRow } from '@/lib/cerebros';

export const maxDuration = 30;
type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, ctx: Ctx) => {
  await prontoBanco();
  const u = await getUser();
  const b = await verCerebro((await ctx.params).id, u?.id ?? null);
  const [remixes, comentarios] = await Promise.all([
    sql<BrainRow[]>`${brainSelect(u?.id ?? null, false)} where b.forked_from = ${b.id} and b.visibility = 'public' order by b.likes_count desc, b.created_at desc limit 12`,
    sql`select c.id, c.body, c.created_at, c.author_id = ${u?.id ?? null} as meu, us.handle, us.name from brain_comments c join users us on us.id = c.author_id
      where c.brain_id = ${b.id} and not c.hidden and not us.banned order by c.created_at limit 200`,
  ]);
  const segue = u ? (await sql`select 1 from follows where follower_id = ${u.id} and followee_id = ${b.owner_id}`).length > 0 : false;
  return json({ ...b, meu: b.owner_id === u?.id, segue, remixes, comentarios });
});

const mudar = z.object({
  nome: z.string().trim().min(2).max(60).optional(),
  descricao: z.string().trim().max(600).optional(),
  publico: z.boolean().optional(),
  remix: z.boolean().optional(),
  mundo: z.string().max(30).optional(),
  dados: z.unknown().optional(),
});

export const PATCH = route(async (req: Request, ctx: Ctx) => {
  await prontoBanco();
  assertSameOrigin(req);
  const u = await requireUser();
  await rateLimit(`brain:update:${u.id}`, 200, 3600);
  const b = await meuCerebro((await ctx.params).id, u.id);
  const i = await body(req, mudar);
  const c = i.dados !== undefined ? await lerCriacao(b.kind, i.mundo ?? b.world, i.dados) : null;
  await sql`update brains set name = ${i.nome ?? b.name}, description = ${i.descricao ?? b.description}, remixable = ${i.remix ?? b.remixable},
    visibility = ${i.publico === undefined ? b.visibility : i.publico ? 'public' : 'private'}, updated_at = now()
    ${c ? sql`, data = ${sql.json(c.data as never)}, world = ${c.world}, size = ${c.size}, neurons = ${c.neurons}, links = ${c.links}, score = ${c.score}` : sql``}
    where id = ${b.id}`;
  return json({ ok: true, slug: b.slug, nota: c?.score ?? b.score });
});

export const DELETE = route(async (req: Request, ctx: Ctx) => {
  await prontoBanco();
  assertSameOrigin(req);
  const u = await requireUser();
  const b = await meuCerebro((await ctx.params).id, u.id);
  await sql`delete from brains where id = ${b.id}`;
  if (b.forked_from) await sql`update brains set remixes_count = greatest(remixes_count - 1, 0) where id = ${b.forked_from}`;
  return json({ ok: true });
});
