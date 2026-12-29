import { z } from 'zod';
import { sql } from '@/lib/db';
import { prontoBanco } from '@/lib/banco-cerebros';
import { getUser, requireUser } from '@/lib/auth';
import { assertSameOrigin, body, HttpError, json, rateLimit, route } from '@/lib/http';
import { brainSelect, lerCriacao, novoSlug, TIPOS, UUID, verCerebro, type BrainRow } from '@/lib/cerebros';

export const maxDuration = 30;

export const GET = route(async (req: Request) => {
  await prontoBanco();
  const p = new URL(req.url).searchParams;
  const u = await getUser();
  const de = p.get('de') ?? '';
  const q = (p.get('q') ?? '').slice(0, 80).replace(/[%_\\]/g, '\\$&');
  const tipo = p.get('tipo');
  const mundo = p.get('mundo');
  const pagina = Math.min(Math.max(Number(p.get('p')) || 0, 0), 200);
  if ((de === 'eu' || de === 'seguindo') && !u) throw new HttpError(401, 'Entre na sua conta para continuar');
  const ordem = p.get('ordem') === 'curtidas' ? sql`b.likes_count desc, b.created_at desc`
    : p.get('ordem') === 'remixes' ? sql`b.remixes_count desc, b.created_at desc`
    : p.get('ordem') === 'quentes' ? sql`(b.likes_count + 2 * b.remixes_count + 1) / power(extract(epoch from now() - b.created_at) / 3600 + 3, 1.3) desc`
    : sql`b.created_at desc`;
  const items = await sql<BrainRow[]>`${brainSelect(u?.id ?? null)}
    where ${de === 'eu' ? sql`b.owner_id = ${u!.id}` : sql`b.visibility = 'public'`}
      ${de === 'seguindo' ? sql`and b.owner_id in (select followee_id from follows where follower_id = ${u!.id})` : sql``}
      ${de.startsWith('@') ? sql`and u.handle = ${de.slice(1, 40)}` : sql``}
      ${tipo && (TIPOS as readonly string[]).includes(tipo) ? sql`and b.kind = ${tipo}` : sql``}
      ${mundo ? sql`and b.world = ${mundo.slice(0, 30)}` : sql``}
      ${q ? sql`and (b.name ilike ${'%' + q + '%'} or b.description ilike ${'%' + q + '%'} or u.handle ilike ${q + '%'})` : sql``}
    order by ${ordem} limit 25 offset ${pagina * 24}`;
  return json({ items: items.slice(0, 24), mais: items.length > 24 });
});

const novo = z.object({
  tipo: z.enum(TIPOS),
  nome: z.string().trim().min(2).max(60),
  descricao: z.string().trim().max(600).default(''),
  mundo: z.string().max(30).default(''),
  dados: z.unknown(),
  publico: z.boolean().default(false),
  remix: z.boolean().default(true),
  de: z.string().regex(UUID).nullish(),
});

export const POST = route(async (req: Request) => {
  await prontoBanco();
  assertSameOrigin(req);
  const u = await requireUser();
  await rateLimit(`brain:create:${u.id}`, 60, 3600);
  const i = await body(req, novo);
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from brains where owner_id = ${u.id}`;
  if (n >= 500) throw new HttpError(409, 'Você chegou a 500 criações. Apague alguma para publicar mais.');
  let pai: BrainRow | null = null;
  if (i.de) {
    pai = await verCerebro(i.de, u.id).catch(() => null);
    if (pai && !pai.remixable && pai.owner_id !== u.id) throw new HttpError(403, 'O autor não liberou remix desta criação');
  }
  const c = await lerCriacao(i.tipo, i.mundo, i.dados);
  const [b] = await sql<{ id: string; slug: string }[]>`
    insert into brains (slug, owner_id, kind, world, name, description, data, size, neurons, links, score, visibility, remixable, forked_from)
    values (${await novoSlug(i.nome)}, ${u.id}, ${i.tipo}, ${c.world}, ${i.nome}, ${i.descricao}, ${sql.json(c.data as never)}, ${c.size}, ${c.neurons}, ${c.links},
      ${c.score}, ${i.publico ? 'public' : 'private'}, ${i.remix}, ${pai?.id ?? null})
    returning id, slug`;
  if (pai) {
    await sql`update brains set remixes_count = remixes_count + 1 where id = ${pai.id}`;
    if (pai.owner_id !== u.id) await sql`update users set reputation = reputation + 2 where id = ${pai.owner_id}`;
  }
  return json({ ...b, nota: c.score, tamanho: c.size }, 201);
});
