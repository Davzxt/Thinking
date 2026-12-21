import { z } from 'zod';
import { sql } from '@/lib/db';
import { getUser, requireUser } from '@/lib/auth';
import { assertSameOrigin, body, json, route } from '@/lib/http';
import { getOwnArch, getVisibleArch, logActivity, parseConfig } from '@/lib/archs';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const u = await getUser();
  const a = await getVisibleArch(id, u?.id ?? null);
  const versions = await sql`select version, note, created_at from architecture_versions where arch_id = ${a.id} order by version desc limit 50`;
  const starred = u ? (await sql`select 1 from stars where user_id = ${u.id} and arch_id = ${a.id}`).length > 0 : false;
  return json({ ...a, versions, starred });
});

const patchSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().max(1000).optional(),
  visibility: z.enum(['private', 'public']).optional(),
  config: z.unknown().optional(),
  note: z.string().max(200).optional(),
});

export const PATCH = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const u = await requireUser();
  const a = await getOwnArch(id, u.id);
  const input = await body(req, patchSchema);
  let version = a.version;
  if (input.config !== undefined) {
    const { config, params } = parseConfig(input.config);
    if (JSON.stringify(config) !== JSON.stringify(a.config)) {
      version = a.version + 1;
      await sql.begin(async (tx) => {
        await tx`update architectures set config = ${sql.json(config as never)}, params = ${params}, modality = ${config.modality}, version = ${version}, updated_at = now() where id = ${a.id}`;
        await tx`insert into architecture_versions (arch_id, version, config, note) values (${a.id}, ${version}, ${sql.json(config as never)}, ${input.note ?? ''})`;
      });
    }
  }
  await sql`
    update architectures set
      name = ${input.name ?? a.name},
      description = ${input.description ?? a.description},
      visibility = ${input.visibility ?? a.visibility},
      updated_at = now()
    where id = ${a.id}`;
  if (input.visibility === 'public' && a.visibility !== 'public') await logActivity(u.id, 'published', a.id);
  return json({ ok: true, version });
});

export const DELETE = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const u = await requireUser();
  const a = await getOwnArch(id, u.id);
  await sql`delete from architectures where id = ${a.id}`;
  return json({ ok: true });
});
