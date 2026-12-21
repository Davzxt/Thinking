'use client';
import { useState } from 'react';
import { api } from '@/lib/client';
import { Loader } from './Logo';

type Model = { id: string; name: string; modality: string; handle: string };

export function Playground({ models, initial }: { models: Model[]; initial: string }) {
  const [arch, setArch] = useState(initial);
  const [prompt, setPrompt] = useState('O Brasil é um país que');
  const [temp, setTemp] = useState(0.8);
  const [len, setLen] = useState(300);
  const [out, setOut] = useState<{ text?: string; media_url?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const m = models.find((x) => x.id === arch)!;

  async function run() {
    setBusy(true);
    setErr('');
    setOut(null);
    try {
      const { id } = await api<{ id: string }>('/api/jobs', { method: 'POST', json: { kind: 'infer', arch_id: arch, prompt, max_tokens: len, temperature: temp } });
      for (let i = 0; i < 150; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const j = await api<{ status: string; result: { text?: string; media_url?: string } | null; error: string | null }>(`/api/jobs/${id}`);
        if (j.status === 'done') return setOut(j.result);
        if (j.status === 'failed' || j.status === 'canceled') throw new Error(j.error ?? 'A geração falhou');
      }
      throw new Error('Demorou demais. Tente de novo em instantes.');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="row" style={{ '--gap': '24px', alignItems: 'flex-start' } as React.CSSProperties}>
      <div className="card-line stack" style={{ flex: '2 1 460px' }}>
        <div className="field">
          <label htmlFor="model">Modelo</label>
          <select id="model" className="select" value={arch} onChange={(e) => setArch(e.target.value)}>
            {models.map((x) => <option key={x.id} value={x.id}>{x.name} · @{x.handle} · {x.modality}</option>)}
          </select>
        </div>
        {(m.modality === 'text' || m.modality === 'code') && (
          <div className="field">
            <label htmlFor="prompt">Comece o texto</label>
            <textarea id="prompt" className="textarea" value={prompt} maxLength={2000} onChange={(e) => setPrompt(e.target.value)} />
          </div>
        )}
        <div className="grid" style={{ '--min': '180px' } as React.CSSProperties}>
          <div className="field"><label htmlFor="temp">Criatividade ({temp.toFixed(1)})</label><input id="temp" type="range" min={0} max={1.5} step={0.1} value={temp} onChange={(e) => setTemp(Number(e.target.value))} /></div>
          <div className="field"><label htmlFor="len">Tamanho ({len} tokens)</label><input id="len" type="range" min={20} max={1000} step={20} value={len} onChange={(e) => setLen(Number(e.target.value))} /></div>
        </div>
        <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={run} disabled={busy}>{busy ? 'Gerando…' : 'Gerar'}</button>
        {err && <div className="notice notice-warn">{err}</div>}
      </div>
      <section className="card-soft stack" style={{ flex: '2 1 420px', minHeight: 240 }} aria-live="polite">
        <span className="eyebrow">Resposta</span>
        {busy && <Loader />}
        {out?.text && <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 17, lineHeight: 1.7 }}><strong>{prompt}</strong>{out.text}</p>}
        {out?.media_url && (m.modality === 'image' || m.modality === 'video') && <img src={out.media_url} alt="Imagem gerada pelo modelo" style={{ imageRendering: 'pixelated', width: 256, borderRadius: 12 }} />}
        {out?.media_url && m.modality === 'audio' && <audio controls src={out.media_url} />}
        {!busy && !out && <span className="muted">O resultado aparece aqui.</span>}
      </section>
    </div>
  );
}
