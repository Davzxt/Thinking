import { z } from 'zod';
import { sql } from '@/lib/db';
import { body, HttpError, json, route } from '@/lib/http';
import { requireWorker } from '@/lib/worker';

const metric = z.object({
  step: z.number().int().min(0),
  loss: z.number().finite().optional(),
  score: z.number().finite().optional(),
  lr: z.number().finite().optional(),
  tokens_per_s: z.number().finite().optional(),
});

export const POST = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const w = await requireWorker(req);
  const { id } = await ctx.params;
  const input = await body(req, z.object({ progress: z.number().min(0).max(1), metrics: z.array(metric).max(500).default([]) }));
  const [job] = await sql<{ status: string }[]>`select status from jobs where id = ${id} and worker_id = ${w.id}`;
  if (!job) throw new HttpError(404, 'Trabalho não é deste worker');
  if (job.status !== 'running') return json({ cancel: true });
  await sql`update jobs set heartbeat_at = now(), progress = ${input.progress} where id = ${id}`;
  if (input.metrics.length) {
    const rows = input.metrics.map((m) => ({ job_id: id, step: m.step, loss: m.loss ?? null, score: m.score ?? null, lr: m.lr ?? null, tokens_per_s: m.tokens_per_s ?? null }));
    await sql`insert into job_metrics ${sql(rows)} on conflict (job_id, step) do nothing`;
  }
  return json({ cancel: false });
});
