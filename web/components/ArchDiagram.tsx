import type { ArchConfig, InnerBlock, TopBlock } from '@/lib/arch';
import { LABEL, vocabSize } from '@/lib/arch';

export function blockDetail(b: TopBlock | InnerBlock, dim: number) {
  switch (b.type) {
    case 'attention': return `${b.heads} cabeças${b.window ? ` · janela ${b.window}` : ''}`;
    case 'mlp': return `${dim} → ${Math.round(dim * b.mult)} · ${b.activation}`;
    case 'gru': return `${b.hidden} unidades`;
    case 'conv': return `kernel ${b.kernel}`;
    case 'moe': return `${b.experts} especialistas · top ${b.topk}`;
    case 'ngram': return `ordens ${b.orders.join(', ')}`;
    case 'repeat': return `× ${b.times}`;
  }
}

function Box({ title, detail, strong }: { title: string; detail: string; strong?: boolean }) {
  return (
    <div className="block" aria-pressed={strong ? 'true' : 'false'} style={{ cursor: 'default', maxWidth: 360, margin: '0 auto' }}>
      <span style={{ fontWeight: 600 }}>{title}</span>
      <span className="mono">{detail}</span>
    </div>
  );
}

// Desenho somente leitura da arquitetura (o editor fica em /app/lab).
export function ArchDiagram({ config }: { config: ArchConfig }) {
  const V = vocabSize(config);
  return (
    <div className="dot-grid" style={{ padding: 24, borderRadius: 'var(--r-lg)', border: '1.5px solid var(--line)' }}>
      <div className="stack" style={{ '--gap': '0px' } as React.CSSProperties}>
        <Box title="Entrada" detail={`[B, ${config.context}]`} />
        <div className="connector" />
        <Box title="Embedding" detail={`${V} → ${config.dim}`} />
        {config.blocks.map((b, i) => (
          <div key={i} className="stack" style={{ '--gap': '0px' } as React.CSSProperties}>
            <div className="connector" />
            {b.type === 'repeat' ? (
              <div className="repeat-box" style={{ maxWidth: 400, margin: '0 auto', width: '100%' }}>
                <span className="mono" style={{ color: 'var(--cobalt-deep)' }}>Bloco × {b.times}</span>
                {b.body.map((x, j) => (
                  <Box key={j} title={LABEL[x.type]} detail={blockDetail(x, config.dim)} strong={x.type === 'attention'} />
                ))}
              </div>
            ) : (
              <Box title={LABEL[b.type]} detail={blockDetail(b, config.dim)} strong={b.type === 'attention'} />
            )}
          </div>
        ))}
        <div className="connector" />
        <Box title="Saída" detail={`${config.dim} → ${V}${config.tieOutput ? ' · ligada' : ''}`} />
      </div>
    </div>
  );
}
