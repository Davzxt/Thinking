import { T } from '@/lib/lingua';
import Link from 'next/link';
import { sql } from '@/lib/db';
import { requirePageUser } from '@/lib/auth';
import { timeAgo, fmtScore } from '@/lib/queries';
import { JobStatus } from '@/components/JobStatus';

export const generateMetadata = () => ({ title: T('Treinos') });

const KIND: Record<string, string> = { verify: 'Conferência do treino no PC', infer: 'Geração', eval: 'Avaliação' };

export default async function Treinos() {
  const user = await requirePageUser('/app/treinos');
  const jobs = await sql<{ id: string; kind: string; status: string; progress: number; dataset_slug: string | null; created_at: Date; result: { test_score?: number } | null; arch_name: string | null; worker_name: string | null }[]>`
    select j.id, j.kind, j.status, j.progress, j.dataset_slug, j.created_at, j.result, a.name as arch_name, w.name as worker_name
    from jobs j left join architectures a on a.id = j.arch_id left join workers w on w.id = j.worker_id
    where j.user_id = ${user.id} and j.kind <> 'infer' order by j.created_at desc limit 100`;
  return (
    <>
      <div className="row between">
        <h1 className="page-title">Treinos</h1>
        <Link href="/app/treinar" className="btn btn-primary">Novo treino</Link>
      </div>
      {jobs.length === 0 ? (
        <div className="empty">Nenhum treino ainda.</div>
      ) : (
        <div className="table-box">
          <table className="table">
            <thead><tr><th>Arquitetura</th><th>Tipo</th><th>Dataset</th><th>Situação</th><th className="num">Resultado</th><th>Quando</th></tr></thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td><Link href={`/app/treinos/${j.id}`}><strong>{j.arch_name ?? '—'}</strong></Link></td>
                  <td className="small">{KIND[j.kind] ?? j.kind}{j.worker_name ? <div className="muted">{j.worker_name}</div> : null}</td>
                  <td className="small muted">{j.dataset_slug ?? '—'}</td>
                  <td style={{ minWidth: 140 }}><JobStatus status={j.status} progress={j.progress} /></td>
                  <td className="num">{fmtScore(j.result?.test_score)}</td>
                  <td className="small muted">{timeAgo(j.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
