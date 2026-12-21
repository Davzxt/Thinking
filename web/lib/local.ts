// Treino local: autenticação do aparelho, cota diária e tickets.
import { sql } from './db';
import { hmac, secret, sha256 } from './crypto';
import { HttpError } from './http';
import { verifyDeviceSignature } from './tickets';
import { DAILY_LOCAL_SECONDS, quotaDaySql } from './quota';

export type DeviceRow = { id: string; user_id: string; public_key: string; hardware: Record<string, unknown> };

// Cada requisição do app de treino é assinada pela chave do aparelho:
//   mensagem = MÉTODO \n CAMINHO \n X-Timestamp \n sha256(corpo)
// O timestamp só serve contra replay. Se o relógio do PC estiver errado, a requisição é RECUSADA;
// isso nunca dá mais tempo de treino, porque a cota é contada pelo relógio do servidor.
export async function requireDevice(req: Request, rawBody: string): Promise<DeviceRow> {
  const id = req.headers.get('x-device-id') ?? '';
  const ts = Number(req.headers.get('x-timestamp') ?? 0);
  const sig = req.headers.get('x-signature') ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(id) || !sig) throw new HttpError(401, 'Aparelho não autenticado');
  if (Math.abs(Date.now() / 1000 - ts) > 120) throw new HttpError(401, 'Relógio do aparelho fora do horário. Ajuste a hora automática do sistema.');
  const [d] = await sql<(DeviceRow & { banned: boolean })[]>`
    select d.id, d.user_id, d.public_key, d.hardware, u.banned
    from devices d join users u on u.id = d.user_id where d.id = ${id} and not d.revoked`;
  if (!d || d.banned) throw new HttpError(401, 'Aparelho desconhecido ou revogado');
  const path = new URL(req.url).pathname;
  const msg = `${req.method}\n${path}\n${ts}\n${sha256(rawBody)}`;
  if (!verifyDeviceSignature(d.public_key, msg, sig)) throw new HttpError(401, 'Assinatura do aparelho inválida');
  // Anti-replay: a mesma assinatura não pode ser usada duas vezes.
  const r = await sql`insert into rate_limits (key, window_start, count) values (${'sig:' + sig.slice(0, 64)}, now(), 1) on conflict do nothing returning 1`;
  if (!r.length) throw new HttpError(401, 'Requisição repetida');
  await sql`update devices set last_seen = now() where id = ${d.id}`;
  return d;
}

export async function quotaLeft(userId: string) {
  const [r] = await sql.unsafe<{ used: number }[]>(
    `select coalesce((select seconds_used from local_quota where user_id = $1 and day = ${quotaDaySql}), 0) as used`,
    [userId],
  );
  return DAILY_LOCAL_SECONDS - r.used;
}

// Desconta segundos da cota de hoje de forma atômica. Retorna quanto conseguiu descontar (0 = acabou).
export async function debitQuota(userId: string, seconds: number): Promise<number> {
  await sql.unsafe(`insert into local_quota (user_id, day, seconds_used) values ($1, ${quotaDaySql}, 0) on conflict (user_id, day) do nothing`, [userId]);
  // "for update" trava a linha: dois pedidos ao mesmo tempo nunca gastam a mesma cota.
  const rows = await sql.unsafe<{ granted: number }[]>(
    `update local_quota q set seconds_used = least(o.used + $2::int, ${DAILY_LOCAL_SECONDS})
     from (select seconds_used as used from local_quota where user_id = $1 and day = ${quotaDaySql} for update) o
     where q.user_id = $1 and q.day = ${quotaDaySql} and o.used < ${DAILY_LOCAL_SECONDS}
     returning q.seconds_used - o.used as granted`,
    [userId, seconds],
  );
  return rows[0]?.granted ?? 0;
}

export async function refundQuota(userId: string, seconds: number) {
  if (seconds <= 0) return;
  await sql.unsafe(
    `update local_quota set seconds_used = greatest(seconds_used - $2::int, 0) where user_id = $1 and day = ${quotaDaySql}`,
    [userId, Math.floor(seconds)],
  );
}

// Chave AES-256 de cada bloco do dataset. O script prepare_datasets.py usa a mesma derivação.
export function shardKey(path: string, shard: string | number) {
  return Buffer.from(hmac(secret('DATASET_KEY_SECRET'), `${path}:${shard}`), 'base64url').subarray(0, 32).toString('hex');
}

// Ordem dos blocos de uma sessão, embaralhada pela semente (determinística, para a prova de treino).
export function shardOrder(seed: number, count: number) {
  const order = Array.from({ length: count }, (_, i) => i);
  let s = seed >>> 0 || 1;
  for (let i = count - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    const j = s % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export type LogEntry = { step: number; loss: number; weights: string; batch: string; prev: string };

export function entryHash(e: LogEntry) {
  return sha256(`${e.step}|${e.loss.toFixed(6)}|${e.weights}|${e.batch}|${e.prev}`);
}

// Confere o registro encadeado: cada entrada aponta para o hash da anterior.
export function verifyChain(prevHash: string, log: LogEntry[], lastStep: number) {
  let h = prevHash;
  let step = lastStep;
  for (const e of log) {
    if (e.prev !== h) return { ok: false as const, reason: 'registro de treino quebrado (encadeamento)' };
    if (e.step <= step) return { ok: false as const, reason: 'passos fora de ordem' };
    step = e.step;
    h = entryHash(e);
  }
  return { ok: true as const, hash: h, lastStep: step };
}
