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
  const [archs, [counts], following, brains, records] = await Promise.all([
    sql<ArchRow[]>`${ARCH_SELECT} where a.owner_id = ${u.id} and (a.visibility = 'public' or a.owner_id = ${me?.id ?? null}) order by a.best_score asc nulls last, a.updated_at desc`,
    sql<{ followers: number; following: number }[]>`
      select (select count(*)::int from follows where followee_id = ${u.id}) as followers, (select count(*)::int from follows where follower_id = ${u.id}) as following`,
    me ? sql`select 1 from follows where follower_id = ${me.id} and followee_id = ${u.id}` : Promise.resolve([]),
    sql<{ slug: string; name: string; kind: string; world: string; size: number; likes_count: number; remixes_count: number }[]>`
      select slug, name, kind, world, size, likes_count, remixes_count from brains where owner_id = ${u.id} and visibility = 'public' order by likes_count desc, created_at desc limit 24`.catch(() => []),
    sql<{ n: number; dias: number }[]>`select count(*)::int as n, count(*) filter (where board like 'dia:%')::int as dias from brain_records where user_id = ${u.id}`.catch(() => []),
  ]);
  return (
    <div className="wrap stack" style={{ '--gap': '32px', paddingBottom: 72, paddingTop: 16 } as React.CSSProperties}>
      <header className="row" style={{ '--gap': '20px' } as React.CSSProperties}>
        <Avatar name={u.name} handle={u.handle} url={u.avatar_url} size="lg" />
        <div className="stack" style={{ '--gap': '6px', flex: 1 } as React.CSSProperties}>
          <h1 className="display h3" translate="no">{u.name || u.handle}</h1>
          <span className="muted">@{u.handle} · {u.reputation} de reputação · {counts.followers} seguidores · segue {counts.following}</span>
          {u.bio && <p translate="no" style={{ margin: 0 }}>{u.bio}</p>}
        </div>
        {me?.id !== u.id && <FollowButton handle={u.handle} following={following.length > 0} loggedIn={!!me} />}
        {me && me.id !== u.id && <ReportLink type="user" id={u.id} loggedIn />}
      </header>
      <section className="stack">
        <h2 className="display h3">Cérebros e mundos</h2>
        {!!records[0]?.n && <p className="muted" style={{ margin: 0 }}>{records[0].n} {records[0].n === 1 ? 'recorde' : 'recordes'}, {records[0].dias} em desafios do dia</p>}
        {brains.length === 0 ? <p className="muted">Nenhuma criação pública ainda.</p> : (
          <div className="grid" style={{ '--min': '260px' } as React.CSSProperties}>
            {brains.map((b) => (
              <a key={b.slug} href={`/cerebros#criacao-${b.slug}`} className="card-line stack" style={{ '--gap': '6px', textDecoration: 'none', color: 'inherit' } as React.CSSProperties}>
                <strong translate="no">{b.name}</strong>
                <span className="small muted">{b.kind === 'cerebro' ? `Cérebro de tamanho ${b.size}` : b.kind === 'llm' ? 'LLM' : b.kind === 'mundo' ? 'Mundo' : 'Vida por regras'} · {b.likes_count} curtidas · {b.remixes_count} remixes</span>
              </a>
            ))}
          </div>
        )}
      </section>
      <section className="stack">
        <h2 className="display h3">Arquiteturas</h2>
        {archs.length === 0 ? <p className="muted">Nenhuma arquitetura pública ainda.</p> : (
          <div className="grid" style={{ '--min': '300px' } as React.CSSProperties}>{archs.map((a) => <ArchCard key={a.id} a={a} />)}</div>
        )}
      </section>
    </div>
  );
}
