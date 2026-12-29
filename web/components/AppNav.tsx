'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './Icon';

const ITEMS = [
  { href: '/app', label: 'Painel', icon: 'home', exact: true },
  { href: '/app/lab', label: 'Laboratório', icon: 'lab' },
  { href: '/app/treinos', label: 'Treinos', icon: 'train' },
  { href: '/app/playground', label: 'Playground', icon: 'play' },
  { href: '/app/comunidade', label: 'Comunidade', icon: 'people' },
  { href: '/app/conta', label: 'Conta', icon: 'user' },
];

function active(path: string, href: string, exact?: boolean) {
  return exact ? path === href : path === href || path.startsWith(href + '/') || (href === '/app/treinos' && path.startsWith('/app/treinar'));
}

export function SideNav({ admin }: { admin: boolean }) {
  const path = usePathname();
  const items = admin ? [...ITEMS, { href: '/app/admin', label: 'Moderação', icon: 'shield' }] : ITEMS;
  return (
    <nav aria-label="App" className="stack" style={{ '--gap': '4px' } as React.CSSProperties}>
      {items.map((i) => (
        <Link key={i.href} href={i.href} className="nav-link" aria-current={active(path, i.href, (i as { exact?: boolean }).exact) ? 'page' : undefined}>
          <Icon name={i.icon} /> {i.label}
        </Link>
      ))}
      <a href="/#laboratorio" className="nav-link"><Icon name="fork" /> Cérebros</a>
      <a href="/#llm" className="nav-link"><Icon name="chat" /> LLM</a>
      <Link href="/explorar" className="nav-link"><Icon name="star" /> Explorar</Link>
      <Link href="/placar" className="nav-link"><Icon name="trophy" /> Placar</Link>
    </nav>
  );
}

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="bottom-nav" aria-label="App">
      {ITEMS.filter((i) => i.href !== '/app/playground').map((i) => (
        <Link key={i.href} href={i.href} aria-current={active(path, i.href, (i as { exact?: boolean }).exact) ? 'page' : undefined}>
          <Icon name={i.icon} size={22} />
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
