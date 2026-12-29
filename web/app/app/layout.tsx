import Link from 'next/link';
import type { Metadata } from 'next';
import { requirePageUser } from '@/lib/auth';
import { Logo } from '@/components/Logo';
import { BottomNav, SideNav } from '@/components/AppNav';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { BotaoLingua } from '@/components/BotaoLingua';
import { quotaLeft } from '@/lib/local';

export const metadata: Metadata = { title: { default: 'App', template: '%s · Thinking' }, robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const localLeft = await quotaLeft(user.id);
  return (
    <div className="app">
      <aside className="sidebar">
        <Link href="/" style={{ textDecoration: 'none', padding: '0 8px 20px' }} aria-label="Thinking, página inicial">
          <Logo size={24} />
        </Link>
        <SideNav admin={user.role !== 'user'} />
        <div className="card-line stack" style={{ marginTop: 'auto', '--gap': '10px', padding: 16 } as React.CSSProperties}>
          <span className="small" style={{ fontWeight: 600 }}>Sua cota</span>
          <div className="stack" style={{ '--gap': '4px' } as React.CSSProperties}>
            <div className="bar" aria-hidden><span style={{ width: `${Math.round((localLeft / 3600) * 100)}%` }} /></div>
            <span className="mono" style={{ fontSize: 12, color: 'var(--ink-2)' }}>{Math.floor(localLeft / 60)} min de treino hoje</span>
          </div>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <Link href="/app" className="row" style={{ textDecoration: 'none', color: 'inherit' }} aria-label="Painel">
            <span className="sr-only">Thinking</span>
          </Link>
          <div className="row" style={{ marginLeft: 'auto' }}>
            <BotaoLingua />
            <Link href="/app/lab/novo" className="btn btn-primary btn-sm"><Icon name="plus" size={18} /> Nova arquitetura</Link>
            <Link href={`/u/${user.handle}`} className="row" style={{ textDecoration: 'none', color: 'inherit', '--gap': '8px' } as React.CSSProperties}>
              <Avatar name={user.name} handle={user.handle} url={user.avatar_url} />
              <span className="small" style={{ fontWeight: 600 }}>@{user.handle}</span>
            </Link>
          </div>
        </header>
        <main id="conteudo" className="page">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}
