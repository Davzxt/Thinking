import { z } from 'zod';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { assertSameOrigin, body, HttpError, json, rateLimit, route } from '@/lib/http';
import { getVisibleArch } from '@/lib/archs';
import { PLAN_PRIORITY } from '@/lib/jobs';

export const GET = route(async () => {
  const u = await requireUser();
  const items = await sql`
    select j.id, j.kind, j.status, j.progress, j.dataset_slug, j.created_at, j.started_at, j.finished_at, j.result, j.error,
           a.name as arch_name, a.slug as arch_slug, w.name as worker_name
    from jobs j left join architectures a on a.id = j.arch_id left join workers w on w.id = j.worker_id
    where j.user_id = ${u.id} order by j.created_at desc limit 50`;
  return json({ items });
});

const inferSchema = z.object({
  kind: z.literal('infer'),
  arch_id: z.string().uuid(),
  prompt: z.string().max(2000).default(''),
  max_tokens: z.number().int().min(1).max(2000).default(300),
  temperature: z.number().min(0).max(2).default(0.8),
  top_p: z.number().min(0.05).max(1).default(0.9),
});

// O treino acontece só no PC de cada pessoa; aqui a fila só recebe pedidos de geração.
export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const u = await requireUser();
  await rateLimit(`job:${u.id}`, 30, 3600);
  const input = await body(req, inferSchema);

  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from jobs where user_id = ${u.id} and kind = 'infer' and status in ('queued','running')`;
  if (n >= 2) throw new HttpError(429, 'Espere a geração anterior terminar.');

  const a = await getVisibleArch(input.arch_id, u.id);
  const [ck] = await sql<{ id: string; arch_version: number }[]>`
    select id, arch_version from checkpoints where arch_id = ${a.id} and status = 'verified'
    order by arch_version desc, test_score asc nulls last, created_at desc limit 1`;
  if (!ck) throw new HttpError(400, 'Esse modelo ainda não tem um treino concluído');
  const [job] = await sql<{ id: string }[]>`
    insert into jobs (kind, user_id, arch_id, arch_version, params, priority)
    values ('infer', ${u.id}, ${a.id}, ${ck.arch_version},
            ${sql.json({ prompt: input.prompt, max_tokens: input.max_tokens, temperature: input.temperature, top_p: input.top_p, checkpoint_id: ck.id })},
            ${20 + (PLAN_PRIORITY[u.plan] ?? 0)})
    returning id`;
  return json(job, 201);
});
