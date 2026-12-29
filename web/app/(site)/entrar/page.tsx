import { T } from '@/lib/lingua';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { LoginForm } from '@/components/LoginForm';

export const generateMetadata = () => ({ title: T('Entrar'), robots: { index: false } });

const ERROS: Record<string, string> = {
  github: 'Não deu para entrar com o GitHub agora. Tente com e-mail e senha.',
  email: 'Seu GitHub não tem um e-mail verificado. Entre com e-mail e senha.',
};

export default async function Entrar({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string; modo?: string }> }) {
  const sp = await searchParams;
  const next = sp.next?.startsWith('/') && !sp.next.startsWith('//') ? sp.next : '/';
  if (await getUser()) redirect(next);
  return (
    <div className="wrap row" style={{ '--gap': '48px', padding: '32px clamp(20px,5vw,64px) 96px', alignItems: 'center' } as React.CSSProperties}>
      <div className="stack" style={{ flex: '1 1 380px', maxWidth: 460, '--gap': '24px' } as React.CSSProperties}>
        <h1 className="display h2">Sua conta na Thinking.</h1>
        <p className="lead">Com uma conta você publica, entra no placar e recebe curtidas. Para treinar, não precisa.</p>
        {sp.erro && ERROS[sp.erro] && <div className="notice notice-warn" role="alert">{ERROS[sp.erro]}</div>}
        <LoginForm next={next} github={!!process.env.GITHUB_CLIENT_ID} inicio={sp.modo === 'criar' ? 'signup' : 'login'} />
        <p className="small muted">
          Ao entrar, você concorda com os <a href="/termos">Termos de uso</a> e a <a href="/privacidade">Política de privacidade</a>.
        </p>
      </div>
      <div style={{ flex: '1 1 380px' }} className="hero-art">
        <img src="/art/blocos.webp" alt="Mãos empilhando camadas de uma rede neural" width={1200} height={800} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>
    </div>
  );
}
