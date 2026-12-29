import { ImageResponse } from 'next/og';
import { verCerebro } from '@/lib/cerebros';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Made on Thinking';

type No = { id: string; x: number; y: number; k: string };

// Cartão para redes sociais: o nome e o desenho do próprio cérebro.
export default async function Imagem({ params }: { params: Promise<{ slug: string }> }) {
  const b = await verCerebro((await params).slug, null).catch(() => null);
  const g = (b?.data as { g?: { nodes: No[]; edges: { a: string; b: string }[] } } | undefined)?.g;
  const nos = g?.nodes ?? [];
  const xs = nos.map((n) => n.x), ys = nos.map((n) => n.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1;
  const p = new Map(nos.map((n) => [n.id, { x: 40 + ((n.x - x0) / w) * 440, y: 40 + ((n.y - y0) / h) * 420, k: n.k }]));
  const dado = b?.kind === 'cerebro' ? `${b.neurons} ${b.neurons === 1 ? 'neuron' : 'neurons'}, size ${b.size}` : b?.kind === 'llm' ? `A tiny language model · ${Math.round(b.size / 1000)}k weights` : b?.kind === 'mundo' ? 'A world to train brains in' : 'Life by rules';
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#fbf8ef', color: '#14161f' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 660, padding: 64 }}>
          <div style={{ display: 'flex', fontSize: 34 }}>thinking</div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontSize: (b?.name.length ?? 0) > 26 ? 58 : 78, lineHeight: 1.05, letterSpacing: -2 }}>{b?.name ?? 'Brains'}</div>
            <div style={{ display: 'flex', fontSize: 30, marginTop: 20, color: '#4e5160' }}>{b ? `by @${b.owner_handle}` : 'Build a brain that learns'}</div>
          </div>
          <div style={{ display: 'flex', fontSize: 28, color: '#0047ab' }}>{b ? dado : ''}</div>
        </div>
        <div style={{ display: 'flex', width: 540, background: '#0047ab', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="520" height="500" viewBox="0 0 520 500">
            {nos.length === 0 && <path d="M184 415A176 176 0 0 1 184 96M332 96A176 176 0 0 1 332 415" stroke="#fbf8ef" strokeWidth="60" fill="none" strokeLinecap="round" />}
            {nos.length === 0 && <circle cx="258" cy="256" r="50" fill="#8fa9e8" />}
            {(g?.edges ?? []).slice(0, 300).map((e, i) => {
              const a = p.get(e.a), c = p.get(e.b);
              return a && c ? <line key={i} x1={a.x} y1={a.y} x2={c.x} y2={c.y} stroke="#8fa9e8" strokeWidth="3" /> : null;
            })}
            {nos.map((n) => <circle key={n.id} cx={p.get(n.id)!.x} cy={p.get(n.id)!.y} r="17" fill={n.k === 'n' ? '#fbf8ef' : '#8fa9e8'} stroke="#14161f" strokeWidth="5" />)}
          </svg>
        </div>
      </div>
    ),
    size,
  );
}
