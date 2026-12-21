import { sql } from './db';
import { sha256 } from './crypto';
import { HttpError } from './http';
import { downloadUrl, exists } from './storage';
import { shardKey } from './local';

export type WorkerRow = { id: string; name: string; capabilities: Record<string, unknown> };

// Workers se autenticam com "Authorization: Bearer <token>". Só o hash do token fica no banco.
export async function requireWorker(req: Request): Promise<WorkerRow> {
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (token.length < 32) throw new HttpError(401, 'Token de worker ausente');
  const [w] = await sql<WorkerRow[]>`
    update workers set last_seen = now() where token_hash = ${sha256(token)} and enabled
    returning id, name, capabilities`;
  if (!w) throw new HttpError(401, 'Worker desconhecido ou desativado');
  return w;
}

// Cada dataset é preparado uma vez por tokenizador: datasets/{slug}/{tokenizador}/...
export function datasetPath(slug: string, tokenizer: string) {
  return `${slug}/${tokenizer}`;
}

export type Manifest = { train_shards: number; shard_bytes: number; dtype: 'u8' | 'u16'; val_units: number; test_units: number };

export async function readManifest(path: string): Promise<Manifest> {
  const key = `datasets/${path}/manifest.json`;
  if (!(await exists(key))) throw new HttpError(503, 'Este dataset ainda não foi preparado para esse tipo de modelo');
  const res = await fetch(await downloadUrl(key, 300));
  if (!res.ok) throw new HttpError(503, 'Não foi possível ler o dataset no armazenamento');
  return (await res.json()) as Manifest;
}

export async function shardFile(path: string, name: string, keyId: string | number, seconds: number) {
  return { url: await downloadUrl(`datasets/${path}/${name}.bin.enc`, seconds), key: shardKey(path, keyId) };
}

export const trainShardName = (i: number) => `train-${String(i).padStart(5, '0')}`;
