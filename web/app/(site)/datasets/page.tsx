import { local, T } from '@/lib/lingua';
import type { Metadata } from 'next';
import { sql } from '@/lib/db';
import { MODALITY_LABEL, type Modality } from '@/lib/arch';
import { ALLOWED_LICENSES, BLOCKED_HINT } from '@/lib/licenses';

export const generateMetadata = () => ({ title: T('Datasets') });
export const dynamic = 'force-dynamic';

type D = { slug: string; name: string; modality: Modality; description: string; license_spdx: string; license_url: string; source_url: string; attribution: string; size_label: string; languages: string[]; verified_at: Date | null; status: string };

export default async function Datasets() {
  const items = await sql<D[]>`
    select slug, name, modality, description, license_spdx, license_url, source_url, attribution, size_label, languages, verified_at, status
    from datasets where owner_id is null or status = 'approved' order by status = 'approved' desc, modality, name`;
  return (
    <div className="wrap stack" style={{ '--gap': '28px', paddingBottom: 72 } as React.CSSProperties}>
      <div className="stack" style={{ '--gap': '12px', paddingTop: 24 } as React.CSSProperties}>
        <h1 className="display h2">Datasets</h1>
        <p className="lead" style={{ maxWidth: 780 }}>
          A Thinking só deixa treinar com dados de uso comercial. Cada dataset tem a licença, a fonte e a atribuição registradas, e a data em que a
          equipe conferiu. Os que estão em revisão aparecem aqui, mas só liberam para treino depois da conferência.
        </p>
      </div>
      <div className="grid" style={{ '--min': '340px' } as React.CSSProperties}>
        {items.map((d) => (
          <article key={d.slug} className="card-line stack" style={{ '--gap': '12px' } as React.CSSProperties}>
            <div className="row between">
              <span className="pill">{MODALITY_LABEL[d.modality]}</span>
              {d.status === 'approved' ? <span className="pill pill-ok">Liberado</span> : <span className="pill pill-warn">Em revisão</span>}
            </div>
            <h2 style={{ margin: 0, fontFamily: 'var(--f-display)', fontWeight: 400, fontSize: 24 }}>{d.name}</h2>
            <p className="small muted" style={{ margin: 0 }}>{d.description}</p>
            <dl className="small" style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', margin: 0 }}>
              <dt className="muted">Licença</dt><dd style={{ margin: 0 }}><a href={d.license_url} rel="noopener noreferrer" target="_blank">{d.license_spdx}</a></dd>
              <dt className="muted">Fonte</dt><dd style={{ margin: 0, overflowWrap: 'anywhere' }}><a href={d.source_url} rel="noopener noreferrer" target="_blank">{new URL(d.source_url).host}</a></dd>
              <dt className="muted">Tamanho</dt><dd style={{ margin: 0 }}>{d.size_label || '—'}</dd>
              <dt className="muted">Atribuição</dt><dd style={{ margin: 0 }}>{d.attribution || '—'}</dd>
              <dt className="muted">Conferido</dt><dd style={{ margin: 0 }}>{d.verified_at ? new Date(d.verified_at).toLocaleDateString(local()) : 'pendente'}</dd>
            </dl>
          </article>
        ))}
      </div>
      <section className="card-soft stack">
        <h2 className="display h3">Licenças aceitas</h2>
        <p className="muted" style={{ margin: 0 }}>{ALLOWED_LICENSES.map((l) => l.name).join(' · ')}</p>
        <p className="small muted" style={{ margin: 0 }}>{BLOCKED_HINT} Datasets próprios passam por quarentena e checagem antes de ficarem disponíveis.</p>
      </section>
    </div>
  );
}
