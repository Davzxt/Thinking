import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { assertSameOrigin, json, rateLimit, route } from '@/lib/http';
import { getVisibleArch, logActivity, uniqueArchSlug } from '@/lib/archs';

export const POST = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const u = await requireUser();
  await rateLimit(`arch:fork:${u.id}`, 30, 3600);
  const src = await getVisibleArch(id, u.id);
  const name = src.owner_id === u.id ? `${src.name} (cópia)` : src.name;
  const slug = await uniqueArchSlug(`${src.name}-${u.handle}`);
  const [a] = await sql<{ id: string; slug: string }[]>`
    insert into architectures (slug, owner_id, name, description, modality, config, params, visibility, forked_from)
    values (${slug}, ${u.id}, ${name.slice(0, 60)}, ${src.description}, ${src.modality}, ${sql.json(src.config as never)}, ${src.params}, 'private', ${src.id})
    returning id, slug`;
  await sql`insert into architecture_versions (arch_id, version, config, note) values (${a.id}, 1, ${sql.json(src.config as never)}, ${'Fork de ' + src.slug})`;
  await sql`update architectures set forks_count = forks_count + 1 where id = ${src.id}`;
  if (src.owner_id !== u.id) await sql`update users set reputation = reputation + 2 where id = ${src.owner_id}`;
  await logActivity(u.id, 'forked', a.id, { from: src.slug });
  return json(a, 201);
});
