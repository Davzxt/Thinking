import { z } from 'zod';
import { sql } from '@/lib/db';
import { HttpError, json, route } from '@/lib/http';
import { refundQuota, requireDevice, shardOrder, verifyChain, type LogEntry } from '@/lib/local';
import { maxStepsPerLease, SHARDS_PER_LEASE } from '@/lib/lease';
import { exists } from '@/lib/storage';

// Fim da sessão: o app manda o registro final e os checkpoints de cada lease.
// O servidor cria um trabalho "verify" nas VPS, que refaz passos sorteados e só então aceita o modelo.
export const POST = route(async (req: Request) => {
  const raw = await req.text();
  const device = await requireDevice(req, raw);
  const input = z
    .object({
      session_id: z.string().uuid(),
      final_log: z.array(z.object({ step: z.number().int(), loss: z.number(), weights: z.string(), batch: z.string(), prev: z.string() })).max(2000),
      segments: z.array(z.object({ seq: z.number().int().min(0), key: z.string().max(300), sha256: z.string().regex(/^[0-9a-f]{64}$/), step: z.number().int().min(0) })).min(1).max(20),
    })
    .parse(JSON.parse(raw || '{}'));

  const [s] = await sql`
    select s.*, v.config from local_sessions s
    join architecture_versions v on v.arch_id = s.arch_id and v.version = s.arch_version
    where s.id = ${input.session_id} and s.device_id = ${device.id} and s.status = 'active'`;
  if (!s) throw new HttpError(409, 'Sessão encerrada');
  const leases = await sql<{ seq: number; expires_at: Date; prev_log_hash: string; log: LogEntry[] }[]>`
    select seq, expires_at, prev_log_hash, log from leases where session_id = ${s.id} order by seq`;
  if (!leases.length) throw new HttpError(409, 'Sessão sem tickets');
  const last = leases[leases.length - 1];
  const prevLog = leases.length > 1 ? leases[leases.length - 2].log : [];
  const lastStep = prevLog.length ? prevLog[prevLog.length - 1].step : -1;
  // Só aceita o envio logo depois do último ticket: treinar "por fora" depois que o tempo acabou não passa.
  if (last.expires_at.getTime() < Date.now() - 10 * 60_000) {
    await sql`update local_sessions set status = 'closed' where id = ${s.id}`;
    throw new HttpError(409, 'O prazo para enviar este treino acabou (10 minutos depois do último ticket).');
  }
  const chain = verifyChain(last.prev_log_hash, input.final_log, lastStep);
  if (!chain.ok) throw new HttpError(422, chain.reason);
  if (input.final_log.length && chain.lastStep - lastStep > maxStepsPerLease(s.config, s.batch) * 2)
    throw new HttpError(422, 'Passos demais para o tempo do ticket');
  const seqs = input.segments.map((x) => x.seq);
  if (seqs.length !== leases.length || seqs.some((q, i) => q !== leases[i].seq))
    throw new HttpError(422, 'Envie um checkpoint para cada ticket, em ordem');
  await sql`update leases set log = ${sql.json(input.final_log as never)} where session_id = ${s.id} and seq = ${last.seq}`;

  for (const seg of input.segments) {
    if (!seg.key.startsWith(`local/${s.arch_id}/${s.id}/`)) throw new HttpError(400, 'Checkpoint de outra sessão');
    if (!(await exists(seg.key))) throw new HttpError(400, `Checkpoint ${seg.seq} não foi enviado`);
  }
  // Devolve o tempo não usado do último ticket.
  const remaining = (last.expires_at.getTime() - Date.now()) / 1000;
  if (remaining > 0) {
    await refundQuota(s.user_id, remaining);
    await sql`update leases set expires_at = now() where session_id = ${s.id} and seq = ${last.seq}`;
  }

  const final = input.segments[input.segments.length - 1];
  const [ck] = await sql<{ id: string }[]>`
    insert into checkpoints (arch_id, arch_version, user_id, source, storage_key, sha256, step, status)
    values (${s.arch_id}, ${s.arch_version}, ${s.user_id}, 'local', ${final.key}, ${final.sha256}, ${final.step}, 'pending') returning id`;
  const logs = [...leases.slice(0, -1).map((l) => l.log), input.final_log];
  const order = shardOrder(Number(s.seed), s.train_shards);
  const shards = leases.map((l) => Array.from({ length: SHARDS_PER_LEASE }, (_, i) => order[(l.seq * SHARDS_PER_LEASE + i) % s.train_shards]));
  await sql`
    insert into jobs (kind, user_id, arch_id, arch_version, dataset_slug, params, priority)
    values ('verify', ${s.user_id}, ${s.arch_id}, ${s.arch_version}, ${s.dataset_slug},
            ${sql.json({ checkpoint_id: ck.id, session_id: s.id, seed: Number(s.seed), batch: s.batch, lr: s.lr, segments: input.segments, logs, shards, init_key: s.parent_key } as never)},
            30)`;
  await sql`update local_sessions set status = 'closed' where id = ${s.id}`;
  return json({ checkpoint_id: ck.id, status: 'pending', message: 'Checkpoint recebido. A Thinking vai conferir o treino e avaliar no placar.' }, 201);
});
