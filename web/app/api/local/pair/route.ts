import { z } from 'zod';
import { sql } from '@/lib/db';
import { sha256 } from '@/lib/crypto';
import { audit, body, clientIp, HttpError, json, rateLimit, route } from '@/lib/http';

const MAX_DEVICES = 2;

export const POST = route(async (req: Request) => {
  await rateLimit(`pair:ip:${clientIp(req)}`, 20, 3600);
  const input = await body(
    req,
    z.object({
      code: z.string().transform((s) => s.replace(/[^A-Za-z0-9]/g, '').toUpperCase()),
      public_key: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
      name: z.string().trim().min(1).max(60),
      hardware: z.record(z.string(), z.unknown()).default({}),
    }),
  );
  const [pc] = await sql<{ user_id: string }[]>`
    update pair_codes set used = true where code_hash = ${sha256(input.code)} and not used and expires_at > now() returning user_id`;
  if (!pc) throw new HttpError(400, 'Código inválido ou expirado. Gere outro em Conta › Aparelhos.');
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from devices where user_id = ${pc.user_id} and not revoked`;
  if (n >= MAX_DEVICES) throw new HttpError(409, `Limite de ${MAX_DEVICES} aparelhos por conta. Remova um em Conta › Aparelhos.`);
  const [d] = await sql<{ id: string }[]>`
    insert into devices (user_id, name, public_key, hardware) values (${pc.user_id}, ${input.name}, ${input.public_key}, ${sql.json(input.hardware as never)})
    returning id`;
  await audit(pc.user_id, 'device_paired', d.id, { name: input.name }, clientIp(req));
  return json({ device_id: d.id }, 201);
});
