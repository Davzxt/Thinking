import { T } from '@/lib/lingua';
import { requirePageUser } from '@/lib/auth';
import { getOwnArch } from '@/lib/archs';
import { ArchEditor } from '@/components/ArchEditor';
import { notFound } from 'next/navigation';

export const generateMetadata = () => ({ title: T('Editor') });

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageUser(`/app/lab/${id}`);
  const a = await getOwnArch(id, user.id).catch(() => null);
  if (!a) notFound();
  return (
    <ArchEditor
      key={`${a.id}-${a.version}`}
      id={a.id}
      version={a.version}
      initial={a.config}
      initialName={a.name}
      initialDescription={a.description}
      initialVisibility={a.visibility}
    />
  );
}
