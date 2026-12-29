import { T } from '@/lib/lingua';
import { sql } from '@/lib/db';
import { requirePageUser } from '@/lib/auth';
import { quotaLeft } from '@/lib/local';
import { AccountPanel } from '@/components/AccountPanel';

export const generateMetadata = () => ({ title: T('Conta') });

export default async function Conta() {
  const user = await requirePageUser('/app/conta');
  const [devices, left] = await Promise.all([
    sql<{ id: string; name: string; created_at: Date; last_seen: Date | null }[]>`
      select id, name, created_at, last_seen from devices where user_id = ${user.id} and not revoked order by created_at`,
    quotaLeft(user.id),
  ]);
  return (
    <AccountPanel
      user={{ handle: user.handle, name: user.name, bio: user.bio, email: user.email, plan: user.plan }}
      devices={devices.map((d) => ({ id: d.id, name: d.name, lastSeen: d.last_seen?.toISOString() ?? null }))}
      localSecondsLeft={left}
    />
  );
}
