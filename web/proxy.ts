import { NextResponse, type NextRequest } from 'next/server';

// Checagem otimista: sem cookie de sessão, /app manda para a tela de entrar.
// A autorização de verdade acontece em cada página e rota da API.
export function proxy(req: NextRequest) {
  const name = process.env.NODE_ENV === 'production' ? '__Host-thinking' : 'thinking';
  if (!req.cookies.get(name)) {
    const url = req.nextUrl.clone();
    url.pathname = '/entrar';
    url.search = `?next=${encodeURIComponent(req.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/app/:path*'] };
