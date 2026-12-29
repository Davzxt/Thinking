import { z } from 'zod';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { assertSameOrigin, body, json, rateLimit, route } from '@/lib/http';

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const u = await requireUser();
  await rateLimit(`report:${u.id}`, 20, 3600);
  const r = await body(
    req,
    z.object({ target_type: z.enum(['architecture', 'comment', 'user', 'dataset', 'brain', 'brain_comment']), target_id: z.string().uuid(), reason: z.string().trim().min(3).max(1000) }),
  );
  await sql`insert into reports (reporter_id, target_type, target_id, reason) values (${u.id}, ${r.target_type}, ${r.target_id}, ${r.reason})`;
  return json({ ok: true }, 201);
});
