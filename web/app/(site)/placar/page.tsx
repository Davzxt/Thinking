import { local, T } from '@/lib/lingua';
import Link from 'next/link';
import type { Metadata } from 'next';
import { leaderboard, fmtScore, activeChallenges } from '@/lib/queries';
import { formatParams, MODALITIES, MODALITY_LABEL, MODALITY_METRIC, type Modality } from '@/lib/arch';

export const generateMetadata = () => ({ title: T('Placar') });
export const dynamic = 'force-dynamic';

export default async function Placar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const modality = (MODALITIES.includes(m as Modality) ? m : 'text') as Modality;
  const [rows, challenges] = await Promise.all([leaderboard(modality, 100), activeChallenges()]);
  return (
    <div className="wrap stack" style={{ '--gap': '28px', paddingBottom: 72 } as React.CSSProperties}>
      <div className="stack" style={{ '--gap': '12px', paddingTop: 24 } as React.CSSProperties}>
        <h1 className="display h2">Placar</h1>
        <p className="lead" style={{ maxWidth: 760 }}>
          Todo modelo é avaliado pelos servidores da Thinking no mesmo conjunto de teste, que ninguém vê. A métrica é {MODALITY_METRIC[modality]}:
          quantos bits o modelo precisa, em média, para prever cada unidade. Menor é melhor. Empates vão para o modelo menor.
        </p>
      </div>
      <nav className="tabs" aria-label="Modalidade">
        {MODALITIES.map((x) => (
          <Link key={x} className="tab" href={`/placar?m=${x}`} aria-current={x === modality ? 'page' : undefined}>{MODALITY_LABEL[x]}</Link>
        ))}
      </nav>
      <div className="table-box">
        <table className="table">
          <thead>
            <tr><th>#</th><th>Arquitetura</th><th>Autor</th><th className="num">Parâmetros</th><th className="num">Estrelas</th><th className="num">{MODALITY_METRIC[modality]}</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="muted">Ainda não há resultados nesta modalidade. O primeiro treino concluído aparece aqui.</td></tr>}
            {rows.map((a, i) => (
              <tr key={a.id}>
                <td className="mono">{i + 1}</td>
                <td><Link href={`/m/${a.slug}`}><strong>{a.name}</strong></Link></td>
                <td><Link href={`/u/${a.owner_handle}`} className="muted">@{a.owner_handle}</Link></td>
                <td className="num">{formatParams(Number(a.params))}</td>
                <td className="num">{a.stars_count}</td>
                <td className="num"><strong>{fmtScore(a.best_score)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {challenges.length > 0 && (
        <section className="stack">
          <h2 className="display h3">Desafios abertos</h2>
          <div className="grid">
            {challenges.map((c) => (
              <div key={c.id} className="card-soft stack" style={{ '--gap': '10px' } as React.CSSProperties}>
                <span className="eyebrow">Até {new Date(c.ends_at).toLocaleDateString(local())} · {c.prize}</span>
                <strong style={{ fontFamily: 'var(--f-display)', fontSize: 24, fontWeight: 400 }}>{c.title}</strong>
                <span className="muted">{c.description}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
