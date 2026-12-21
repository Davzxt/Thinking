import { z } from 'zod';
import { sql } from '@/lib/db';
import { body, HttpError, json, route } from '@/lib/http';
import { datasetPath, readManifest, requireWorker, shardFile, trainShardName } from '@/lib/worker';
import { downloadUrl, uploadUrl } from '@/lib/storage';

// O worker pergunta "tem trabalho?". Só conexões de saída: a VPS nunca fica exposta.
export const POST = route(async (req: Request) => {
  const w = await requireWorker(req);
  const { capabilities } = await body(req, z.object({ capabilities: z.record(z.string(), z.unknown()).default({}) }));
  await sql`update workers set capabilities = ${sql.json(capabilities as never)} where id = ${w.id}`;

  // Devolve à fila trabalhos de workers que pararam de mandar sinal de vida (fallback automático).
  await sql`
    update jobs set status = case when attempts >= 3 then 'failed' else 'queued' end,
                    error = case when attempts >= 3 then 'O servidor de treino caiu 3 vezes' else error end,
                    worker_id = null
    where status = 'running' and heartbeat_at < now() - interval '3 minutes'`;

  // Limites que o próprio worker declara (ex.: notebook emprestado em modo leve).
  const limit = (name: string) => (Number.isFinite(Number(capabilities[name])) && capabilities[name] != null ? Number(capabilities[name]) : null);
  const maxParams = limit('max_params');

  const job = await sql.begin(async (tx) => {
    const [j] = await tx<{ id: string }[]>`
      select j.id from jobs j left join architectures a on a.id = j.arch_id
      where j.status = 'queued'
        ${maxParams === null ? tx`` : tx`and coalesce(a.params, 0) <= ${maxParams}`}
      order by j.priority desc, j.created_at
      for update of j skip locked limit 1`;
    if (!j) return null;
    const [full] = await tx`
      update jobs set status = 'running', worker_id = ${w.id}, claimed_at = now(), heartbeat_at = now(),
                      started_at = coalesce(started_at, now()), attempts = attempts + 1
      where id = ${j.id} returning *`;
    return full;
  });
  if (!job) return json({ job: null });

  try {
    return json({ job: await payloadFor(job) });
  } catch (e) {
    const message = e instanceof HttpError ? e.message : 'Falha ao montar o trabalho';
    console.error(e);
    await sql`update jobs set status = 'failed', error = ${message}, finished_at = now() where id = ${job.id}`;
    return json({ job: null });
  }
});

const HOURS_6 = 6 * 3600;

async function payloadFor(job: Record<string, any>) {
  const payload: Record<string, unknown> = { id: job.id, kind: job.kind, params: job.params };
  const [v] = await sql`
    select a.slug, v.config from architectures a join architecture_versions v on v.arch_id = a.id and v.version = ${job.arch_version}
    where a.id = ${job.arch_id}`;
  if (!v) throw new HttpError(404, 'Arquitetura não existe mais');
  payload.arch = { id: job.arch_id, slug: v.slug, version: job.arch_version, config: v.config };

  if (job.dataset_slug) {
    const path = datasetPath(job.dataset_slug, v.config.tokenizer);
    const m = await readManifest(path);
    const indexes = job.kind === 'verify'
      ? [...new Set((job.params.shards as number[][]).flat())]
      : Array.from({ length: Math.min(m.train_shards, 64) }, (_, i) => i);
    payload.dataset = {
      slug: job.dataset_slug,
      manifest: m,
      train: await Promise.all(indexes.map(async (i) => ({ index: i, ...(await shardFile(path, trainShardName(i), i, HOURS_6)) }))),
      val: await shardFile(path, 'val', 'val', HOURS_6),
      test: await shardFile(path, 'test', 'test', HOURS_6),
    };
  }
  if (job.kind === 'infer') {
    const [ck] = await sql`select storage_key, sha256 from checkpoints where id = ${job.params.checkpoint_id} and status = 'verified'`;
    if (!ck) throw new HttpError(404, 'Checkpoint não encontrado');
    payload.checkpoint = { url: await downloadUrl(ck.storage_key, 3600), sha256: ck.sha256 };
    const ext = ({ image: 'png', audio: 'wav', video: 'gif' } as Record<string, string>)[v.config.modality];
    if (ext) {
      const key = `media/${job.id}.${ext}`;
      payload.media_upload = { key, url: await uploadUrl(key, 'application/octet-stream', 3600) };
    }
  }
  if (job.kind === 'verify') {
    const p = job.params as { segments: { seq: number; key: string }[]; init_key: string | null };
    payload.segment_urls = await Promise.all(p.segments.map((x) => downloadUrl(x.key, HOURS_6)));
    payload.init_url = p.init_key ? await downloadUrl(p.init_key, HOURS_6) : null;
  }
  return payload;
}
