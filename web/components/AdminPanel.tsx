'use client';
import { useState } from 'react';
import { api } from '@/lib/client';

type D = { id: string; name: string; license_spdx: string; source_url: string; description: string };
type R = { id: string; target_type: string; reason: string; handle: string; context: string | null };

export function AdminPanel({ datasets: d0, reports: r0, isAdmin }: { datasets: D[]; reports: R[]; isAdmin: boolean }) {
  const [datasets, setDatasets] = useState(d0);
  const [reports, setReports] = useState(r0);
  const [msg, setMsg] = useState('');
  const [plan, setPlan] = useState({ handle: '', plan: 'pro' });
  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setMsg('');
    try { await fn(); after?.(); } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <>
      <h1 className="page-title">Moderação</h1>
      {msg && <div className="notice notice-warn">{msg}</div>}
      <section className="stack">
        <h2 className="display h3">Datasets esperando revisão ({datasets.length})</h2>
        {datasets.map((d) => (
          <div key={d.id} className="card-line stack" style={{ '--gap': '8px' } as React.CSSProperties}>
            <strong>{d.name}</strong>
            <span className="small muted">{d.description}</span>
            <span className="small">Licença declarada: <strong>{d.license_spdx}</strong> · <a href={d.source_url} target="_blank" rel="noopener noreferrer">abrir a fonte e conferir</a></span>
            <div className="row">
              {(['approved', 'private', 'rejected'] as const).map((x) => (
                <button key={x} className={x === 'rejected' ? 'btn btn-sm btn-danger' : 'btn btn-sm'} onClick={() => run(() => api('/api/admin/datasets', { method: 'POST', json: { id: d.id, decision: x } }), () => setDatasets((l) => l.filter((y) => y.id !== d.id)))}>
                  {x === 'approved' ? 'Aprovar para todos' : x === 'private' ? 'Aprovar só para o dono' : 'Recusar'}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
      <section className="stack">
        <h2 className="display h3">Denúncias abertas ({reports.length})</h2>
        {reports.length === 0 && <p className="muted">Nada pendente.</p>}
        {reports.map((r) => (
          <div key={r.id} className="card-line stack" style={{ '--gap': '8px' } as React.CSSProperties}>
            <span><span className="pill pill-line">{r.target_type}</span> <span className="small muted">por @{r.handle}</span></span>
            <span>{r.context}</span>
            <span className="small muted">Motivo: {r.reason}</span>
            <div className="row">
              {(['hide', 'ban', 'dismiss'] as const).map((a) => (
                <button key={a} className={a === 'ban' ? 'btn btn-sm btn-danger' : 'btn btn-sm'} onClick={() => run(() => api('/api/admin/reports', { method: 'POST', json: { id: r.id, action: a } }), () => setReports((l) => l.filter((y) => y.id !== r.id)))}>
                  {a === 'hide' ? 'Esconder' : a === 'ban' ? 'Banir conta' : 'Ignorar'}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
      {isAdmin && (
        <form className="card-line row" onSubmit={(e) => { e.preventDefault(); run(() => api('/api/admin/users', { method: 'POST', json: plan }), () => setMsg('Plano atualizado.')); }}>
          <div className="field"><label htmlFor="ph">Usuário</label><input id="ph" className="input" value={plan.handle} onChange={(e) => setPlan({ ...plan, handle: e.target.value })} /></div>
          <div className="field"><label htmlFor="pp">Plano</label><select id="pp" className="select" value={plan.plan} onChange={(e) => setPlan({ ...plan, plan: e.target.value })}><option value="free">Grátis</option><option value="pro">Pro</option><option value="school">Escola</option><option value="team">Equipe</option></select></div>
          <button className="btn btn-primary" style={{ alignSelf: 'flex-end' }}>Mudar plano</button>
        </form>
      )}
    </>
  );
}
