import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { sql } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { ARCH_SELECT, type ArchRow } from '@/lib/archs';
import { ArchCard } from '@/components/ArchCard';
import { Avatar } from '@/components/Avatar';
import { FollowButton, ReportLink } from '@/components/social';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  return { title: `@${(await params).handle}` };
}

export default async function Profile({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const me = await getUser();
  const [u] = await sql<{ id: string; handle: string; name: string; bio: string; avatar_url: string | null; reputation: number; created_at: Date }[]>`
    select id, handle, name, bio, avatar_url, reputation, created_at from users where handle = ${handle} and not banned`;
  if (!u) notFound();
  const [archs, [counts], following] = await Promise.all([
    sql<ArchRow[]>`${ARCH_SELECT} where a.owner_id = ${u.id} and (a.visibility = 'public' or a.owner_id = ${me?.id ?? null}) order by a.best_score asc nulls last, a.updated_at desc`,
    sql<{ followers: number; following: number }[]>`
      select (select count(*)::int from follows where followee_id = ${u.id}) as followers, (select count(*)::int from follows where follower_id = ${u.id}) as following`,
    me ? sql`select 1 from follows where follower_id = ${me.id} and followee_id = ${u.id}` : Promise.resolve([]),
  ]);
  return (
    <div className="wrap stack" style={{ '--gap': '32px', paddingBottom: 72, paddingTop: 16 } as React.CSSProperties}>
      <header className="row" style={{ '--gap': '20px' } as React.CSSProperties}>
        <Avatar name={u.name} handle={u.handle} url={u.avatar_url} size="lg" />
        <div className="stack" style={{ '--gap': '6px', flex: 1 } as React.CSSProperties}>
          <h1 className="display h3">{u.name || u.handle}</h1>
          <span className="muted">@{u.handle} · {u.reputation} de reputação · {counts.followers} seguidores · segue {counts.following}</span>
          {u.bio && <p style={{ margin: 0 }}>{u.bio}</p>}
        </div>
        {me?.id !== u.id && <FollowButton handle={u.handle} following={following.length > 0} loggedIn={!!me} />}
        {me && me.id !== u.id && <ReportLink type="user" id={u.id} loggedIn />}
      </header>
      <section className="stack">
        <h2 className="display h3">Arquiteturas</h2>
        {archs.length === 0 ? <p className="muted">Nenhuma arquitetura pública ainda.</p> : (
          <div className="grid" style={{ '--min': '300px' } as React.CSSProperties}>{archs.map((a) => <ArchCard key={a.id} a={a} />)}</div>
        )}
      </section>
    </div>
  );
}
