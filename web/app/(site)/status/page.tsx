import { T } from '@/lib/lingua';
import type { Metadata } from 'next';
import { sql } from '@/lib/db';

export const generateMetadata = () => ({ title: T('Status') });
export const dynamic = 'force-dynamic';

export default async function Status() {
  const workers = await sql<{ name: string; online: boolean }[]>`
    select name, coalesce(last_seen > now() - interval '2 minutes', false) as online from workers where enabled order by priority desc, name`;
  const [q] = await sql<{ queued: number; running: number }[]>`
    select count(*) filter (where status = 'queued')::int as queued, count(*) filter (where status = 'running')::int as running from jobs`;
  const up = workers.some((w) => w.online);
  return (
    <div className="wrap stack" style={{ '--gap': '24px', paddingBottom: 72, paddingTop: 24 } as React.CSSProperties}>
      <h1 className="display h2">Status</h1>
      <div className={up ? 'notice' : 'notice notice-warn'}>{up ? 'Tudo funcionando.' : 'Os servidores estão fora do ar. O treino no seu PC continua; conferências e gerações esperam na fila.'}</div>
      <div className="grid" style={{ '--min': '180px' } as React.CSSProperties}>
        <div className="card-soft stat"><span className="v">{q.queued}</span><span className="k">na fila</span></div>
        <div className="card-soft stat"><span className="v">{q.running}</span><span className="k">rodando agora</span></div>
      </div>
      <div className="table-box">
        <table className="table">
          <thead><tr><th>Servidor</th><th>Situação</th></tr></thead>
          <tbody>
            {workers.length === 0 && <tr><td colSpan={2} className="muted">Nenhum servidor cadastrado.</td></tr>}
            {workers.map((w) => (
              <tr key={w.name}><td>{w.name}</td>
                <td>{w.online ? <span className="pill pill-ok">No ar</span> : <span className="pill pill-bad">Fora do ar</span>}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
