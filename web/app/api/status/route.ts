import { sql } from '@/lib/db';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const workers = await sql`
      select name, (last_seen > now() - interval '2 minutes') as online
      from workers where enabled order by priority desc, name`;
    const [q] = await sql<{ queued: number; running: number; oldest_wait_s: number | null }[]>`
      select count(*) filter (where status = 'queued')::int as queued,
             count(*) filter (where status = 'running')::int as running,
             extract(epoch from now() - min(created_at) filter (where status = 'queued'))::int as oldest_wait_s
      from jobs where status in ('queued','running')`;
    return json({ ok: true, db: true, workers, queue: q });
  } catch {
    return json({ ok: false, db: false }, 503);
  }
}
