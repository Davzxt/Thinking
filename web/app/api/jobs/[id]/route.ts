import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { assertSameOrigin, HttpError, json, route } from '@/lib/http';
import { downloadUrl } from '@/lib/storage';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (req: Request, ctx: Ctx) => {
  const u = await requireUser();
  const { id } = await ctx.params;
  const since = Number(new URL(req.url).searchParams.get('since') ?? -1);
  const [job] = await sql`
    select j.id, j.kind, j.status, j.progress, j.params, j.dataset_slug, j.result, j.error, j.created_at, j.started_at, j.finished_at,
           a.name as arch_name, a.slug as arch_slug, a.modality, w.name as worker_name,
           (select count(*)::int from jobs q where q.status = 'queued' and q.created_at < j.created_at) as queue_position
    from jobs j left join architectures a on a.id = j.arch_id left join workers w on w.id = j.worker_id
    where j.id = ${id} and j.user_id = ${u.id}`;
  if (!job) throw new HttpError(404, 'Trabalho não encontrado');
  // Conferência: a curva vem do registro que o app de treino enviou.
  const logs = job.kind === 'verify' ? ((job.params as { logs?: { step: number; loss: number }[][] }).logs ?? []).flat() : [];
  const metrics = logs.filter((e) => e.step > since).map((e) => ({ step: e.step, loss: e.loss }));
  job.params = {};
  // Imagem, áudio ou vídeo gerados: link temporário só para o dono do trabalho.
  const mediaKey = (job.result as { media_key?: string } | null)?.media_key;
  if (mediaKey && mediaKey.startsWith(`media/${job.id}.`)) (job.result as Record<string, unknown>).media_url = await downloadUrl(mediaKey, 900);
  return json({ ...job, metrics });
});

export const DELETE = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const u = await requireUser();
  const { id } = await ctx.params;
  const r = await sql`update jobs set status = 'canceled', finished_at = now() where id = ${id} and user_id = ${u.id} and status in ('queued','running') returning 1`;
  if (!r.length) throw new HttpError(409, 'Esse trabalho já terminou');
  return json({ ok: true });
});
