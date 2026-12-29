import { T } from '@/lib/lingua';
import Link from 'next/link';
import type { Metadata } from 'next';
import { sql } from '@/lib/db';
import { ARCH_SELECT, type ArchRow } from '@/lib/archs';
import { MODALITIES, MODALITY_LABEL } from '@/lib/arch';
import { ArchCard } from '@/components/ArchCard';

export const generateMetadata = () => ({ title: T('Explorar arquiteturas') });
export const dynamic = 'force-dynamic';

export default async function Explorar({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const modality = MODALITIES.includes(sp.m as never) ? sp.m : undefined;
  const sort = sp.ordem === 'placar' ? 'score' : sp.ordem === 'estrelas' ? 'stars' : 'recent';
  const q = (sp.q ?? '').slice(0, 80);
  const order = sort === 'score' ? sql`a.best_score asc nulls last` : sort === 'stars' ? sql`a.stars_count desc, a.created_at desc` : sql`a.created_at desc`;
  const items = await sql<ArchRow[]>`
    ${ARCH_SELECT} where a.visibility = 'public'
    ${modality ? sql`and a.modality = ${modality}` : sql``}
    ${q ? sql`and (a.name ilike ${'%' + q + '%'} or a.description ilike ${'%' + q + '%'})` : sql``}
    order by ${order} limit 60`;
  const link = (p: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    const all = { m: modality, ordem: sp.ordem, q, ...p };
    Object.entries(all).forEach(([k, v]) => v && u.set(k, v));
    return `/explorar?${u}`;
  };
  return (
    <div className="wrap stack" style={{ '--gap': '28px', paddingBottom: 72 } as React.CSSProperties}>
      <div className="stack" style={{ '--gap': '12px', paddingTop: 24 } as React.CSSProperties}>
        <h1 className="display h2">Explorar arquiteturas</h1>
        <p className="lead">Tudo o que a comunidade publicou. Abra, entenda como funciona e faça um fork para melhorar.</p>
      </div>
      <form className="row" action="/explorar">
        <label htmlFor="busca" className="sr-only">Buscar</label>
        <input id="busca" name="q" defaultValue={q} className="input" placeholder="Buscar por nome ou descrição" style={{ maxWidth: 420 }} />
        {modality && <input type="hidden" name="m" value={modality} />}
        <button className="btn">Buscar</button>
      </form>
      <div className="row between">
        <nav className="tabs" aria-label="Modalidade">
          <Link className="tab" href={link({ m: undefined })} aria-current={!modality ? 'page' : undefined}>Todas</Link>
          {MODALITIES.map((m) => (
            <Link key={m} className="tab" href={link({ m })} aria-current={modality === m ? 'page' : undefined}>{MODALITY_LABEL[m]}</Link>
          ))}
        </nav>
        <nav className="tabs" aria-label="Ordem">
          <Link className="tab" href={link({ ordem: undefined })} aria-current={sort === 'recent' ? 'page' : undefined}>Recentes</Link>
          <Link className="tab" href={link({ ordem: 'placar' })} aria-current={sort === 'score' ? 'page' : undefined}>Melhor resultado</Link>
          <Link className="tab" href={link({ ordem: 'estrelas' })} aria-current={sort === 'stars' ? 'page' : undefined}>Mais estrelas</Link>
        </nav>
      </div>
      {items.length === 0 ? (
        <div className="empty">Nada por aqui ainda. <Link href="/entrar?next=/app/lab" className="btn btn-primary btn-sm">Seja o primeiro a publicar</Link></div>
      ) : (
        <div className="grid" style={{ '--min': '300px' } as React.CSSProperties}>{items.map((a) => <ArchCard key={a.id} a={a} />)}</div>
      )}
    </div>
  );
}
