'use client';
import { useState } from 'react';
import { api } from '@/lib/client';

export function LoginForm({ next, github, inicio = 'login' }: { next: string; github: boolean; inicio?: 'login' | 'signup' }) {
  const [mode, setMode] = useState<'login' | 'signup'>(inicio);
  const [semConta, setSemConta] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const signup = mode === 'signup';
  return (
    <div className="stack">
      <div className="abas-conta" role="group" aria-label="Entrar ou criar conta">
        {(['signup', 'login'] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setErr(''); setSemConta(false); }}>
            {m === 'login' ? 'Já tenho conta' : 'Criar conta'}
          </button>
        ))}
      </div>
      <form
        className="stack"
        style={{ '--gap': '12px' } as React.CSSProperties}
        onSubmit={async (e) => {
          e.preventDefault();
          setErr('');
          setBusy(true);
          try {
            await api(`/api/auth/${mode}`, { method: 'POST', json: signup ? { email, name, password } : { email, password } });
            window.location.assign(next);
          } catch (e) {
            setErr((e as Error).message);
            setSemConta(!signup && /incorretos|incorrect/i.test((e as Error).message));
            setBusy(false);
          }
        }}
      >
        {signup && (
          <div className="field">
            <label htmlFor="name">Seu nome</label>
            <input id="name" autoComplete="name" className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        )}
        <div className="field">
          <label htmlFor="email">Seu e-mail</label>
          <input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" />
        </div>
        <div className="field">
          <label htmlFor="password">Senha{signup ? ' (pelo menos 8 caracteres)' : ''}</label>
          <input id="password" type="password" required minLength={signup ? 8 : 1} autoComplete={signup ? 'new-password' : 'current-password'} className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {err && <span className="error" role="alert">{err}</span>}
        {semConta && (
          <button type="button" className="btn" onClick={() => { setMode('signup'); setErr(''); setSemConta(false); }}>
            Ainda não tem conta? Criar uma com este e-mail
          </button>
        )}
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Aguarde…' : signup ? 'Criar conta' : 'Entrar'}</button>
      </form>
      {github && (
        <>
          <div className="row small muted" style={{ justifyContent: 'center' }}>ou</div>
          <a href="/api/auth/github" className="btn btn-lg">Entrar com GitHub</a>
        </>
      )}
    </div>
  );
}
