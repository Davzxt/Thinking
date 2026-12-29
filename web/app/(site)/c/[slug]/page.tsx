import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { T } from '@/lib/lingua';
import { getUser } from '@/lib/auth';
import { HttpError } from '@/lib/http';
import { verCerebro, type BrainRow } from '@/lib/cerebros';
import { AbrirCriacao } from '@/components/AbrirCriacao';

export const dynamic = 'force-dynamic';
type P = { params: Promise<{ slug: string }> };

const TIPO = { cerebro: 'Cérebro', vida: 'Vida por regras', mundo: 'Mundo', llm: 'LLM' } as const;

async function buscar(slug: string): Promise<BrainRow> {
  const u = await getUser();
  try {
    return await verCerebro(slug, u?.id ?? null);
  } catch (e) {
    if (e instanceof HttpError) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const b = await buscar((await params).slug);
  const description = b.description || `${T(TIPO[b.kind])} @${b.owner_handle}. ${T('Abra, brinque e faça a sua versão.')}`;
  return { title: b.name, description, openGraph: { title: b.name, description, type: 'article' }, robots: b.visibility === 'public' ? undefined : { index: false } };
}

// Página de compartilhamento: tem o cartão para as redes e abre a criação no laboratório.
export default async function Criacao({ params }: P) {
  const b = await buscar((await params).slug);
  return (
    <div className="wrap stack" style={{ '--gap': '20px', padding: '72px clamp(20px,5vw,64px) 96px' } as React.CSSProperties}>
      <span className="pill" style={{ alignSelf: 'flex-start' }}>{TIPO[b.kind]}</span>
      <h1 className="display h2" translate="no">{b.name}</h1>
      <p className="lead">por <Link href={`/u/${b.owner_handle}`}>@{b.owner_handle}</Link></p>
      {b.description && <p translate="no" style={{ maxWidth: 640, margin: 0, whiteSpace: 'pre-wrap' }}>{b.description}</p>}
      <AbrirCriacao slug={b.slug} />
    </div>
  );
}
