'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { LineChart } from './LineChart';
import { JobStatus } from './JobStatus';
import { Loader } from './Logo';

type M = { step: number; loss: number | null; score: number | null; lr: number | null; tokens_per_s: number | null };
type Job = {
  id: string; kind: string; status: string; progress: number; params: Record<string, number>; dataset_slug: string | null;
  result: { test_score?: number; steps?: number; reason?: string; verified?: boolean } | null; error: string | null;
  created_at: string; started_at: string | null; finished_at: string | null; arch_name: string | null; arch_slug: string | null;
  modality: string | null; worker_name: string | null; queue_position: number; metrics: M[];
};

export function JobLive({ id }: { id: string }) {
  const [job, setJob] = useState<Job | null>(null);
  const [metrics, setMetrics] = useState<M[]>([]);
  const [err, setErr] = useState('');
  const last = useRef(-1);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const j = await api<Job>(`/api/jobs/${id}?since=${last.current}`);
        if (stop) return;
        if (j.metrics.length) {
          last.current = j.metrics[j.metrics.length - 1].step;
          setMetrics((m) => [...m, ...j.metrics]);
        }
        setJob(j);
        if (j.status === 'queued' || j.status === 'running') timer = setTimeout(tick, document.hidden ? 10000 : 2000);
      } catch (e) {
        setErr((e as Error).message);
        timer = setTimeout(tick, 10000);
      }
    };
    tick();
    return () => { stop = true; clearTimeout(timer); };
  }, [id]);

  if (!job) return err ? <div className="notice notice-warn">{err}</div> : <Loader label="Carregando" />;
  const lossPts = metrics.filter((m) => m.loss != null).map((m) => [m.step, m.loss!] as [number, number]);
  const lastM = metrics[metrics.length - 1];
  const metric = job.modality === 'text' || job.modality === 'code' ? 'BPC' : 'bits/unidade';

  return (
    <>
      <div className="row between">
        <div className="stack" style={{ '--gap': '4px' } as React.CSSProperties}>
          <h1 className="page-title">{job.arch_name ?? 'Trabalho'}</h1>
          <span className="muted small">
            {job.kind === 'verify' ? 'Conferência do treino feito no PC' : 'Geração'}
            {job.dataset_slug ? ` · ${job.dataset_slug}` : ''}{job.worker_name ? ` · ${job.worker_name}` : ''}
          </span>
        </div>
        <div className="row">
          {job.arch_slug && <Link href={`/m/${job.arch_slug}`} className="btn btn-sm">Ver modelo</Link>}
          {(job.status === 'queued' || job.status === 'running') && (
            <button className="btn btn-sm btn-danger" onClick={async () => { await api(`/api/jobs/${id}`, { method: 'DELETE' }); setJob({ ...job, status: 'canceled' }); }}>Cancelar</button>
          )}
        </div>
      </div>

      <div className="grid" style={{ '--min': '170px' } as React.CSSProperties}>
        <div className="card-soft stack" style={{ '--gap': '8px' } as React.CSSProperties}><span className="small muted">Situação</span><JobStatus status={job.status} progress={job.progress} /></div>
        <div className="card-soft stat"><span className="v">{lastM?.step ?? 0}</span><span className="k">passos de treino</span></div>
        <div className="card-soft stat"><span className="v">{job.result?.test_score?.toFixed(3).replace('.', ',') ?? '—'}</span><span className="k">{metric} no teste</span></div>
      </div>

      {job.status === 'queued' && (
        <div className="notice row" style={{ '--gap': '12px' } as React.CSSProperties}>
          <Loader label={job.queue_position > 0 ? `Na fila: ${job.queue_position} na sua frente` : 'Esperando um servidor livre'} />
        </div>
      )}
      {job.status === 'done' && job.result?.test_score !== undefined && (
        <div className="notice">
          Pronto! Resultado no teste escondido: <strong>{job.result.test_score.toFixed(3).replace('.', ',')} {metric}</strong>.
          {job.kind === 'verify' && ` O treino feito no seu PC foi aceito (${job.result.reason ?? 'conferido'}).`}
        </div>
      )}
      {job.status === 'done' && job.kind === 'verify' && job.result?.verified === false && <div className="notice notice-warn">O treino não passou na conferência: {job.result.reason}</div>}
      {job.status === 'failed' && <div className="notice notice-warn">O trabalho falhou: {job.error ?? 'erro desconhecido'}</div>}

      {job.kind === 'verify' && (
        <section className="card-line stack">
          <h2 className="display h3">Curva de aprendizado</h2>
          <LineChart yLabel="perda" series={[{ name: 'perda no treino (bits)', color: '#0047AB', points: lossPts }]} />
        </section>
      )}
    </>
  );
}
