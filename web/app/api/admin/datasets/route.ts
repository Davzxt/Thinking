import { z } from 'zod';
import { sql } from '@/lib/db';
import { requireModerator } from '@/lib/admin';
import { assertSameOrigin, audit, body, HttpError, json, route } from '@/lib/http';
import { ALLOWED_LICENSES } from '@/lib/licenses';

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const u = await requireModerator();
  const { id, decision } = await body(req, z.object({ id: z.string().uuid(), decision: z.enum(['approved', 'private', 'rejected']) }));
  const [d] = await sql`select license_spdx, owner_id from datasets where id = ${id}`;
  if (!d) throw new HttpError(404, 'Dataset não encontrado');
  if (decision !== 'rejected' && !ALLOWED_LICENSES.some((l) => l.spdx === d.license_spdx)) throw new HttpError(400, 'Licença fora da lista permitida');
  await sql`update datasets set status = ${decision}, verified_at = current_date, verified_by = ${u.handle} where id = ${id}`;
  await audit(u.id, 'dataset_review', id, { decision });
  return json({ ok: true });
});
