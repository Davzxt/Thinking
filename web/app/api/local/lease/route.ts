import { z } from 'zod';
import { sql } from '@/lib/db';
import { HttpError, json, route } from '@/lib/http';
import { requireDevice, verifyChain, type LogEntry } from '@/lib/local';
import { issueLease, maxStepsPerLease } from '@/lib/lease';

const entry = z.object({
  step: z.number().int().min(0),
  loss: z.number().finite(),
  weights: z.string().regex(/^[0-9a-f]{64}$/),
  batch: z.string().regex(/^[0-9a-f]{64}$/),
  prev: z.string().regex(/^[0-9a-f]{64}$/),
});

// Renovação a cada 5 minutos. Sem renovação, o app pausa.
export const POST = route(async (req: Request) => {
  const raw = await req.text();
  const device = await requireDevice(req, raw);
  const input = z.object({ session_id: z.string().uuid(), seq: z.number().int().min(1), log: z.array(entry).max(2000) }).parse(JSON.parse(raw || '{}'));

  const [s] = await sql`
    select s.*, v.config from local_sessions s
    join architecture_versions v on v.arch_id = s.arch_id and v.version = s.arch_version
    where s.id = ${input.session_id} and s.device_id = ${device.id}`;
  if (!s || s.status !== 'active') throw new HttpError(409, 'Sessão encerrada. Comece outra.');

  const [last] = await sql<{ seq: number; expires_at: Date; prev_log_hash: string; log: LogEntry[] }[]>`
    select seq, expires_at, prev_log_hash, log from leases where session_id = ${s.id} order by seq desc limit 1`;
  if (!last || input.seq !== last.seq + 1) throw new HttpError(409, 'Sequência de tickets inválida');
  if (last.expires_at.getTime() < Date.now() - 60_000) {
    await sql`update local_sessions set status = 'closed' where id = ${s.id}`;
    throw new HttpError(409, 'O ticket anterior expirou (o app ficou sem internet). Comece outra sessão.');
  }

  // O registro enviado agora cobre o lease anterior e precisa continuar a corrente.
  const prevLog = (await sql<{ log: LogEntry[] }[]>`select log from leases where session_id = ${s.id} and seq = ${last.seq - 1}`)[0]?.log ?? [];
  const lastStep = prevLog.length ? prevLog[prevLog.length - 1].step : -1;
  const chain = verifyChain(last.prev_log_hash, input.log, lastStep);
  if (!chain.ok) {
    await sql`update local_sessions set status = 'rejected' where id = ${s.id}`;
    throw new HttpError(422, chain.reason);
  }
  const steps = input.log.length ? chain.lastStep - lastStep : 0;
  // Folga para o registro chegar um pouco atrasado; acima disso é treino rápido demais para qualquer GPU.
  if (steps > maxStepsPerLease(s.config, s.batch) * 2) {
    await sql`update local_sessions set status = 'rejected' where id = ${s.id}`;
    throw new HttpError(422, 'Passos demais para o tempo do ticket');
  }
  await sql`update leases set log = ${sql.json(input.log as never)} where session_id = ${s.id} and seq = ${last.seq}`;

  const lease = await issueLease(
    { id: s.id, user_id: s.user_id, device_id: s.device_id, arch_id: s.arch_id, arch_version: s.arch_version, dataset_slug: s.dataset_slug, seed: Number(s.seed), tokenizer: s.config.tokenizer },
    input.seq,
    chain.hash,
    s.train_shards,
  );
  return json(lease);
});

