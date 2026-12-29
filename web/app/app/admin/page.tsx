import { T } from '@/lib/lingua';
import { notFound } from 'next/navigation';
import { sql } from '@/lib/db';
import { requirePageUser } from '@/lib/auth';
import { AdminPanel } from '@/components/AdminPanel';

export const generateMetadata = () => ({ title: T('Moderação') });

export default async function Admin() {
  const user = await requirePageUser('/app/admin');
  if (user.role === 'user') notFound();
  const [datasets, reports] = await Promise.all([
    sql<{ id: string; name: string; license_spdx: string; source_url: string; status: string; description: string }[]>`
      select id, name, license_spdx, source_url, status, description from datasets where status = 'review' order by created_at`,
    sql<{ id: string; target_type: string; reason: string; handle: string; context: string | null }[]>`
      select r.id, r.target_type, r.reason, u.handle,
        coalesce((select body from comments where id = r.target_id), (select name from architectures where id = r.target_id),
                 (select handle from users where id = r.target_id),
                 (select name || ' (/c/' || slug || ')' from brains where id = r.target_id), (select body from brain_comments where id = r.target_id)) as context
      from reports r join users u on u.id = r.reporter_id where r.status = 'open' order by r.created_at`,
  ]);
  return <AdminPanel datasets={datasets} reports={reports} isAdmin={user.role === 'admin'} />;
}
