import { z } from 'zod';
import { randomInt } from 'node:crypto';
import { sql } from '@/lib/db';
import { audit, clientIp, HttpError, json, route } from '@/lib/http';
import { quotaLeft, requireDevice } from '@/lib/local';
import { issueLease, maxStepsPerLease } from '@/lib/lease';
import { getOwnArch } from '@/lib/archs';
import { downloadUrl } from '@/lib/storage';
import { datasetPath, readManifest } from '@/lib/worker';
import { GENESIS } from '@/lib/genesis';

const schema = z.object({
  arch_id: z.string().uuid(),
  dataset_slug: z.string().max(80),
  batch: z.number().int().min(1).max(256).default(16),
  lr: z.number().min(1e-6).max(0.1).default(3e-3),
  trainer_version: z.string().max(40),
  trainer_hash: z.string().regex(/^[0-9a-f]{64}$/),
});

export const POST = route(async (req: Request) => {
  const raw = await req.text();
  const device = await requireDevice(req, raw);
  const input = schema.parse(JSON.parse(raw || '{}'));

  const allowed = (process.env.ALLOWED_TRAINER_HASHES ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (allowed.length && !allowed.includes(input.trainer_hash))
    throw new HttpError(426, 'Versão do app de treino não reconhecida. Baixe a versão oficial em thinking › Conta › Aparelhos.');

  if ((await quotaLeft(device.user_id)) <= 0) throw new HttpError(429, 'Sua hora de treino de hoje acabou. Volta amanhã à meia-noite (horário de Brasília).');
  const a = await getOwnArch(input.arch_id, device.user_id);
  const [ds] = await sql<{ slug: string; modality: string }[]>`select slug, modality from datasets where slug = ${input.dataset_slug} and status = 'approved'`;
  if (!ds) throw new HttpError(400, 'Dataset não disponível para treino local');
  if (ds.modality !== a.config.modality && !(ds.modality === 'text' && a.config.modality === 'code'))
    throw new HttpError(400, `Esse dataset é de ${ds.modality}, mas a arquitetura é de ${a.config.modality}`);

  // Só uma sessão ativa por conta: fecha as anteriores.
  await sql`update local_sessions set status = 'closed' where user_id = ${device.user_id} and status = 'active'`;
  const manifest = await readManifest(datasetPath(ds.slug, a.config.tokenizer));
  // Continua do último modelo conferido dessa mesma versão da arquitetura (se houver).
  const [parent] = await sql<{ storage_key: string; sha256: string }[]>`
    select storage_key, sha256 from checkpoints
    where arch_id = ${a.id} and user_id = ${device.user_id} and arch_version = ${a.version} and status = 'verified'
    order by created_at desc limit 1`;
  const seed = randomInt(1, 2 ** 31 - 1);
  const [s] = await sql<{ id: string }[]>`
    insert into local_sessions (user_id, device_id, arch_id, arch_version, dataset_slug, seed, trainer_version, batch, lr, train_shards, parent_key)
    values (${device.user_id}, ${device.id}, ${a.id}, ${a.version}, ${ds.slug}, ${seed},
            ${allowed.length ? input.trainer_version : input.trainer_version + ' (não verificado)'},
            ${input.batch}, ${input.lr}, ${manifest.train_shards}, ${parent?.storage_key ?? null})
    returning id`;
  const session = { id: s.id, user_id: device.user_id, device_id: device.id, arch_id: a.id, arch_version: a.version, dataset_slug: ds.slug, seed, tokenizer: a.config.tokenizer };
  const lease = await issueLease(session, 0, GENESIS, manifest.train_shards);
  if (lease.done) throw new HttpError(429, lease.reason);
  await audit(device.user_id, 'local_session_start', s.id, { arch: a.slug, dataset: ds.slug }, clientIp(req));
  return json(
    {
      session_id: s.id,
      seed,
      batch: input.batch,
      lr: input.lr,
      arch: { id: a.id, version: a.version, config: a.config },
      dataset: { slug: ds.slug, dtype: manifest.dtype, shard_bytes: manifest.shard_bytes, train_shards: manifest.train_shards },
      init: parent ? { url: await downloadUrl(parent.storage_key, 900), sha256: parent.sha256 } : null,
      max_steps_per_lease: maxStepsPerLease(a.config, input.batch),
      log_every: 50,
      lease,
    },
    201,
  );
});
