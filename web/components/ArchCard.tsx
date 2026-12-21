import Link from 'next/link';
import type { ArchRow } from '@/lib/archs';
import { formatParams, MODALITY_LABEL, MODALITY_METRIC, type Modality } from '@/lib/arch';
import { fmtScore } from '@/lib/queries';
import { Icon } from './Icon';

export function ArchCard({ a, href }: { a: ArchRow; href?: string }) {
  const m = a.modality as Modality;
  return (
    <Link href={href ?? `/m/${a.slug}`} className="card-line stack" style={{ textDecoration: 'none', color: 'inherit', '--gap': '12px' } as React.CSSProperties}>
      <div className="row between">
        <span className="pill">{MODALITY_LABEL[m] ?? a.modality}</span>
        {a.visibility === 'private' && <span className="pill pill-line">Privada</span>}
      </div>
      <div className="stack" style={{ '--gap': '4px' } as React.CSSProperties}>
        <span style={{ fontFamily: 'var(--f-display)', fontSize: 24, lineHeight: 1.15 }}>{a.name}</span>
        <span className="small muted">@{a.owner_handle}{a.forked_from_slug ? ` · fork de ${a.forked_from_slug}` : ''}</span>
      </div>
      {a.description && <span className="small muted" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.description}</span>}
      <div className="row mono" style={{ '--gap': '16px', color: 'var(--ink-2)' } as React.CSSProperties}>
        <span>{formatParams(Number(a.params))} params</span>
        <span>{MODALITY_METRIC[m]} {fmtScore(a.best_score)}</span>
        <span className="row" style={{ '--gap': '4px' } as React.CSSProperties}><Icon name="star" size={14} />{a.stars_count}</span>
        <span className="row" style={{ '--gap': '4px' } as React.CSSProperties}><Icon name="fork" size={14} />{a.forks_count}</span>
      </div>
    </Link>
  );
}
