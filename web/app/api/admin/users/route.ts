import { z } from 'zod';
import { sql } from '@/lib/db';
import { requireModerator } from '@/lib/admin';
import { assertSameOrigin, audit, body, HttpError, json, route } from '@/lib/http';

// Só admin muda plano e cota (enquanto os pagamentos não chegam).
export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const u = await requireModerator();
  if (u.role !== 'admin') throw new HttpError(403, 'Só administradores');
  const i = await body(req, z.object({ handle: z.string().max(24), plan: z.enum(['free', 'pro', 'team', 'school']) }));
  const r = await sql`update users set plan = ${i.plan} where handle = ${i.handle} returning id`;
  if (!r.length) throw new HttpError(404, 'Pessoa não encontrada');
  await audit(u.id, 'plan_change', r[0].id, { plan: i.plan });
  return json({ ok: true });
});
