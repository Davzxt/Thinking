import Link from 'next/link';
import { Logo } from './Logo';
import { getUser } from '@/lib/auth';
import { BotaoLingua } from './BotaoLingua';

export async function SiteHeader() {
  const user = await getUser();
  return (
    <div className="wrap">
      <nav className="site-nav" aria-label="Principal">
        <Link href="/" style={{ textDecoration: 'none' }} aria-label="Thinking, página inicial">
          <Logo />
        </Link>
        <div className="links">
          <a href="/cerebros">Cérebros</a>
          <Link href="/explorar">Explorar</Link>
          <Link href="/placar">Placar</Link>
          <Link href="/datasets">Datasets</Link>
          <Link href="/precos">Preços</Link>
          <Link href="/docs">Docs</Link>
          <BotaoLingua />
          {user ? (
            <Link href="/app" className="btn btn-primary">Abrir o app</Link>
          ) : (
            <>
              <Link href="/entrar">Entrar</Link>
              <Link href="/entrar?next=/app/lab" className="btn btn-primary">Criar minha IA</Link>
            </>
          )}
        </div>
      </nav>
    </div>
  );
}

export function SiteFooter() {
  return (
    <div className="wrap">
      <footer className="site-footer">
        <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
          <Logo size={22} />
          <span>Laboratório aberto de arquiteturas de IA.</span>
        </div>
        <div className="row" style={{ '--gap': '24px', alignItems: 'flex-start' } as React.CSSProperties}>
          <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
            <strong style={{ color: 'var(--ink)' }}>Produto</strong>
            <a href="/cerebros">Cérebros</a>
            <Link href="/explorar">Explorar</Link>
            <Link href="/placar">Placar</Link>
            <Link href="/datasets">Datasets</Link>
            <Link href="/precos">Preços</Link>
          </div>
          <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
            <strong style={{ color: 'var(--ink)' }}>Recursos</strong>
            <Link href="/docs">Documentação</Link>
            <Link href="/docs/treino-local">Treino no seu PC</Link>
            <Link href="/status">Status</Link>
          </div>
          <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
            <strong style={{ color: 'var(--ink)' }}>Legal</strong>
            <Link href="/termos">Termos de uso</Link>
            <Link href="/privacidade">Privacidade</Link>
            <Link href="/licencas">Licenças dos datasets</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
