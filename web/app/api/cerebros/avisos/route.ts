import { sql } from '@/lib/db';
import { prontoBanco } from '@/lib/banco-cerebros';
import { requireUser } from '@/lib/auth';
import { json, route } from '@/lib/http';

// Avisos montados na hora: curtidas, comentários, remixes e seguidores dos últimos 30 dias.
export const GET = route(async () => {
  await prontoBanco();
  const u = await requireUser();
  const items = await sql`
    select * from (
      select 'curtiu' as tipo, us.handle, b.name, b.slug, l.created_at from brain_likes l join brains b on b.id = l.brain_id join users us on us.id = l.user_id where b.owner_id = ${u.id} and l.user_id <> ${u.id} and not us.banned
      union all
      select 'comentou', us.handle, b.name, b.slug, c.created_at from brain_comments c join brains b on b.id = c.brain_id join users us on us.id = c.author_id where b.owner_id = ${u.id} and c.author_id <> ${u.id} and not c.hidden and not us.banned
      union all
      select 'remixou', us.handle, r.name, r.slug, r.created_at from brains r join brains b on b.id = r.forked_from join users us on us.id = r.owner_id where b.owner_id = ${u.id} and r.owner_id <> ${u.id} and r.visibility = 'public' and not us.banned
      union all
      select 'seguiu', us.handle, '', '', f.created_at from follows f join users us on us.id = f.follower_id where f.followee_id = ${u.id} and not us.banned
    ) x where created_at > now() - interval '30 days' order by created_at desc limit 60`;
  return json({ items });
});
