'use client';
// Gráfico de linhas leve em SVG (sem biblioteca), com eixos e rótulos legíveis.
export function LineChart({ series, height = 260, yLabel, xLabel = 'passo' }: {
  series: { name: string; color: string; points: [number, number][]; dashed?: boolean }[];
  height?: number; yLabel: string; xLabel?: string;
}) {
  const all = series.flatMap((s) => s.points);
  if (all.length < 2) return <div className="empty" style={{ height }}>As métricas aparecem aqui assim que o treino começar.</div>;
  const W = 720, H = height, L = 52, R = 16, T = 16, B = 36;
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs) || 1;
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (y1 - y0 < 1e-6) { y0 -= 0.5; y1 += 0.5; }
  const pad = (y1 - y0) * 0.08; y0 -= pad; y1 += pad;
  const X = (v: number) => L + ((v - x0) / (x1 - x0 || 1)) * (W - L - R);
  const Y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const ticks = Array.from({ length: 5 }, (_, i) => y0 + ((y1 - y0) * i) / 4);
  const xt = Array.from({ length: 5 }, (_, i) => Math.round(x0 + ((x1 - x0) * i) / 4));
  return (
    <figure style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${yLabel} por ${xLabel}`} style={{ width: '100%', height: 'auto' }}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} stroke="#E6DFCC" />
            <text x={L - 8} y={Y(t) + 4} textAnchor="end" fontSize="12" fill="#4E5160" fontFamily="var(--f-mono)">{t.toFixed(2)}</text>
          </g>
        ))}
        {xt.map((t, i) => (
          <text key={i} x={X(t)} y={H - 12} textAnchor="middle" fontSize="12" fill="#4E5160" fontFamily="var(--f-mono)">{t}</text>
        ))}
        {series.map((s) => (
          <polyline key={s.name} fill="none" stroke={s.color} strokeWidth="2.25" strokeLinejoin="round" strokeDasharray={s.dashed ? '6 5' : undefined}
            points={s.points.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')} />
        ))}
      </svg>
      <figcaption className="row small muted" style={{ '--gap': '16px', justifyContent: 'center' } as React.CSSProperties}>
        {series.map((s) => (
          <span key={s.name} className="row" style={{ '--gap': '6px' } as React.CSSProperties}>
            <span style={{ width: 18, height: 0, borderTop: `3px ${s.dashed ? 'dashed' : 'solid'} ${s.color}` }} /> {s.name}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
