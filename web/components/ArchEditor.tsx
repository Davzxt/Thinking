'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  archConfigSchema,
  estimate,
  formatDuration,
  formatParams,
  LABEL,
  MODALITIES,
  MODALITY_LABEL,
  MODALITY_TOKENS,
  trainSeconds,
  vocabSize,
  type ArchConfig,
  type InnerBlock,
  type TopBlock,
} from '@/lib/arch';
import { api } from '@/lib/client';
import { Icon } from './Icon';

type Sel = { i: number; j?: number } | { special: 'input' | 'output' } | null;

const NEW_INNER: Record<InnerBlock['type'], InnerBlock> = {
  attention: { type: 'attention', heads: 4, window: 0, rope: true },
  mlp: { type: 'mlp', mult: 4, activation: 'swiglu' },
  gru: { type: 'gru', hidden: 256 },
  conv: { type: 'conv', kernel: 4 },
  moe: { type: 'moe', experts: 4, topk: 1, mult: 2 },
};

const EXPLAIN: Record<string, string> = {
  attention: 'Cada posição olha para as anteriores e decide o que importa. É o bloco mais caro com contexto longo; uma janela deslizante corta o custo.',
  mlp: 'Processa cada posição sozinha, aumentando e voltando a dimensão. É onde fica boa parte do conhecimento.',
  gru: 'Memória que passa de um passo ao outro, com custo fixo. Boa para sequências longas como áudio.',
  conv: 'Olha só os últimos tokens. Barata e ótima para padrões locais (sílabas, pixels vizinhos, ondas de som).',
  moe: 'Vários MLPs especialistas; cada token usa só os melhores. Mais parâmetros sem gastar mais por token.',
  ngram: 'Pega os últimos 2 a 8 tokens, faz um hash e busca um vetor numa tabela. É a memória de contagens, sem custo de processamento.',
  repeat: 'Repete os blocos de dentro várias vezes, cada um com conexão residual e normalização.',
};

function detail(b: TopBlock | InnerBlock, dim: number) {
  switch (b.type) {
    case 'attention': return `${b.heads} cabeças${b.window ? ` · janela ${b.window}` : ''}`;
    case 'mlp': return `${dim} → ${Math.round(dim * b.mult)}`;
    case 'gru': return `${b.hidden} unid.`;
    case 'conv': return `kernel ${b.kernel}`;
    case 'moe': return `${b.experts} × top ${b.topk}`;
    case 'ngram': return `${b.orders.join(',')} · ${formatParams(b.buckets)}`;
    case 'repeat': return `× ${b.times}`;
  }
}

