import { local } from '@/lib/lingua';
import { sql } from './db';
import { ARCH_SELECT, type ArchRow } from './archs';

export async function leaderboard(modality = 'text', limit = 20) {
  return sql<ArchRow[]>`
    ${ARCH_SELECT}
    where a.visibility = 'public' and a.best_score is not null and a.modality = ${modality}
    order by a.best_score asc, a.params asc limit ${limit}`;
}

export async function platformStats() {
  const [s] = await sql<{ archs: number; users: number; trainings: number; datasets: number }[]>`
    select (select count(*)::int from architectures where visibility = 'public') as archs,
           (select count(*)::int from users) as users,
           (select count(*)::int from jobs where kind = 'verify' and status = 'done') as trainings,
           (select count(*)::int from datasets where status = 'approved') as datasets`;
  return s;
}

export async function activeChallenges() {
  return sql<{ id: string; slug: string; title: string; description: string; modality: string; dataset_slug: string; max_params: number; prize: string; ends_at: Date }[]>`
    select id, slug, title, description, modality, dataset_slug, max_params, prize, ends_at
    from challenges where now() between starts_at and ends_at order by ends_at`;
}

export async function feed(userId: string | null, limit = 30) {
  return sql<{ id: number; kind: string; data: Record<string, unknown>; created_at: Date; handle: string; name: string; avatar_url: string | null; arch_slug: string | null; arch_name: string | null }[]>`
    select ac.id, ac.kind, ac.data, ac.created_at, u.handle, u.name, u.avatar_url, a.slug as arch_slug, a.name as arch_name
    from activity ac join users u on u.id = ac.actor_id left join architectures a on a.id = ac.arch_id
    where (a.id is null or a.visibility = 'public' or a.owner_id = ${userId})
      ${userId ? sql`and (ac.actor_id = ${userId} or ac.actor_id in (select followee_id from follows where follower_id = ${userId}) or a.visibility = 'public')` : sql``}
    order by ac.created_at desc limit ${limit}`;
}

export function timeAgo(d: Date | string) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  if (s < 30 * 86400) return `há ${Math.floor(s / 86400)} d`;
  return new Date(d).toLocaleDateString(local());
}

export function fmtScore(n: number | null | undefined) {
  return n === null || n === undefined ? '—' : n.toFixed(3).replace('.', ',');
}
