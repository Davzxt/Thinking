import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { randomToken } from '@/lib/crypto';
import { siteUrl } from '@/lib/auth';

export async function GET() {
  const id = process.env.GITHUB_CLIENT_ID;
  if (!id) return NextResponse.redirect(`${siteUrl()}/entrar?erro=github`);
  const state = randomToken(16);
  (await cookies()).set('gh_state', state, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 600, path: '/' });
  const u = new URL('https://github.com/login/oauth/authorize');
  u.searchParams.set('client_id', id);
  u.searchParams.set('redirect_uri', `${siteUrl()}/api/auth/github/callback`);
  u.searchParams.set('scope', 'read:user user:email');
  u.searchParams.set('state', state);
  return NextResponse.redirect(u.toString());
}
