import { z } from 'zod';
import { sql } from '@/lib/db';
import { assertSameOrigin, audit, body, clientIp, HttpError, json, rateLimit, route } from '@/lib/http';
import { createSession, findOrCreateUserByEmail } from '@/lib/auth';
import { hashPassword } from '@/lib/password';

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const input = await body(req, z.object({ email: z.string().trim().email().max(200), name: z.string().trim().max(60).default(''), password: z.string().min(8).max(200) }));
  const email = input.email.toLowerCase();
  const [taken] = await sql`select 1 from users where email = ${email}`;
  if (taken) throw new HttpError(409, 'Já existe uma conta com esse e-mail. Use “Entrar”.');
  // Poucas contas por IP: cada conta tem a própria hora de treino por dia.
  await rateLimit(`signup:${clientIp(req)}`, 3, 86400);
  const id = await findOrCreateUserByEmail(email, { name: input.name });
  await sql`update users set password_hash = ${await hashPassword(input.password)} where id = ${id}`;
  await createSession(id);
  await audit(id, 'signup', 'password', {}, clientIp(req));
  return json({ ok: true }, 201);
});
