import { T } from '@/lib/lingua';
import type { Metadata } from 'next';
import { sql } from '@/lib/db';

export const generateMetadata = () => ({ title: T('Licenças dos datasets') });
export const dynamic = 'force-dynamic';

export default async function Licencas() {
  const items = await sql<{ name: string; license_spdx: string; license_url: string; attribution: string; source_url: string }[]>`
    select name, license_spdx, license_url, attribution, source_url from datasets where status = 'approved' order by name`;
  return (
    <div className="wrap" style={{ paddingBottom: 72, paddingTop: 24 }}>
      <article className="prose">
        <h1 className="display h2">Licenças e atribuições</h1>
        <p>Atribuições exigidas pelos datasets liberados na Thinking. Modelos treinados com dados CC BY-SA devem manter esta atribuição.</p>
        <ul>
          {items.map((d) => (
            <li key={d.name}><strong>{d.name}</strong>: {d.attribution} (<a href={d.license_url}>{d.license_spdx}</a>, <a href={d.source_url}>fonte</a>)</li>
          ))}
        </ul>
      </article>
    </div>
  );
}
