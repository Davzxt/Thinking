import { T } from '@/lib/lingua';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Icon } from '@/components/Icon';

export const generateMetadata = () => ({ title: T('Preços') });

const PLANS = [
  { name: 'Grátis', price: 'R$ 0', note: 'para todo mundo', cta: 'Começar', href: '/entrar?next=/app/lab', primary: true,
    items: ['1 hora por dia de treino no seu PC', 'Arquiteturas ilimitadas, públicas ou privadas', 'Placar, forks e desafios', 'Teste dos modelos no playground', 'Até 2 aparelhos por conta'] },
  { name: 'Escola e equipe', price: 'Sob consulta', note: 'turmas e laboratórios', cta: 'Falar com a gente', href: 'https://github.com/Davzxt/Thinking/issues', primary: false,
    items: ['Prioridade na fila de conferência', 'Desafios privados da turma', 'Dataset próprio com revisão prioritária'] },
];

export default function Precos() {
  return (
    <div className="wrap stack" style={{ '--gap': '32px', paddingBottom: 72, paddingTop: 24 } as React.CSSProperties}>
      <div className="stack" style={{ '--gap': '12px' } as React.CSSProperties}>
        <h1 className="display h2">A Thinking é grátis.</h1>
        <p className="lead" style={{ maxWidth: 680 }}>Você treina no seu próprio PC, 1 hora por dia. A gente confere o treino e mantém o placar.</p>
      </div>
      <div className="grid" style={{ '--min': '300px' } as React.CSSProperties}>
        {PLANS.map((p) => (
          <div key={p.name} className={p.primary ? 'card-cobalt stack' : 'card stack'} style={{ '--gap': '18px', padding: 32 } as React.CSSProperties}>
            <span className="eyebrow" style={p.primary ? { color: 'var(--cobalt-soft)' } : undefined}>{p.name}</span>
            <div className="row" style={{ alignItems: 'baseline', '--gap': '8px' } as React.CSSProperties}>
              <span className="price">{p.price}</span>
              <span className={p.primary ? '' : 'muted'}>{p.note}</span>
            </div>
            <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0, '--gap': '10px' } as React.CSSProperties}>
              {p.items.map((i) => (
                <li key={i} className="row" style={{ '--gap': '10px', flexWrap: 'nowrap' } as React.CSSProperties}>
                  <Icon name="check" size={18} stroke={2.6} /> {i}
                </li>
              ))}
            </ul>
            <Link href={p.href} className={p.primary ? 'btn btn-light' : 'btn btn-primary'} style={{ marginTop: 'auto' }}>{p.cta}</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
