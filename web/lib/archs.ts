import { sql } from './db';
import { archConfigSchema, estimate, type ArchConfig } from './arch';
import { HttpError, slugify } from './http';
import { randomToken } from './crypto';

export type ArchRow = {
  id: string;
  slug: string;
  owner_id: string;
  owner_handle: string;
  owner_name: string;
  name: string;
  description: string;
  modality: string;
  config: ArchConfig;
  params: number;
  visibility: 'private' | 'public';
  forked_from: string | null;
  forked_from_slug: string | null;
  version: number;
  best_score: number | null;
  stars_count: number;
  forks_count: number;
  created_at: string;
  updated_at: string;
};

export async function uniqueArchSlug(name: string) {
  const base = slugify(name);
  const [x] = await sql`select 1 from architectures where slug = ${base}`;
  if (!x) return base;
  return `${base}-${randomToken(4).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
}

export const ARCH_SELECT = sql`
  select a.*, u.handle as owner_handle, u.name as owner_name, p.slug as forked_from_slug
  from architectures a
  join users u on u.id = a.owner_id
  left join architectures p on p.id = a.forked_from`;

export async function getArch(idOrSlug: string): Promise<ArchRow | null> {
  const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
  const [a] = isUuid
    ? await sql<ArchRow[]>`${ARCH_SELECT} where a.id = ${idOrSlug}`
    : await sql<ArchRow[]>`${ARCH_SELECT} where a.slug = ${idOrSlug}`;
  return a ?? null;
}

// Pode ver: dono, ou arquitetura pública.
export async function getVisibleArch(idOrSlug: string, userId: string | null) {
  const a = await getArch(idOrSlug);
  if (!a || (a.visibility !== 'public' && a.owner_id !== userId)) throw new HttpError(404, 'Arquitetura não encontrada');
  return a;
}

export async function getOwnArch(idOrSlug: string, userId: string) {
  const a = await getArch(idOrSlug);
  if (!a || a.owner_id !== userId) throw new HttpError(404, 'Arquitetura não encontrada');
  return a;
}

export function parseConfig(raw: unknown) {
  const config = archConfigSchema.parse(raw);
  return { config, params: estimate(config).params };
}

export async function logActivity(actorId: string, kind: string, archId: string | null, data: object = {}) {
  await sql`insert into activity (actor_id, kind, arch_id, data) values (${actorId}, ${kind}, ${archId}, ${sql.json(data as never)})`;
}
