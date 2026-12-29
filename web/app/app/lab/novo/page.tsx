import { T } from '@/lib/lingua';
import { requirePageUser } from '@/lib/auth';
import { TEMPLATES, type ArchConfig } from '@/lib/arch';
import { ArchEditor } from '@/components/ArchEditor';

export const generateMetadata = () => ({ title: T('Nova arquitetura') });

const BLANK: ArchConfig = {
  version: 1, modality: 'text', tokenizer: 'bytes', dim: 128, context: 256, norm: 'rms', tieOutput: true, dropout: 0,
  blocks: [{ type: 'repeat', times: 2, body: [{ type: 'attention', heads: 4, window: 0, rope: true }, { type: 'mlp', mult: 4, activation: 'swiglu' }] }],
};

export default async function Novo({ searchParams }: { searchParams: Promise<{ modelo?: string }> }) {
  await requirePageUser('/app/lab/novo');
  const { modelo } = await searchParams;
  const t = TEMPLATES.find((x) => x.slug === modelo);
  return (
    <ArchEditor
      initial={structuredClone(t?.config ?? BLANK)}
      initialName={t ? `Meu ${t.name}` : 'minha-arquitetura'}
      initialDescription={t ? `Baseada em ${t.name}.` : ''}
      initialVisibility="private"
    />
  );
}
