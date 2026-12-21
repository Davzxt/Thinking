import { z } from 'zod';
import { sql } from '@/lib/db';
import { assertSameOrigin, audit, body, clientIp, HttpError, json, rateLimit, route } from '@/lib/http';
import { createSession } from '@/lib/auth';
import { checkPassword } from '@/lib/password';

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const input = await body(req, z.object({ email: z.string().trim().email().max(200), password: z.string().max(200) }));
  const email = input.email.toLowerCase();
  await rateLimit(`login:ip:${clientIp(req)}`, 30, 3600);
  await rateLimit(`login:email:${email}`, 10, 900);
  const [u] = await sql<{ id: string; password_hash: string | null; banned: boolean }[]>`select id, password_hash, banned from users where email = ${email}`;
  if (!(await checkPassword(input.password, u?.password_hash ?? null)) || u.banned) throw new HttpError(401, 'E-mail ou senha incorretos');
  await createSession(u.id);
  await audit(u.id, 'login', 'password', {}, clientIp(req));
  return json({ ok: true });
});
