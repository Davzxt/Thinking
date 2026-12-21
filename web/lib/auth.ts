import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { sql } from './db';
import { randomToken, sha256 } from './crypto';
import { HttpError, slugify } from './http';

export const SESSION_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-thinking' : 'thinking';
const SESSION_DAYS = 30;

export type User = {
  id: string;
  email: string;
  handle: string;
  name: string;
  bio: string;
  avatar_url: string | null;
  role: 'user' | 'moderator' | 'admin';
  plan: 'free' | 'pro' | 'team' | 'school';
  reputation: number;
  banned: boolean;
};

export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [u] = await sql<User[]>`
    select u.id, u.email, u.handle, u.name, u.bio, u.avatar_url, u.role, u.plan, u.reputation, u.banned
    from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${sha256(token)} and s.expires_at > now()`;
  if (!u || u.banned) return null;
  return u;
});

export async function requireUser(): Promise<User> {
  const u = await getUser();
  if (!u) throw new HttpError(401, 'Entre na sua conta para continuar');
  return u;
}

export async function requirePageUser(next = '/app'): Promise<User> {
  const u = await getUser();
  if (!u) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return u;
}

export async function createSession(userId: string) {
  const token = randomToken();
  const h = await headers();
  await sql`
    insert into sessions (token_hash, user_id, expires_at, user_agent, ip)
    values (${sha256(token)}, ${userId}, now() + make_interval(days => ${SESSION_DAYS}),
            ${(h.get('user-agent') ?? '').slice(0, 300)}, ${(h.get('x-forwarded-for') ?? '').split(',')[0] || null})`;
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await sql`delete from sessions where token_hash = ${sha256(token)}`;
  jar.delete(SESSION_COOKIE);
}

async function uniqueHandle(base: string) {
  const root = slugify(base).replace(/-/g, '').slice(0, 20) || 'pessoa';
  for (let i = 0; i < 20; i++) {
    const h = i === 0 ? root : `${root}${Math.floor(Math.random() * 9000 + 1000)}`;
    const [x] = await sql`select 1 from users where handle = ${h}`;
    if (!x) return h;
  }
  return `${root}${randomToken(4).toLowerCase().replace(/[^a-z0-9]/g, '')}`;
}

export async function findOrCreateUserByEmail(email: string, extra: { name?: string; github_id?: string; avatar_url?: string } = {}) {
  email = email.trim().toLowerCase();
  const [existing] = await sql<{ id: string }[]>`select id from users where email = ${email}`;
  if (existing) {
    // Como o e-mail da senha não é confirmado, alguém poderia ter criado a conta antes do dono.
    // Quando o dono verdadeiro entra pelo GitHub, a senha antiga e as sessões abertas são apagadas.
    const [claimed] = await sql`update users set password_hash = null where id = ${existing.id} and github_id is null and password_hash is not null returning 1`;
    if (claimed) await sql`delete from sessions where user_id = ${existing.id}`;
    if (extra.github_id) await sql`update users set github_id = coalesce(github_id, ${extra.github_id}), avatar_url = coalesce(avatar_url, ${extra.avatar_url ?? null}) where id = ${existing.id}`;
    return existing.id;
  }
  const handle = await uniqueHandle(extra.name || email.split('@')[0]);
  const [u] = await sql<{ id: string }[]>`
    insert into users (email, handle, name, github_id, avatar_url)
    values (${email}, ${handle}, ${extra.name ?? ''}, ${extra.github_id ?? null}, ${extra.avatar_url ?? null})
    returning id`;
  return u.id;
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}

