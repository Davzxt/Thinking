import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { json, route } from '@/lib/http';
import { quotaLeft } from '@/lib/local';
import { DAILY_LOCAL_SECONDS } from '@/lib/quota';

export const GET = route(async () => {
  const u = await requireUser();
  const left = await quotaLeft(u.id);
  const devices = await sql`select id, name, hardware, created_at, last_seen from devices where user_id = ${u.id} and not revoked order by created_at`;
  return json({ seconds_left: left, seconds_total: DAILY_LOCAL_SECONDS, devices });
});
