'use client';
import { useEffect } from 'react';

export function AbrirCriacao({ slug }: { slug: string }) {
  const url = `/cerebros#criacao-${slug}`;
  useEffect(() => window.location.replace(url), [url]);
  return <a className="btn btn-primary btn-lg" style={{ alignSelf: 'flex-start' }} href={url}>Abrir no laboratório</a>;
}
