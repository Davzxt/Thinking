import { local, T } from '@/lib/lingua';
import Link from 'next/link';
import { sql } from '@/lib/db';
import { requirePageUser } from '@/lib/auth';
import { ARCH_SELECT, type ArchRow } from '@/lib/archs';
import { feed, activeChallenges, timeAgo, fmtScore } from '@/lib/queries';
import { ArchCard } from '@/components/ArchCard';
import { Avatar } from '@/components/Avatar';
import { JobStatus } from '@/components/JobStatus';
import { quotaLeft } from '@/lib/local';

export const generateMetadata = () => ({ title: T('Painel') });

const VERB: Record<string, string> = { created: 'criou', forked: 'fez fork de', starred: 'deu estrela em', trained: 'treinou', commented: 'comentou em', published: 'publicou' };

export default async function Painel() {
  const user = await requirePageUser();
  const [archs, jobs, activity, challenges, left] = await Promise.all([
    sql<ArchRow[]>`${ARCH_SELECT} where a.owner_id = ${user.id} order by a.updated_at desc limit 4`,
    sql<{ id: string; kind: string; status: string; progress: number; arch_name: string | null; created_at: Date }[]>`
      select j.id, j.kind, j.status, j.progress, a.name as arch_name, j.created_at from jobs j left join architectures a on a.id = j.arch_id
      where j.user_id = ${user.id} and j.kind in ('verify','infer') order by j.created_at desc limit 5`,
    feed(user.id, 12),
    activeChallenges(),
    quotaLeft(user.id),
  ]);
  const first = archs.length === 0;
  return (
    <>
      <div className="stack" style={{ '--gap': '6px' } as React.CSSProperties}>
        <h1 className="page-title">Olá{user.name ? `, ${user.name.split(' ')[0]}` : ''}.</h1>
        <p className="muted" style={{ margin: 0 }}>Você tem {Math.floor(left / 60)} minutos de treino no PC hoje.</p>
      </div>

      {first && (
        <section className="card-cobalt row" style={{ '--gap': '32px', padding: 32 } as React.CSSProperties}>
          <div className="stack" style={{ flex: '1 1 360px', '--gap': '14px' } as React.CSSProperties}>
            <span className="eyebrow" style={{ color: 'var(--cobalt-soft)' }}>Primeiro passo</span>
            <h2 className="display h3">Comece pelo modelo do David e mude uma peça.</h2>
            <p style={{ margin: 0, color: 'var(--cobalt-soft)' }}>O Thinking-Lite tem 8,7 M de parâmetros e 1,576 BPC. Faça um fork, troque um bloco e veja se você chega mais longe.</p>
            <div className="row">
              <Link href="/app/lab/novo?modelo=thinking-lite" className="btn btn-light">Usar o Thinking-Lite</Link>
              <Link href="/app/lab/novo" className="btn" style={{ borderColor: 'var(--ivory)', color: 'var(--ivory)' }}>Começar do zero</Link>
            </div>
          </div>
          <img src="/art/troca.webp" alt="" width={360} height={240} style={{ flex: '0 1 320px', borderRadius: 20, background: 'var(--ivory)' }} />
        </section>
      )}

      <div className="row" style={{ '--gap': '24px', alignItems: 'flex-start' } as React.CSSProperties}>
        <div className="stack" style={{ flex: '2 1 480px', '--gap': '24px' } as React.CSSProperties}>
          {!first && (
            <section className="stack">
              <div className="row between"><h2 className="display h3">Suas arquiteturas</h2><Link href="/app/lab">Ver todas</Link></div>
              <div className="grid" style={{ '--min': '260px' } as React.CSSProperties}>{archs.map((a) => <ArchCard key={a.id} a={a} href={`/app/lab/${a.id}`} />)}</div>
            </section>
          )}
          <section className="stack">
            <div className="row between"><h2 className="display h3">Treinos recentes</h2><Link href="/app/treinos">Ver todos</Link></div>
            {jobs.length === 0 ? (
              <div className="empty">Nenhum treino ainda.<Link href="/app/treinar" className="btn btn-primary btn-sm">Treinar agora</Link></div>
            ) : (
              <div className="table-box">
                <table className="table">
                  <tbody>
                    {jobs.map((j) => (
                      <tr key={j.id}>
                        <td><Link href={`/app/treinos/${j.id}`}>{j.arch_name ?? 'Trabalho'}</Link><div className="small muted">{j.kind === 'verify' ? 'Conferência do treino no PC' : 'Geração'} · {timeAgo(j.created_at)}</div></td>
                        <td style={{ width: 160 }}><JobStatus status={j.status} progress={j.progress} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
        <aside className="stack" style={{ flex: '1 1 300px', '--gap': '24px' } as React.CSSProperties}>
          {challenges.map((c) => (
            <div key={c.id} className="card-soft stack" style={{ '--gap': '10px' } as React.CSSProperties}>
              <span className="eyebrow">Desafio · até {new Date(c.ends_at).toLocaleDateString(local())}</span>
              <strong style={{ fontFamily: 'var(--f-display)', fontWeight: 400, fontSize: 22 }}>{c.title}</strong>
              <span className="small muted">{c.prize}</span>
              <Link href={`/app/comunidade#${c.slug}`} className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>Participar</Link>
            </div>
          ))}
          <section className="stack" style={{ '--gap': '12px' } as React.CSSProperties}>
            <h2 className="display h3">Na comunidade</h2>
            {activity.length === 0 && <p className="muted">Siga pessoas para ver o que elas estão criando.</p>}
            {activity.map((e) => (
              <div key={e.id} className="row small" style={{ '--gap': '10px', flexWrap: 'nowrap', alignItems: 'flex-start' } as React.CSSProperties}>
                <Avatar name={e.name} handle={e.handle} url={e.avatar_url} />
                <span>
                  <Link href={`/u/${e.handle}`}><strong>@{e.handle}</strong></Link> {VERB[e.kind] ?? e.kind}{' '}
                  {e.arch_slug && <Link href={`/m/${e.arch_slug}`}>{e.arch_name}</Link>}
                  {e.kind === 'trained' && typeof e.data.score === 'number' && <> · {fmtScore(e.data.score as number)}</>}
                  <span className="muted"> · {timeAgo(e.created_at)}</span>
                </span>
              </div>
            ))}
          </section>
        </aside>
      </div>
    </>
  );
}
