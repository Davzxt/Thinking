import { T } from '@/lib/lingua';
import { sql } from '@/lib/db';
import { requirePageUser } from '@/lib/auth';
import { Playground } from '@/components/Playground';

export const generateMetadata = () => ({ title: T('Playground') });

export default async function PlaygroundPage({ searchParams }: { searchParams: Promise<{ arch?: string }> }) {
  const user = await requirePageUser('/app/playground');
  const { arch } = await searchParams;
  const models = await sql<{ id: string; name: string; modality: string; handle: string }[]>`
    select distinct on (a.id) a.id, a.name, a.modality, u.handle
    from architectures a join users u on u.id = a.owner_id join checkpoints c on c.arch_id = a.id and c.status = 'verified'
    where a.owner_id = ${user.id} or a.visibility = 'public' order by a.id`;
  return (
    <>
      <h1 className="page-title">Playground</h1>
      <p className="muted" style={{ margin: 0 }}>Converse e gere com qualquer modelo treinado: os seus e os públicos.</p>
      {models.length === 0 ? (
        <div className="empty">Nenhum modelo treinado ainda. <a href="/app/treinar" className="btn btn-primary btn-sm">Treinar um modelo</a></div>
      ) : (
        <Playground models={models} initial={models.find((m) => m.id === arch)?.id ?? models[0].id} />
      )}
    </>
  );
}
