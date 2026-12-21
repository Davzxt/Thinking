import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { safeEqual } from '@/lib/crypto';
import { audit, clientIp } from '@/lib/http';
import { createSession, findOrCreateUserByEmail, siteUrl } from '@/lib/auth';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const jar = await cookies();
  const expected = jar.get('gh_state')?.value ?? '';
  jar.delete('gh_state');
  const state = url.searchParams.get('state') ?? '';
  if (!expected || !safeEqual(expected, state)) return NextResponse.redirect(`${siteUrl()}/entrar?erro=github`);
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code: url.searchParams.get('code') }),
  });
  const { access_token } = (await tokenRes.json()) as { access_token?: string };
  if (!access_token) return NextResponse.redirect(`${siteUrl()}/entrar?erro=github`);
  const gh = { Authorization: `Bearer ${access_token}`, 'User-Agent': 'thinking-app', Accept: 'application/vnd.github+json' };
  const profile = (await (await fetch('https://api.github.com/user', { headers: gh })).json()) as { id: number; login: string; name?: string; avatar_url?: string };
  const emails = (await (await fetch('https://api.github.com/user/emails', { headers: gh })).json()) as { email: string; primary: boolean; verified: boolean }[];
  const email = Array.isArray(emails) ? emails.find((e) => e.primary && e.verified)?.email : undefined;
  if (!email) return NextResponse.redirect(`${siteUrl()}/entrar?erro=email`);
  const userId = await findOrCreateUserByEmail(email, { name: profile.name || profile.login, github_id: String(profile.id), avatar_url: profile.avatar_url });
  await createSession(userId);
  await audit(userId, 'login', 'github', {}, clientIp(req));
  return NextResponse.redirect(`${siteUrl()}/app`);
}
