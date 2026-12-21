import { z } from 'zod';
import { sql } from '@/lib/db';
import { body, HttpError, json, route } from '@/lib/http';
import { requireWorker } from '@/lib/worker';
import { logActivity } from '@/lib/archs';

const schema = z.object({
  status: z.enum(['done', 'failed']),
  error: z.string().max(4000).optional(),
  result: z
    .object({
      test_score: z.number().finite().optional(),
      text: z.string().max(20000).optional(),
      media_key: z.string().max(300).optional(),
      verified: z.boolean().optional(),
      reason: z.string().max(1000).optional(),
    })
    .passthrough()
    .default({}),
});

export const POST = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const w = await requireWorker(req);
  const { id } = await ctx.params;
  const input = await body(req, schema);
  const [job] = await sql`select * from jobs where id = ${id} and worker_id = ${w.id} and status = 'running'`;
  if (!job) throw new HttpError(409, 'Trabalho não está rodando neste worker');

  await sql`
    update jobs set status = ${input.status}, finished_at = now(), progress = ${input.status === 'done' ? 1 : job.progress},
                    result = ${sql.json(input.result as never)}, error = ${input.error ?? null}
    where id = ${id}`;
  if (input.status !== 'done') return json({ ok: true });
  const r = input.result;

  if (job.kind === 'verify') {
    const p = job.params as { checkpoint_id: string; session_id: string };
    const ok = r.verified === true;
    const [ck] = await sql`
      update checkpoints set status = ${ok ? 'verified' : 'rejected'}, reject_reason = ${ok ? null : r.reason ?? 'prova de treino falhou'},
                             test_score = ${r.test_score ?? null}
      where id = ${p.checkpoint_id} returning arch_id, user_id`;
    await sql`update local_sessions set status = ${ok ? 'closed' : 'rejected'} where id = ${p.session_id}`;
    if (ok && ck) {
      await updateBest(ck.arch_id, ck.user_id, job.dataset_slug, r.test_score);
      await logActivity(ck.user_id, 'trained', ck.arch_id, { score: r.test_score ?? null, local: true });
    } else if (ck) {
      await sql`insert into audit_log (actor_id, action, target, data) values (${ck.user_id}, 'local_checkpoint_rejected', ${p.checkpoint_id}, ${sql.json({ reason: r.reason ?? '' })})`;
    }
  }
  return json({ ok: true });
});

// O placar só compara resultados no dataset de referência: treinar num dataset fácil não sobe posição.
async function updateBest(archId: string, userId: string, dataset: string, score?: number) {
  if (score === undefined) return;
  const [bench] = await sql`select 1 from datasets where slug = ${dataset} and benchmark`;
  if (!bench) return;
  const [a] = await sql<{ best_score: number | null }[]>`select best_score from architectures where id = ${archId}`;
  if (a.best_score === null || score < a.best_score) {
    await sql`update architectures set best_score = ${score} where id = ${archId}`;
    await sql`update users set reputation = reputation + 5 where id = ${userId}`;
  }
}
