import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { sha256 } from '@/lib/crypto';
import { assertSameOrigin, json, rateLimit, route } from '@/lib/http';
import { randomInt } from 'node:crypto';

// Gera o código que a pessoa digita no app de treino para ligar o aparelho à conta.
export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const u = await requireUser();
  await rateLimit(`pair:${u.id}`, 10, 3600);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('');
  await sql`insert into pair_codes (code_hash, user_id, expires_at) values (${sha256(code)}, ${u.id}, now() + interval '10 minutes')`;
  return json({ code: `${code.slice(0, 4)}-${code.slice(4)}`, expires_in: 600 });
});
