import { requirePageUser } from '@/lib/auth';
import { JobLive } from '@/components/JobLive';

export const metadata = { title: 'Treino' };

export default async function Treino({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePageUser(`/app/treinos/${id}`);
  return <JobLive id={id} />;
}
