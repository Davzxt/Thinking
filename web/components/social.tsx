'use client';
import { local, T } from '@/lib/lingua';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { Icon } from './Icon';

export function StarButton({ archId, starred: initial, count: initialCount, loggedIn }: { archId: string; starred: boolean; count: number; loggedIn: boolean }) {
  const [starred, setStarred] = useState(initial);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn btn-sm"
      aria-pressed={starred}
      disabled={busy}
      onClick={async () => {
        if (!loggedIn) return (location.href = `/entrar?next=${location.pathname}`);
        setBusy(true);
        try {
          await api(`/api/archs/${archId}/star`, { method: starred ? 'DELETE' : 'POST' });
          setCount((c) => c + (starred ? -1 : 1));
          setStarred(!starred);
        } finally {
          setBusy(false);
        }
      }}
    >
      <span style={{ color: starred ? 'var(--cobalt)' : undefined }}><Icon name="star" size={18} /></span>
      {starred ? 'Com estrela' : 'Dar estrela'} · {count}
    </button>
  );
}

export function ForkButton({ archId, loggedIn, label = 'Fazer fork' }: { archId: string; loggedIn: boolean; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <>
      <button
        className="btn btn-primary btn-sm"
        disabled={busy}
        onClick={async () => {
          if (!loggedIn) return (location.href = `/entrar?next=${location.pathname}`);
          setBusy(true);
          try {
            const r = await api<{ id: string }>(`/api/archs/${archId}/fork`, { method: 'POST' });
            router.push(`/app/lab/${r.id}`);
          } catch (e) {
            setErr((e as Error).message);
            setBusy(false);
          }
        }}
      >
        <Icon name="fork" size={18} /> {busy ? 'Copiando…' : label}
      </button>
      {err && <span className="error">{err}</span>}
    </>
  );
}

export function FollowButton({ handle, following: initial, loggedIn }: { handle: string; following: boolean; loggedIn: boolean }) {
  const [following, setFollowing] = useState(initial);
  return (
    <button
      className={following ? 'btn btn-sm' : 'btn btn-primary btn-sm'}
      onClick={async () => {
        if (!loggedIn) return (location.href = `/entrar?next=${location.pathname}`);
        await api(`/api/follow/${handle}`, { method: following ? 'DELETE' : 'POST' });
        setFollowing(!following);
      }}
    >
      {following ? 'Seguindo' : 'Seguir'}
    </button>
  );
}

type C = { id: string; body: string; created_at: string; handle: string; name: string };

export function Comments({ archId, initial, loggedIn }: { archId: string; initial: C[]; loggedIn: boolean }) {
  const [items, setItems] = useState(initial);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="stack">
      {items.length === 0 && <p className="muted">Nenhum comentário ainda.</p>}
      {items.map((c) => (
        <div key={c.id} className="card-line stack" style={{ '--gap': '6px' } as React.CSSProperties}>
          <div className="row small">
            <a href={`/u/${c.handle}`}><strong>{c.name || c.handle}</strong></a>
            <span className="muted">@{c.handle} · {new Date(c.created_at).toLocaleDateString(local())}</span>
            <ReportLink type="comment" id={c.id} loggedIn={loggedIn} />
          </div>
          <p translate="no" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{c.body}</p>
        </div>
      ))}
      {loggedIn ? (
        <form
          className="stack"
          style={{ '--gap': '8px' } as React.CSSProperties}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim()) return;
            setBusy(true);
            setErr('');
            try {
              const c = await api<C>(`/api/archs/${archId}/comments`, { method: 'POST', json: { text } });
              setItems((x) => [...x, c]);
              setText('');
            } catch (e) {
              setErr((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label htmlFor="novo-comentario" className="label">Comentar</label>
          <textarea id="novo-comentario" className="textarea" value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} placeholder="Sugestões, perguntas, resultados…" />
          {err && <span className="error">{err}</span>}
          <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} disabled={busy}>Publicar comentário</button>
        </form>
      ) : (
        <a href={`/entrar`} className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>Entre para comentar</a>
      )}
    </div>
  );
}

export function ReportLink({ type, id, loggedIn }: { type: 'architecture' | 'comment' | 'user'; id: string; loggedIn: boolean }) {
  const [done, setDone] = useState(false);
  if (!loggedIn) return null;
  if (done) return <span className="small muted">Denúncia enviada</span>;
  return (
    <button
      className="small"
      style={{ background: 'none', border: 0, color: 'var(--ink-3)', cursor: 'pointer', textDecoration: 'underline', padding: 0, minHeight: 24 }}
      onClick={async () => {
        const reason = prompt(T('O que há de errado? (a equipe vai revisar)'));
        if (!reason) return;
        await api('/api/reports', { method: 'POST', json: { target_type: type, target_id: id, reason } });
        setDone(true);
      }}
    >
      Denunciar
    </button>
  );
}
