import { T } from '@/lib/lingua';
import { sql } from '@/lib/db';
import { requirePageUser } from '@/lib/auth';
import { activeChallenges } from '@/lib/queries';
import { quotaLeft } from '@/lib/local';
import { TrainForm } from '@/components/TrainForm';
import type { ArchConfig } from '@/lib/arch';

export const generateMetadata = () => ({ title: T('Treinar') });

export default async function Treinar({ searchParams }: { searchParams: Promise<{ arch?: string; desafio?: string }> }) {
  const user = await requirePageUser('/app/treinar');
  const sp = await searchParams;
  const [archs, datasets, challenges, left] = await Promise.all([
    sql<{ id: string; name: string; config: ArchConfig; params: number }[]>`select id, name, config, params from architectures where owner_id = ${user.id} order by updated_at desc`,
    sql<{ slug: string; name: string; modality: string; license_spdx: string; size_label: string }[]>`
      select slug, name, modality, license_spdx, size_label from datasets where status = 'approved' or (status = 'private' and owner_id = ${user.id}) order by benchmark desc, name`,
    activeChallenges(),
    quotaLeft(user.id),
  ]);
  return (
    <>
      <h1 className="page-title">Treinar</h1>
      {archs.length === 0 ? (
        <div className="empty">Crie uma arquitetura antes de treinar. <a href="/app/lab/novo" className="btn btn-primary btn-sm">Nova arquitetura</a></div>
      ) : (
        <TrainForm
          archs={archs.map((a) => ({ ...a, params: Number(a.params) }))}
          datasets={datasets}
          challenges={challenges.map((c) => ({ id: c.id, slug: c.slug, title: c.title, dataset_slug: c.dataset_slug, max_params: Number(c.max_params) }))}
          initialArch={sp.arch}
          initialChallenge={sp.desafio}
          localSecondsLeft={left}
        />
      )}
    </>
  );
}
