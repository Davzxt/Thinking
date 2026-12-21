'use client';
import { useMemo, useState } from 'react';
import { estimate, formatParams, MODALITY_LABEL, type ArchConfig, type Modality } from '@/lib/arch';

type A = { id: string; name: string; config: ArchConfig; params: number };
type D = { slug: string; name: string; modality: string; license_spdx: string; size_label: string };
type C = { id: string; slug: string; title: string; dataset_slug: string; max_params: number };

export function TrainForm({ archs, datasets, challenges, initialArch, initialChallenge, localSecondsLeft }: {
  archs: A[]; datasets: D[]; challenges: C[]; initialArch?: string; initialChallenge?: string; localSecondsLeft: number;
}) {
  const fits = (d: D, a: A) => d.modality === a.config.modality || (a.config.modality === 'code' && d.modality === 'text');
  const challenge = challenges.find((c) => c.slug === initialChallenge);
  const [archId, setArchId] = useState(archs.find((a) => a.id === initialArch)?.id ?? archs[0].id);
  const arch = archs.find((a) => a.id === archId)!;
  const compatible = datasets.filter((d) => fits(d, arch));
  const [picked, setPicked] = useState(challenge?.dataset_slug ?? '');
  const dataset = compatible.find((d) => d.slug === picked)?.slug ?? compatible[0]?.slug ?? '';
  const [batch, setBatch] = useState(16);
  const [copied, setCopied] = useState(false);

  const est = useMemo(() => estimate(arch.config), [arch]);
  const command = `thinking-train treinar --arch ${archId} --dataset ${dataset || '<dataset>'} --lote ${batch}`;

  return (
    <div className="row" style={{ '--gap': '24px', alignItems: 'flex-start' } as React.CSSProperties}>
      <div className="card-line stack" style={{ flex: '2 1 460px', '--gap': '18px' } as React.CSSProperties}>
        <p style={{ margin: 0 }}>O treino roda no seu PC. Você tem <strong>{Math.floor(localSecondsLeft / 60)} min</strong> hoje (1 h por dia).</p>
        <div className="field">
          <label htmlFor="arch">Arquitetura</label>
          <select id="arch" className="select" value={archId} onChange={(e) => setArchId(e.target.value)}>
            {archs.map((a) => <option key={a.id} value={a.id}>{a.name} · {MODALITY_LABEL[a.config.modality as Modality]} · {formatParams(a.params)}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ds">Dataset</label>
          {compatible.length === 0 ? (
            <span className="notice notice-warn">Ainda não há dataset liberado para {MODALITY_LABEL[arch.config.modality]}. Veja os que estão em revisão em <a href="/datasets">Datasets</a>.</span>
          ) : (
            <select id="ds" className="select" value={dataset} onChange={(e) => setPicked(e.target.value)}>
              {compatible.map((d) => <option key={d.slug} value={d.slug}>{d.name} · {d.license_spdx}{d.size_label ? ` · ${d.size_label}` : ''}</option>)}
            </select>
          )}
        </div>
        <div className="field">
          <label htmlFor="batch">Lote (diminua se faltar memória)</label>
          <input id="batch" type="number" className="input" min={1} max={256} value={batch} onChange={(e) => setBatch(Number(e.target.value))} />
        </div>
        <ol className="stack" style={{ margin: 0, paddingLeft: 20, '--gap': '6px' } as React.CSSProperties}>
          <li>Baixe o <a href="/downloads/thinking-train.zip">app de treino</a>.</li>
          <li>Ligue o seu PC à conta em <a href="/app/conta#aparelhos">Conta › Aparelhos</a>.</li>
          <li>Rode o comando abaixo.</li>
        </ol>
        <pre className="card-ink mono" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{command}</pre>
        <button type="button" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={!dataset} onClick={async () => { await navigator.clipboard.writeText(command); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
          {copied ? 'Copiado' : 'Copiar comando'}
        </button>
        <p className="small muted" style={{ margin: 0 }}>
          O app pede um ticket a cada 5 minutos e para quando sua hora do dia acaba. No fim, ele envia o modelo e a Thinking confere o treino antes de colocar no placar.
        </p>
      </div>
      <aside className="stack" style={{ flex: '1 1 280px', '--gap': '16px' } as React.CSSProperties}>
        <div className="card-ink stack mono" style={{ '--gap': '8px', lineHeight: 1.6 } as React.CSSProperties}>
          <span style={{ color: 'var(--sky)' }}>Estimativa</span>
          <span>{formatParams(est.params)} parâmetros</span>
          <span>memória de treino: ~{est.trainMemMB} MB</span>
        </div>
        <p className="small muted">As estimativas são aproximadas e dependem do seu PC.</p>
      </aside>
    </div>
  );
}
