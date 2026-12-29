import { T } from '@/lib/lingua';
import Link from 'next/link';
import { sql } from '@/lib/db';
import { requirePageUser } from '@/lib/auth';
import { ARCH_SELECT, type ArchRow } from '@/lib/archs';
import { TEMPLATES, estimate, formatParams, MODALITY_LABEL } from '@/lib/arch';
import { ArchCard } from '@/components/ArchCard';

export const generateMetadata = () => ({ title: T('Laboratório') });

export default async function Lab() {
  const user = await requirePageUser('/app/lab');
  const mine = await sql<ArchRow[]>`${ARCH_SELECT} where a.owner_id = ${user.id} order by a.updated_at desc`;
  return (
    <>
      <div className="row between">
        <h1 className="page-title">Laboratório</h1>
        <Link href="/app/lab/novo" className="btn btn-primary">Nova arquitetura</Link>
      </div>
      <section className="stack">
        <h2 className="display h3">Comece de um modelo de partida</h2>
        <div className="grid" style={{ '--min': '250px' } as React.CSSProperties}>
          {TEMPLATES.map((t) => (
            <Link key={t.slug} href={`/app/lab/novo?modelo=${t.slug}`} className="card-soft stack" style={{ textDecoration: 'none', color: 'inherit', '--gap': '8px', padding: 22 } as React.CSSProperties}>
              <span className="eyebrow">{MODALITY_LABEL[t.config.modality]} · {formatParams(estimate(t.config).params)}</span>
              <strong style={{ fontFamily: 'var(--f-display)', fontWeight: 400, fontSize: 22 }}>{t.name}</strong>
              <span className="small muted">{t.description}</span>
            </Link>
          ))}
        </div>
      </section>
      <section className="stack">
        <h2 className="display h3">Suas arquiteturas</h2>
        {mine.length === 0 ? (
          <div className="empty">Você ainda não criou nenhuma. Escolha um modelo de partida acima ou faça um fork em <Link href="/explorar">Explorar</Link>.</div>
        ) : (
          <div className="grid" style={{ '--min': '280px' } as React.CSSProperties}>{mine.map((a) => <ArchCard key={a.id} a={a} href={`/app/lab/${a.id}`} />)}</div>
        )}
      </section>
    </>
  );
}
