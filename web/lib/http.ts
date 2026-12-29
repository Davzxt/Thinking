import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sql } from './db';

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export function json(data: unknown, init?: number | ResponseInit) {
  return NextResponse.json(data, typeof init === 'number' ? { status: init } : init);
}

// Envolve uma rota: transforma erros em respostas JSON padronizadas.
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, details: e.details }, e.status);
      if (e instanceof z.ZodError)
        return json({ error: 'Dados inválidos', details: e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) }, 400);
      console.error(e);
      return json({ error: 'Erro interno' }, 500);
    }
  };
}

export async function body<T extends z.ZodTypeAny>(req: Request, schema: T): Promise<z.output<T>> {
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > 1_000_000) throw new HttpError(413, 'Corpo grande demais');
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, 'JSON inválido');
  }
  return schema.parse(raw);
}

// Proteção contra CSRF em rotas com cookie: o Origin precisa ser o próprio site.
export function assertSameOrigin(req: Request) {
  if (req.method === 'GET' || req.method === 'HEAD') return;
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!origin || !host) throw new HttpError(403, 'Origem ausente');
  if (new URL(origin).host !== host) throw new HttpError(403, 'Origem não permitida');
}

export function clientIp(req: Request) {
  return (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'local';
}

// Limite de taxa com janela fixa, guardado no Postgres (funciona em serverless).
export async function rateLimit(key: string, max: number, windowSec: number) {
  const [row] = await sql<{ count: number }[]>`
    insert into rate_limits (key, window_start, count) values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when rate_limits.window_start < now() - make_interval(secs => ${windowSec}) then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSec}) then now() else rate_limits.window_start end
    returning count`;
  if (row.count > max) throw new HttpError(429, key.startsWith('signup:') ? 'Já foram criadas 3 contas desta internet hoje. Use "Já tenho conta" ou tente amanhã.' : 'Muitas tentativas. Espere um pouco e tente de novo.');
}

export async function audit(actorId: string | null, action: string, target: string | null, data: object = {}, ip?: string) {
  await sql`insert into audit_log (actor_id, action, target, data, ip) values (${actorId}, ${action}, ${target}, ${sql.json(data as never)}, ${ip ?? null})`;
}

export function slugify(s: string) {
  return (
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'modelo'
  );
}
