import { z } from 'zod';
import { sql } from '@/lib/db';
import { requireUser, getUser } from '@/lib/auth';
import { assertSameOrigin, body, json, rateLimit, route } from '@/lib/http';
import { ARCH_SELECT, logActivity, parseConfig, uniqueArchSlug, type ArchRow } from '@/lib/archs';
import { MODALITIES } from '@/lib/arch';

export const GET = route(async (req: Request) => {
  const url = new URL(req.url);
  const mine = url.searchParams.get('mine') === '1';
  const modality = url.searchParams.get('modality');
  const q = (url.searchParams.get('q') ?? '').slice(0, 80);
  const sort = url.searchParams.get('sort') ?? 'recent';
  const limit = Math.min(Number(url.searchParams.get('limit') ?? 30), 100);
  if (mine) {
    const u = await requireUser();
    const rows = await sql<ArchRow[]>`${ARCH_SELECT} where a.owner_id = ${u.id} order by a.updated_at desc limit ${limit}`;
    return json({ items: rows });
  }
  await getUser();
  const order =
    sort === 'score' ? sql`a.best_score asc nulls last` : sort === 'stars' ? sql`a.stars_count desc, a.created_at desc` : sql`a.created_at desc`;
  const rows = await sql<ArchRow[]>`
    ${ARCH_SELECT}
    where a.visibility = 'public'
      ${modality && (MODALITIES as readonly string[]).includes(modality) ? sql`and a.modality = ${modality}` : sql``}
      ${q ? sql`and (a.name ilike ${'%' + q + '%'} or a.description ilike ${'%' + q + '%'})` : sql``}
    order by ${order} limit ${limit}`;
  return json({ items: rows });
});

const createSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().max(1000).default(''),
  visibility: z.enum(['private', 'public']).default('private'),
  config: z.unknown(),
});

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const u = await requireUser();
  await rateLimit(`arch:create:${u.id}`, 60, 3600);
  const input = await body(req, createSchema);
  const { config, params } = parseConfig(input.config);
  const slug = await uniqueArchSlug(input.name);
  const [a] = await sql<{ id: string; slug: string }[]>`
    insert into architectures (slug, owner_id, name, description, modality, config, params, visibility)
    values (${slug}, ${u.id}, ${input.name}, ${input.description}, ${config.modality}, ${sql.json(config as never)}, ${params}, ${input.visibility})
    returning id, slug`;
  await sql`insert into architecture_versions (arch_id, version, config, note) values (${a.id}, 1, ${sql.json(config as never)}, 'Primeira versão')`;
  await logActivity(u.id, 'created', a.id);
  return json(a, 201);
});
