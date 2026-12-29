import type { MetadataRoute } from 'next';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const pages = ['', '/arquiteturas', '/explorar', '/placar', '/datasets', '/precos', '/docs', '/docs/treino-local', '/termos', '/privacidade'].map((p) => ({ url: site + p }));
  const archs = await sql<{ slug: string; updated_at: Date }[]>`select slug, updated_at from architectures where visibility = 'public' order by updated_at desc limit 5000`.catch(() => []);
  const brains = await sql<{ slug: string; updated_at: Date }[]>`select slug, updated_at from brains where visibility = 'public' order by updated_at desc limit 5000`.catch(() => []);
  return [...pages, ...brains.map((b) => ({ url: `${site}/c/${b.slug}`, lastModified: b.updated_at })), ...archs.map((a) => ({ url: `${site}/m/${a.slug}`, lastModified: a.updated_at }))];
}
