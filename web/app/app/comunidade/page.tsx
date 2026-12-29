import { local, T } from '@/lib/lingua';
import Link from 'next/link';
import { sql } from '@/lib/db';
import { requirePageUser } from '@/lib/auth';
import { activeChallenges, feed, fmtScore, timeAgo } from '@/lib/queries';
import { formatParams } from '@/lib/arch';
import { Avatar } from '@/components/Avatar';

export const generateMetadata = () => ({ title: T('Comunidade') });

const VERB: Record<string, string> = { created: 'criou', forked: 'fez fork de', starred: 'deu estrela em', trained: 'treinou', commented: 'comentou em', published: 'publicou' };

export default async function Comunidade() {
  const user = await requirePageUser('/app/comunidade');
  const [challenges, activity, people] = await Promise.all([
    activeChallenges(),
    feed(user.id, 40),
    sql<{ handle: string; name: string; avatar_url: string | null; reputation: number }[]>`
      select handle, name, avatar_url, reputation from users where not banned and id <> ${user.id} order by reputation desc limit 8`,
  ]);
  const entries = challenges.length
    ? await sql<{ challenge_id: string; handle: string; arch_name: string; arch_slug: string; score: number; params: number }[]>`
        select distinct on (j.challenge_id, j.arch_id) j.challenge_id, u.handle, a.name as arch_name, a.slug as arch_slug, (j.result->>'test_score')::float as score, a.params
        from jobs j join architectures a on a.id = j.arch_id join users u on u.id = j.user_id
        join challenges c on c.id = j.challenge_id
        where j.challenge_id = any(${challenges.map((c) => c.id)}) and j.status = 'done' and a.params <= c.max_params and j.result ? 'test_score'
        order by j.challenge_id, j.arch_id, score asc`
    : [];
  return (
    <>
      <h1 className="page-title">Comunidade</h1>
      <div className="row" style={{ '--gap': '24px', alignItems: 'flex-start' } as React.CSSProperties}>
        <div className="stack" style={{ flex: '2 1 480px', '--gap': '24px' } as React.CSSProperties}>
          {challenges.map((c) => {
            const rank = entries.filter((e) => e.challenge_id === c.id).sort((a, b) => a.score - b.score).slice(0, 10);
            return (
              <section key={c.id} id={c.slug} className="card-cobalt stack" style={{ padding: 28, '--gap': '14px' } as React.CSSProperties}>
                <span className="eyebrow" style={{ color: 'var(--cobalt-soft)' }}>Desafio · termina {new Date(c.ends_at).toLocaleDateString(local())} · prêmio {c.prize}</span>
                <h2 className="display h3">{c.title}</h2>
                <p style={{ margin: 0, color: 'var(--cobalt-soft)' }}>{c.description} Limite: {formatParams(Number(c.max_params))} parâmetros.</p>
                {rank.length > 0 && (
                  <ol className="stack mono" style={{ margin: 0, paddingLeft: 20, '--gap': '4px' } as React.CSSProperties}>
                    {rank.map((r) => (
                      <li key={r.arch_slug}><Link href={`/m/${r.arch_slug}`} style={{ color: 'var(--ivory)' }}>{r.arch_name}</Link> · @{r.handle} · {fmtScore(r.score)}</li>
                    ))}
                  </ol>
                )}
                <Link href={`/app/treinar?desafio=${c.slug}`} className="btn btn-light" style={{ alignSelf: 'flex-start' }}>Enviar uma arquitetura</Link>
              </section>
            );
          })}
          <section className="stack" style={{ '--gap': '14px' } as React.CSSProperties}>
            <h2 className="display h3">Acontecendo agora</h2>
            {activity.length === 0 && <p className="muted">Ainda está quieto por aqui.</p>}
            {activity.map((e) => (
              <div key={e.id} className="card-line row" style={{ '--gap': '12px', flexWrap: 'nowrap', padding: 16 } as React.CSSProperties}>
                <Avatar name={e.name} handle={e.handle} url={e.avatar_url} />
                <span>
                  <Link href={`/u/${e.handle}`}><strong>@{e.handle}</strong></Link> {VERB[e.kind] ?? e.kind}{' '}
                  {e.arch_slug && <Link href={`/m/${e.arch_slug}`}>{e.arch_name}</Link>}
                  {e.kind === 'trained' && typeof e.data.score === 'number' && <> e chegou a <strong>{fmtScore(e.data.score as number)}</strong></>}
                  <span className="muted small"> · {timeAgo(e.created_at)}</span>
                </span>
              </div>
            ))}
          </section>
        </div>
        <aside className="stack" style={{ flex: '1 1 280px' }}>
          <h2 className="display h3">Quem está criando</h2>
          {people.map((p) => (
            <Link key={p.handle} href={`/u/${p.handle}`} className="row" style={{ textDecoration: 'none', color: 'inherit', '--gap': '10px' } as React.CSSProperties}>
              <Avatar name={p.name} handle={p.handle} url={p.avatar_url} />
              <span className="stack" style={{ '--gap': '0px' } as React.CSSProperties}><strong>{p.name || p.handle}</strong><span className="small muted">@{p.handle} · {p.reputation} pontos</span></span>
            </Link>
          ))}
          <img src="/art/cabeca.webp" alt="" width={600} height={400} style={{ borderRadius: 20, marginTop: 12 }} />
        </aside>
      </div>
    </>
  );
}
