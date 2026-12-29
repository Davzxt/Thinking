'use client';
import { local } from '@/lib/lingua';
import { useState } from 'react';
import { api } from '@/lib/client';

type Props = {
  user: { handle: string; name: string; bio: string; email: string; plan: string };
  devices: { id: string; name: string; lastSeen: string | null }[];
  localSecondsLeft: number;
};
const PLAN: Record<string, string> = { free: 'Grátis', pro: 'Pro', team: 'Equipe', school: 'Escola' };

export function AccountPanel({ user, devices: initial, localSecondsLeft }: Props) {
  const [name, setName] = useState(user.name);
  const [handle, setHandle] = useState(user.handle);
  const [bio, setBio] = useState(user.bio);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [devices, setDevices] = useState(initial);
  const [code, setCode] = useState('');
  const [confirmDel, setConfirmDel] = useState('');

  return (
    <>
      <h1 className="page-title">Conta</h1>
      <div className="grid" style={{ '--min': '180px' } as React.CSSProperties}>
        <div className="card-soft stat"><span className="v">{PLAN[user.plan]}</span><span className="k">seu plano</span></div>
        <div className="card-soft stat"><span className="v">{Math.floor(localSecondsLeft / 60)} min</span><span className="k">de treino no PC hoje</span></div>
      </div>

      <form
        className="card-line stack"
        style={{ maxWidth: 640 }}
        onSubmit={async (e) => {
          e.preventDefault();
          setMsg(null);
          try {
            await api('/api/me', { method: 'PATCH', json: { name, handle, bio } });
            setMsg({ ok: true, text: 'Perfil salvo.' });
          } catch (e) {
            setMsg({ ok: false, text: (e as Error).message });
          }
        }}
      >
        <h2 className="display h3">Perfil</h2>
        <p className="small muted" style={{ margin: 0 }}>{user.email}</p>
        <div className="field"><label htmlFor="n">Nome</label><input id="n" className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label htmlFor="h">Nome de usuário</label><input id="h" className="input" value={handle} maxLength={24} onChange={(e) => setHandle(e.target.value.toLowerCase())} /></div>
        <div className="field"><label htmlFor="b">Bio</label><textarea id="b" className="textarea" value={bio} maxLength={300} onChange={(e) => setBio(e.target.value)} /></div>
        {msg && <span className={msg.ok ? 'notice' : 'notice notice-warn'} role="status">{msg.text}</span>}
        <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Salvar perfil</button>
      </form>

      <section id="aparelhos" className="card-line stack" style={{ maxWidth: 640 }}>
        <h2 className="display h3">Aparelhos de treino</h2>
        <p className="small muted" style={{ margin: 0 }}>
          Até 2 aparelhos. O app de treino está na pasta <code>local-trainer/</code> do projeto. Instale, rode <code>thinking-train parear</code> e digite o código.
        </p>
        {devices.length === 0 && <p className="muted" style={{ margin: 0 }}>Nenhum aparelho ligado.</p>}
        {devices.map((d) => (
          <div key={d.id} className="row between">
            <span><strong>{d.name}</strong> <span className="small muted">{d.lastSeen ? `usado em ${new Date(d.lastSeen).toLocaleDateString(local())}` : 'ainda não usado'}</span></span>
            <button type="button" className="btn btn-sm btn-danger" onClick={async () => { await api(`/api/local/devices/${d.id}`, { method: 'DELETE' }); setDevices(devices.filter((x) => x.id !== d.id)); }}>Remover</button>
          </div>
        ))}
        <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={async () => {
          try { setCode((await api<{ code: string }>('/api/local/pair-code', { method: 'POST' })).code); }
          catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
        }}>Gerar código de pareamento</button>
        {code && <div className="notice">Digite no app de treino (vale 10 minutos): <strong className="mono" style={{ fontSize: 22 }}>{code}</strong></div>}
      </section>

      <section className="card-line stack" style={{ maxWidth: 640 }}>
        <h2 className="display h3">Seus dados (LGPD)</h2>
        <div className="row">
          <a className="btn" href="/api/me" download>Baixar meus dados</a>
          <form action="/api/auth/logout" method="post"><button className="btn">Sair da conta</button></form>
        </div>
        <hr className="divider-soft" />
        <label htmlFor="del" className="small">Para apagar tudo, digite <strong>{user.handle}</strong>:</label>
        <div className="row">
          <input id="del" className="input" style={{ maxWidth: 260 }} value={confirmDel} onChange={(e) => setConfirmDel(e.target.value)} />
          <button type="button" className="btn btn-danger" disabled={confirmDel !== user.handle} onClick={async () => { await api('/api/me', { method: 'DELETE' }); location.href = '/'; }}>Apagar conta</button>
        </div>
      </section>
    </>
  );
}