export function ArchEditor({
  id,
  initial,
  initialName,
  initialDescription,
  initialVisibility,
  version,
}: {
  id?: string;
  initial: ArchConfig;
  initialName: string;
  initialDescription: string;
  initialVisibility: 'private' | 'public';
  version?: number;
}) {
  const router = useRouter();
  const [config, setConfig] = useState<ArchConfig>(initial);
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [visibility, setVisibility] = useState(initialVisibility);
  const [sel, setSel] = useState<Sel>(config.blocks[0]?.type === 'repeat' ? { i: 0, j: 0 } : { i: 0 });
  const [mode, setMode] = useState<'visual' | 'code'>('visual');
  const [code, setCode] = useState('');
  const [codeErr, setCodeErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [dirty, setDirty] = useState(!id);

  const parsed = useMemo(() => archConfigSchema.safeParse(config), [config]);
  const est = useMemo(() => estimate(config), [config]);
  const tokens1epoch = 25e6;

  const update = (fn: (c: ArchConfig) => ArchConfig) => {
    setConfig((c) => fn(structuredClone(c)));
    setDirty(true);
    setMsg('');
  };

  const selected: TopBlock | InnerBlock | null =
    sel && 'i' in sel ? (sel.j !== undefined ? (config.blocks[sel.i] as Extract<TopBlock, { type: 'repeat' }>)?.body[sel.j] : config.blocks[sel.i]) ?? null : null;

  const setSelected = (patch: Partial<TopBlock & InnerBlock>) =>
    update((c) => {
      if (!sel || !('i' in sel)) return c;
      if (sel.j !== undefined) {
        const r = c.blocks[sel.i] as Extract<TopBlock, { type: 'repeat' }>;
        r.body[sel.j] = { ...r.body[sel.j], ...patch } as InnerBlock;
      } else c.blocks[sel.i] = { ...c.blocks[sel.i], ...patch } as TopBlock;
      return c;
    });

  const addTop = (b: TopBlock) =>
    update((c) => {
      c.blocks.push(b);
      setSel({ i: c.blocks.length - 1, ...(b.type === 'repeat' ? { j: 0 } : {}) });
      return c;
    });

  const addInner = (i: number, t: InnerBlock['type']) =>
    update((c) => {
      const r = c.blocks[i] as Extract<TopBlock, { type: 'repeat' }>;
      if (r.body.length >= 8) return c;
      r.body.push(structuredClone(NEW_INNER[t]));
      setSel({ i, j: r.body.length - 1 });
      return c;
    });

  const move = (dir: -1 | 1) =>
    update((c) => {
      if (!sel || !('i' in sel)) return c;
      if (sel.j !== undefined) {
        const body = (c.blocks[sel.i] as Extract<TopBlock, { type: 'repeat' }>).body;
        const k = sel.j + dir;
        if (k < 0 || k >= body.length) return c;
        [body[sel.j], body[k]] = [body[k], body[sel.j]];
        setSel({ i: sel.i, j: k });
      } else {
        const k = sel.i + dir;
        if (k < 0 || k >= c.blocks.length) return c;
        [c.blocks[sel.i], c.blocks[k]] = [c.blocks[k], c.blocks[sel.i]];
        setSel({ i: k });
      }
      return c;
    });

  const remove = () =>
    update((c) => {
      if (!sel || !('i' in sel)) return c;
      if (sel.j !== undefined) {
        const body = (c.blocks[sel.i] as Extract<TopBlock, { type: 'repeat' }>).body;
        if (body.length > 1) body.splice(sel.j, 1);
        else c.blocks.splice(sel.i, 1);
      } else c.blocks.splice(sel.i, 1);
      setSel(c.blocks.length ? { i: 0 } : null);
      return c;
    });

  async function save() {
    setErr('');
    setMsg('');
    if (!parsed.success) return setErr(parsed.error.issues.map((i) => i.message).join('; '));
    setSaving(true);
    try {
      if (id) {
        const r = await api<{ version: number }>(`/api/archs/${id}`, { method: 'PATCH', json: { name, description, visibility, config } });
        setMsg(`Salvo · versão ${r.version}`);
        setDirty(false);
        router.refresh();
      } else {
        const r = await api<{ id: string }>('/api/archs', { method: 'POST', json: { name, description, visibility, config } });
        router.replace(`/app/lab/${r.id}`);
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const V = vocabSize(config);
  const isSel = (s: Sel) => JSON.stringify(s) === JSON.stringify(sel);

  return (
    <div className="stack" style={{ '--gap': '20px' } as React.CSSProperties}>
      {/* Cabeçalho */}
      <div className="row between">
        <div className="stack" style={{ '--gap': '4px', flex: '1 1 320px' } as React.CSSProperties}>
          <label htmlFor="arch-name" className="sr-only">Nome da arquitetura</label>
          <input
            id="arch-name"
            value={name}
            onChange={(e) => { setName(e.target.value); setDirty(true); }}
            className="page-title"
            style={{ border: 0, background: 'transparent', padding: 0, width: '100%', outline: 'none' }}
            maxLength={60}
          />
          <span className="mono" style={{ color: 'var(--ink-2)' }}>
            {id ? `versão ${version}` : 'ainda não salva'} · {MODALITY_LABEL[config.modality]} · {formatParams(est.params)} params
            {dirty ? ' · alterações não salvas' : ''}
          </span>
        </div>
        <div className="row">
          <div className="tabs" role="tablist" aria-label="Modo do editor">
            <button role="tab" className="tab" aria-selected={mode === 'visual'} onClick={() => setMode('visual')}>Visual</button>
            <button
              role="tab"
              className="tab"
              aria-selected={mode === 'code'}
              onClick={() => { setCode(JSON.stringify(config, null, 2)); setCodeErr(''); setMode('code'); }}
            >
              Configuração
            </button>
          </div>
          <button className="btn btn-primary" onClick={save} disabled={saving || !name.trim()}>{saving ? 'Salvando…' : id ? 'Salvar versão' : 'Criar arquitetura'}</button>
          {id && <a href={`/app/treinar?arch=${id}`} className="btn" aria-disabled={dirty}>Treinar</a>}
        </div>
      </div>
      {(err || msg) && <div className={err ? 'notice notice-warn' : 'notice'} role="status">{err || msg}</div>}
      {!parsed.success && <div className="notice notice-warn">{parsed.error.issues.map((i) => i.message).join(' · ')}</div>}

      <div className="row" style={{ '--gap': '20px', alignItems: 'stretch' } as React.CSSProperties}>
        {/* Mapa */}
        <section aria-label="Mapa da arquitetura" className="dot-grid stack" style={{ flex: '999 1 420px', minWidth: 0, borderRadius: 'var(--r-lg)', border: '1.5px solid var(--line)', padding: 20, '--gap': '14px' } as React.CSSProperties}>
          {mode === 'visual' ? (
            <>
              <div className="row" style={{ '--gap': '8px' } as React.CSSProperties}>
                <button className="btn btn-sm" onClick={() => addTop({ type: 'repeat', times: 2, body: [structuredClone(NEW_INNER.attention), structuredClone(NEW_INNER.mlp)] })}><Icon name="plus" size={16} /> Bloco repetido</button>
                <button className="btn btn-sm" onClick={() => addTop({ type: 'ngram', orders: [2, 3], buckets: 16384 })}><Icon name="plus" size={16} /> N-gramas</button>
                {(['attention', 'mlp', 'gru', 'conv', 'moe'] as const).map((t) => (
                  <button key={t} className="btn btn-sm btn-quiet" onClick={() => addTop(structuredClone(NEW_INNER[t]))}><Icon name="plus" size={16} /> {LABEL[t]}</button>
                ))}
              </div>
              <div className="stack" style={{ '--gap': '0px', maxWidth: 380, width: '100%', margin: '8px auto' } as React.CSSProperties}>
                <button className="block" aria-pressed={isSel({ special: 'input' })} onClick={() => setSel({ special: 'input' })}>
                  <span style={{ fontWeight: 600 }}>Entrada + embedding</span><span className="mono">{V} → {config.dim}</span>
                </button>
                {config.blocks.map((b, i) => (
                  <div key={i} className="stack" style={{ '--gap': '0px' } as React.CSSProperties}>
                    <div className="connector" />
                    {b.type === 'repeat' ? (
                      <div className="repeat-box">
                        <button className="row between" onClick={() => setSel({ i })} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'var(--cobalt-deep)' }} aria-pressed={isSel({ i })}>
                          <span className="mono" style={{ fontWeight: isSel({ i }) ? 700 : 400 }}>Bloco × {b.times}</span>
                          <span className="small">editar</span>
                        </button>
                        {b.body.map((x, j) => (
                          <button key={j} className="block" aria-pressed={isSel({ i, j })} onClick={() => setSel({ i, j })}>
                            <span style={{ fontWeight: 600 }}>{LABEL[x.type]}</span><span className="mono">{detail(x, config.dim)}</span>
                          </button>
                        ))}
                        <div className="row" style={{ '--gap': '6px' } as React.CSSProperties}>
                          {(['attention', 'mlp', 'gru', 'conv', 'moe'] as const).map((t) => (
                            <button key={t} className="btn btn-sm btn-quiet" style={{ minHeight: 32, fontSize: 13, padding: '4px 10px' }} onClick={() => addInner(i, t)}>+ {LABEL[t].split(' ')[0]}</button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <button className="block" aria-pressed={isSel({ i })} onClick={() => setSel({ i })}>
                        <span style={{ fontWeight: 600 }}>{LABEL[b.type]}</span><span className="mono">{detail(b, config.dim)}</span>
                      </button>
                    )}
                  </div>
                ))}
                <div className="connector" />
                <button className="block" aria-pressed={isSel({ special: 'output' })} onClick={() => setSel({ special: 'output' })}>
                  <span style={{ fontWeight: 600 }}>Saída</span><span className="mono">{config.dim} → {V}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="stack" style={{ '--gap': '10px' } as React.CSSProperties}>
              <label htmlFor="code" className="label">Configuração em JSON</label>
              <textarea id="code" className="textarea code-area" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} style={{ minHeight: 440 }} />
              {codeErr && <span className="error">{codeErr}</span>}
              <button
                className="btn btn-sm"
                style={{ alignSelf: 'flex-start' }}
                onClick={() => {
                  try {
                    const r = archConfigSchema.safeParse(JSON.parse(code));
                    if (!r.success) return setCodeErr(r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(' · '));
                    setConfig(r.data);
                    setDirty(true);
                    setCodeErr('');
                    setMode('visual');
                  } catch {
                    setCodeErr('JSON inválido');
                  }
                }}
              >
                Aplicar configuração
              </button>
            </div>
          )}
        </section>

        {/* Propriedades */}
        <aside aria-label="Propriedades" className="stack" style={{ flex: '1 1 300px', maxWidth: 420, '--gap': '18px' } as React.CSSProperties}>
          <div className="card-line stack" style={{ '--gap': '14px' } as React.CSSProperties}>
            {sel && 'special' in sel ? (
              <>
                <h2 className="display h3">{sel.special === 'input' ? 'Entrada' : 'Saída'}</h2>
                {sel.special === 'input' ? (
                  <>
                    <div className="field">
                      <label htmlFor="mod">Modalidade</label>
                      <select id="mod" className="select" value={config.modality} onChange={(e) => update((c) => ({ ...c, modality: e.target.value as ArchConfig['modality'], tokenizer: e.target.value === 'text' ? c.tokenizer : 'bytes' }))}>
                        {MODALITIES.map((m) => <option key={m} value={m}>{MODALITY_LABEL[m]}</option>)}
                      </select>
                      <span className="hint">{MODALITY_TOKENS[config.modality]}</span>
                    </div>
                    {config.modality === 'text' && (
                      <div className="field">
                        <label htmlFor="tok">Tokenizador</label>
                        <select id="tok" className="select" value={config.tokenizer} onChange={(e) => update((c) => ({ ...c, tokenizer: e.target.value as ArchConfig['tokenizer'] }))}>
                          <option value="bpe4096">BPE de 4096 tokens (≈3 caracteres por token)</option>
                          <option value="bytes">Bytes (256)</option>
                        </select>
                      </div>
                    )}
                    <NumField id="dim" label="Dimensão do modelo" value={config.dim} min={32} max={2048} step={8} onChange={(v) => update((c) => ({ ...c, dim: v }))} />
                    <NumField id="ctx" label="Contexto (tokens)" value={config.context} min={16} max={8192} step={16} onChange={(v) => update((c) => ({ ...c, context: v }))} />
                    <div className="field">
                      <label htmlFor="norm">Normalização</label>
                      <select id="norm" className="select" value={config.norm} onChange={(e) => update((c) => ({ ...c, norm: e.target.value as 'rms' | 'layer' }))}>
                        <option value="rms">RMSNorm</option>
                        <option value="layer">LayerNorm</option>
                      </select>
                    </div>
                  </>
                ) : (
                  <label className="row" style={{ '--gap': '10px' } as React.CSSProperties}>
                    <input type="checkbox" checked={config.tieOutput} onChange={(e) => update((c) => ({ ...c, tieOutput: e.target.checked }))} />
                    Usar os mesmos pesos do embedding (economiza {formatParams(V * config.dim)} params)
                  </label>
                )}
              </>
            ) : selected ? (
              <>
                <div className="stack" style={{ '--gap': '4px' } as React.CSSProperties}>
                  <span className="small muted">Bloco selecionado</span>
                  <h2 className="display h3">{LABEL[selected.type]}</h2>
                </div>
                <BlockFields b={selected} dim={config.dim} onChange={setSelected} />
                <div className="row" style={{ '--gap': '8px' } as React.CSSProperties}>
                  <button className="btn btn-sm btn-icon" aria-label="Mover para cima" onClick={() => move(-1)}><Icon name="up" size={18} /></button>
                  <button className="btn btn-sm btn-icon" aria-label="Mover para baixo" onClick={() => move(1)}><Icon name="down" size={18} /></button>
                  <button className="btn btn-sm btn-danger" onClick={remove}><Icon name="trash" size={18} /> Remover</button>
                </div>
                <div className="notice">{EXPLAIN[selected.type]}</div>
              </>
            ) : (
              <p className="muted">Clique num bloco para ver e mudar o que ele faz.</p>
            )}
          </div>

          <div className="card-ink stack mono" style={{ '--gap': '8px', lineHeight: 1.6 } as React.CSSProperties}>
            <span style={{ color: 'var(--sky)' }}>O que vai acontecer</span>
            <span>[B, {config.context}, {config.dim}] por camada · {est.layers} camadas</span>
            <span>{formatParams(est.params)} params ({formatParams(est.activeParams)} ativos por token)</span>
            <span>treino: ~{est.trainMemMB} MB · rodar: ~{est.inferMemMB} MB</span>
            <span>25 M tokens: {formatDuration(trainSeconds(config, tokens1epoch, 'local'))} em uma GPU média · {formatDuration(trainSeconds(config, tokens1epoch, 'cpu'))} só na CPU</span>
          </div>

          <div className="card-line stack" style={{ '--gap': '12px' } as React.CSSProperties}>
            <div className="field">
              <label htmlFor="desc">Descrição</label>
              <textarea id="desc" className="textarea" style={{ minHeight: 80 }} value={description} maxLength={1000} onChange={(e) => { setDescription(e.target.value); setDirty(true); }} placeholder="Qual é a ideia desta arquitetura?" />
            </div>
            <label className="row" style={{ '--gap': '10px' } as React.CSSProperties}>
              <input type="checkbox" checked={visibility === 'public'} onChange={(e) => { setVisibility(e.target.checked ? 'public' : 'private'); setDirty(true); }} />
              Pública (aparece em Explorar e pode receber forks)
            </label>
          </div>
        </aside>
      </div>
    </div>
  );
}

function NumField({ id, label, value, min, max, step = 1, onChange, hint }: { id: string; label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; hint?: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" className="input" value={value} min={min} max={max} step={step} onChange={(e) => onChange(Number(e.target.value))} />
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

function BlockFields({ b, dim, onChange }: { b: TopBlock | InnerBlock; dim: number; onChange: (p: Record<string, unknown>) => void }) {
  switch (b.type) {
    case 'repeat':
      return <NumField id="times" label="Repetições" value={b.times} min={1} max={48} onChange={(v) => onChange({ times: v })} />;
    case 'attention':
      return (
        <>
          <NumField id="heads" label="Cabeças de atenção" value={b.heads} min={1} max={32} onChange={(v) => onChange({ heads: v })} hint={dim % b.heads ? `${dim} não é divisível por ${b.heads}` : `${dim / b.heads} dimensões por cabeça`} />
          <div className="field">
            <label htmlFor="win">Janela {b.window ? `(${b.window} tokens)` : '(contexto inteiro)'}</label>
            <input id="win" type="range" min={0} max={1024} step={32} value={b.window} onChange={(e) => onChange({ window: Number(e.target.value) })} />
          </div>
          <label className="row" style={{ '--gap': '10px' } as React.CSSProperties}><input type="checkbox" checked={b.rope} onChange={(e) => onChange({ rope: e.target.checked })} /> Posição rotativa (RoPE)</label>
        </>
      );
    case 'mlp':
      return (
        <>
          <NumField id="mult" label="Expansão (×)" value={b.mult} min={1} max={8} step={0.5} onChange={(v) => onChange({ mult: v })} />
          <div className="field">
            <label htmlFor="act">Ativação</label>
            <select id="act" className="select" value={b.activation} onChange={(e) => onChange({ activation: e.target.value })}>
              <option value="swiglu">SwiGLU</option><option value="gelu">GELU</option><option value="relu2">ReLU²</option>
            </select>
          </div>
        </>
      );
    case 'gru':
      return <NumField id="hidden" label="Unidades de memória" value={b.hidden} min={16} max={4096} step={16} onChange={(v) => onChange({ hidden: v })} />;
    case 'conv':
      return <NumField id="kernel" label="Tamanho do kernel" value={b.kernel} min={2} max={64} onChange={(v) => onChange({ kernel: v })} />;
    case 'moe':
      return (
        <>
          <NumField id="experts" label="Especialistas" value={b.experts} min={2} max={64} onChange={(v) => onChange({ experts: v })} />
          <NumField id="topk" label="Especialistas por token" value={b.topk} min={1} max={8} onChange={(v) => onChange({ topk: v })} />
          <NumField id="mmult" label="Expansão (×)" value={b.mult} min={1} max={8} step={0.5} onChange={(v) => onChange({ mult: v })} />
        </>
      );
    case 'ngram':
      return (
        <>
          <div className="field">
            <label htmlFor="orders">Ordens (separe por vírgula)</label>
            <input
              id="orders"
              className="input"
              defaultValue={b.orders.join(', ')}
              onBlur={(e) => {
                const o = e.target.value.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => n >= 2 && n <= 8);
                if (o.length) onChange({ orders: Array.from(new Set(o)).slice(0, 6) });
              }}
            />
          </div>
          <NumField id="buckets" label="Linhas da tabela por ordem" value={b.buckets} min={1024} max={1048576} step={1024} onChange={(v) => onChange({ buckets: v })} />
        </>
      );
  }
}
