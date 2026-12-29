'use client';
// Chamada à API do próprio site, com erro legível.
export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { ...(init.json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(init.headers ?? {}) },
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = (data as { error?: string; details?: { path: string; message: string }[] });
    const extra = d.details?.length ? `: ${d.details.map((x) => (x.path ? `${x.path} ${x.message}` : x.message)).join('; ')}` : '';
    // Na tela de entrar, 401 é "senha errada": mostra a mensagem em vez de recarregar a página.
    if (res.status === 401 && typeof window !== 'undefined' && !path.startsWith('/api/auth/')) window.location.href = `/entrar?next=${encodeURIComponent(location.pathname)}`;
    throw new Error((d.error ?? `Erro ${res.status}`) + extra);
  }
  return data as T;
}
