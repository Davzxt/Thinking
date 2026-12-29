import { T } from '@/lib/lingua';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { sql } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { getArch } from '@/lib/archs';
import { estimate, formatParams, MODALITY_LABEL, MODALITY_METRIC, MODALITY_TOKENS, type Modality } from '@/lib/arch';
import { fmtScore, timeAgo } from '@/lib/queries';
import { ArchDiagram } from '@/components/ArchDiagram';
import { Comments, ForkButton, ReportLink, StarButton } from '@/components/social';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = await getArch((await params).slug);
  if (!a || a.visibility !== 'public') return { title: 'Arquitetura' };
  return { title: `${a.name} @${a.owner_handle}`, description: a.description || `${T(MODALITY_LABEL[a.modality as Modality])} · Thinking` };
}

export default async function ModelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getUser();
  const a = await getArch(slug);
  if (!a || (a.visibility !== 'public' && a.owner_id !== user?.id)) notFound();
  const m = a.modality as Modality;
  const est = estimate(a.config);
  const [comments, results, forks, starredRow] = await Promise.all([
    sql`select c.id, c.body, c.created_at, u.handle, u.name from comments c join users u on u.id = c.author_id where c.arch_id = ${a.id} and not c.hidden order by c.created_at limit 200`,
    sql<{ source: string; test_score: number | null; step: number; created_at: Date }[]>`
      select source, test_score, step, created_at from checkpoints where arch_id = ${a.id} and status = 'verified' order by created_at desc limit 10`,
    sql<{ slug: string; name: string; handle: string; best_score: number | null }[]>`
      select a.slug, a.name, u.handle, a.best_score from architectures a join users u on u.id = a.owner_id where a.forked_from = ${a.id} and a.visibility = 'public' order by a.best_score asc nulls last limit 8`,
    user ? sql`select 1 from stars where user_id = ${user.id} and arch_id = ${a.id}` : Promise.resolve([]),
  ]);
  const mine = user?.id === a.owner_id;

  return (
    <div className="wrap stack" style={{ '--gap': '32px', paddingBottom: 72, paddingTop: 16 } as React.CSSProperties}>
      <header className="stack" style={{ '--gap': '14px' } as React.CSSProperties}>
        <div className="row">
          <span className="pill">{MODALITY_LABEL[m]}</span>
          {a.visibility === 'private' && <span className="pill pill-line">Privada</span>}
          {a.forked_from_slug && <span className="small muted">fork de <Link href={`/m/${a.forked_from_slug}`}>{a.forked_from_slug}</Link></span>}
        </div>
        <h1 className="display h2">{a.name}</h1>
        <div className="row small muted">
          <Link href={`/u/${a.owner_handle}`}>@{a.owner_handle}</Link>
          <span>· versão {a.version} · atualizada {timeAgo(a.updated_at)}</span>
          {!mine && <ReportLink type="architecture" id={a.id} loggedIn={!!user} />}
        </div>
        {a.description && <p className="lead" style={{ maxWidth: 760 }}>{a.description}</p>}
        <div className="row">
          {mine ? (
            <>
              <Link href={`/app/lab/${a.id}`} className="btn btn-primary btn-sm">Abrir no laboratório</Link>
              <Link href={`/app/treinar?arch=${a.id}`} className="btn btn-sm">Treinar</Link>
            </>
          ) : (
            <ForkButton archId={a.id} loggedIn={!!user} />
          )}
          <StarButton archId={a.id} starred={starredRow.length > 0} count={a.stars_count} loggedIn={!!user} />
          {results.length > 0 && <Link href={`/app/playground?arch=${a.id}`} className="btn btn-sm">Testar no playground</Link>}
        </div>
      </header>

      <div className="grid" style={{ '--min': '160px' } as React.CSSProperties}>
        <div className="card-soft stat"><span className="v">{fmtScore(a.best_score)}</span><span className="k">{MODALITY_METRIC[m]} no teste</span></div>
        <div className="card-soft stat"><span className="v">{formatParams(est.params)}</span><span className="k">parâmetros</span></div>
        <div className="card-soft stat"><span className="v">{est.inferMemMB} MB</span><span className="k">memória para rodar</span></div>
        <div className="card-soft stat"><span className="v">{a.forks_count}</span><span className="k">forks</span></div>
      </div>

      <div className="row" style={{ '--gap': '32px', alignItems: 'flex-start' } as React.CSSProperties}>
        <section className="stack" style={{ flex: '1 1 420px' }}>
          <h2 className="display h3">Como ela é por dentro</h2>
          <ArchDiagram config={a.config} />
          <p className="small muted">Entrada: {MODALITY_TOKENS[m]}. Contexto de {a.config.context} tokens, dimensão {a.config.dim}, norma {a.config.norm.toUpperCase()}.</p>
        </section>
        <section className="stack" style={{ flex: '1 1 340px' }}>
          <h2 className="display h3">Onde vão os parâmetros</h2>
          <div className="table-box">
            <table className="table">
              <tbody>
                {est.breakdown.map((b) => (
                  <tr key={b.label}><td>{b.label}</td><td className="num">{formatParams(b.params)}</td><td className="num muted">{Math.round((b.params / est.params) * 100)}%</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <h2 className="display h3" style={{ marginTop: 16 }}>Resultados</h2>
          {results.length === 0 ? (
            <p className="muted">Ainda não tem treino concluído.</p>
          ) : (
            <div className="table-box">
              <table className="table">
                <thead><tr><th>Onde</th><th className="num">Passos</th><th className="num">{MODALITY_METRIC[m]}</th><th>Quando</th></tr></thead>
                <tbody>
                  {results.map((r, i) => (
                    <tr key={i}><td>PC (conferido)</td><td className="num">{r.step}</td><td className="num">{fmtScore(r.test_score)}</td><td className="muted small">{timeAgo(r.created_at)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <details className="card-line">
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Configuração completa (JSON)</summary>
            <pre className="mono" style={{ whiteSpace: 'pre-wrap', margin: '12px 0 0' }}>{JSON.stringify(a.config, null, 2)}</pre>
          </details>
        </section>
      </div>

      {forks.length > 0 && (
        <section className="stack">
          <h2 className="display h3">Forks da comunidade</h2>
          <div className="row">
            {forks.map((f) => (
              <Link key={f.slug} href={`/m/${f.slug}`} className="pill pill-line" style={{ textDecoration: 'none' }}>
                {f.name} · @{f.handle} · {fmtScore(f.best_score)}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="stack" style={{ maxWidth: 760 }}>
        <h2 className="display h3">Conversa</h2>
        <Comments archId={a.id} initial={comments as never} loggedIn={!!user} />
      </section>
    </div>
  );
}
