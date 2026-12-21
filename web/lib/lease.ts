import { sql } from './db';
import { estimate, type ArchConfig } from './arch';
import { signTicket } from './tickets';
import { debitQuota, shardKey, shardOrder } from './local';
import { LEASE_SECONDS } from './quota';
import { datasetPath, shardFile, trainShardName } from './worker';

export const SHARDS_PER_LEASE = 2;
// Teto de velocidade: nenhuma GPU de consumidor passa disso (bf16 denso). Treino mais rápido = trapaça.
const MAX_CONSUMER_FLOPS = 250e12;

export function maxStepsPerLease(config: ArchConfig, batch: number) {
  const flopsPerStep = estimate(config).flopsPerToken * batch * config.context;
  return Math.ceil(((LEASE_SECONDS + 60) * MAX_CONSUMER_FLOPS) / flopsPerStep);
}

type Session = { id: string; user_id: string; device_id: string; arch_id: string; arch_version: number; dataset_slug: string; seed: number; tokenizer: string };

export async function issueLease(s: Session, seq: number, prevLogHash: string, shardCount: number) {
  const granted = await debitQuota(s.user_id, LEASE_SECONDS);
  if (granted < 15) return { done: true as const, reason: 'Sua hora de treino de hoje acabou. Volta amanhã à meia-noite (horário de Brasília).' };
  const [lease] = await sql<{ id: string; issued_at: Date; expires_at: Date }[]>`
    insert into leases (session_id, seq, expires_at, seconds, prev_log_hash)
    values (${s.id}, ${seq}, now() + make_interval(secs => ${granted}), ${granted}, ${prevLogHash})
    returning id, issued_at, expires_at`;
  const order = shardOrder(Number(s.seed), shardCount);
  const shards = Array.from({ length: SHARDS_PER_LEASE }, (_, i) => order[(seq * SHARDS_PER_LEASE + i) % shardCount]);
  const ticket = signTicket({
    v: 1,
    sid: s.id,
    lid: lease.id,
    seq,
    uid: s.user_id,
    dev: s.device_id,
    arch: `${s.arch_id}@${s.arch_version}`,
    iat: Math.floor(lease.issued_at.getTime() / 1000),
    exp: Math.floor(lease.expires_at.getTime() / 1000),
    prev: prevLogHash,
    shards,
  });
  const path = datasetPath(s.dataset_slug, s.tokenizer);
  const files = await Promise.all(shards.map(async (i) => ({ index: i, ...(await shardFile(path, trainShardName(i), i, granted + 120)) })));
  return { done: false as const, ticket, seq, seconds: granted, expires_at: lease.expires_at, server_time: lease.issued_at, shards: files };
}
