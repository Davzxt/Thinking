// Dados iniciais: conta oficial, catálogo de datasets, modelos de partida e desafios.
// Datasets com status 'review' só entram no treino depois que um admin confere a licença em /app/admin.
import postgres from 'postgres';
import { TEMPLATES, archConfigSchema, estimate } from '../lib/arch.ts';

const sql = postgres(process.env.DATABASE_URL ?? 'postgres://thinking:thinking@127.0.0.1:5432/thinking', { max: 1, onnotice: () => {} });

const datasets = [
  { slug: 'wikipedia-pt', name: 'Wikipedia em português', modality: 'text', status: 'approved', verified: true,
    description: 'Artigos da Wikipedia em português, limpos. É o mesmo tipo de texto em que o modelo do David foi treinado.',
    license_spdx: 'CC-BY-SA-4.0', license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source_url: 'https://dumps.wikimedia.org/ptwiki/', attribution: 'Colaboradores da Wikipedia, CC BY-SA 4.0', size_label: '~1,1 GB de texto', languages: ['pt'] },
  { slug: 'wikipedia-en', name: 'Wikipedia em inglês (amostra)', modality: 'text', status: 'approved', verified: true,
    description: 'Amostra de artigos da Wikipedia em inglês, para modelos bilíngues.',
    license_spdx: 'CC-BY-SA-4.0', license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source_url: 'https://dumps.wikimedia.org/enwiki/', attribution: 'Colaboradores da Wikipedia, CC BY-SA 4.0', size_label: '~2 GB de texto', languages: ['en'] },
  { slug: 'fineweb-2-pt', name: 'FineWeb-2 (português)', modality: 'text', status: 'review', verified: false,
    description: 'Páginas da web filtradas por qualidade, parte em português do FineWeb-2.',
    license_spdx: 'ODC-By-1.0', license_url: 'https://opendatacommons.org/licenses/by/1-0/',
    source_url: 'https://huggingface.co/datasets/HuggingFaceFW/fineweb-2', attribution: 'Hugging Face, ODC-By 1.0 (sujeito aos termos do Common Crawl)', size_label: 'vários GB', languages: ['pt'] },
  { slug: 'common-corpus', name: 'Common Corpus', modality: 'text', status: 'review', verified: false,
    description: 'Textos em domínio público e com licenças abertas reunidos pela Pleias, em vários idiomas.',
    license_spdx: 'public-domain', license_url: 'https://huggingface.co/datasets/PleIAs/common_corpus',
    source_url: 'https://huggingface.co/datasets/PleIAs/common_corpus', attribution: 'Pleias e fontes originais (conferir licença por subconjunto)', size_label: 'trilhões de tokens', languages: ['pt', 'en', 'fr', 'es'] },
  { slug: 'common-voice-pt', name: 'Mozilla Common Voice (português)', modality: 'audio', status: 'review', verified: false,
    description: 'Gravações de voz doadas por voluntários, com transcrição.',
    license_spdx: 'CC0-1.0', license_url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    source_url: 'https://commonvoice.mozilla.org/pt/datasets', attribution: 'Mozilla Common Voice, CC0', size_label: '~200 h', languages: ['pt'] },
  { slug: 'librispeech', name: 'LibriSpeech', modality: 'audio', status: 'review', verified: false,
    description: 'Audiolivros em inglês do LibriVox, alinhados com o texto.',
    license_spdx: 'CC-BY-4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/',
    source_url: 'https://www.openslr.org/12', attribution: 'Panayotov et al., LibriSpeech, CC BY 4.0', size_label: '1000 h', languages: ['en'] },
  { slug: 'pd12m', name: 'Public Domain 12M', modality: 'image', status: 'review', verified: false,
    description: '12 milhões de imagens em domínio público com legendas.',
    license_spdx: 'public-domain', license_url: 'https://huggingface.co/datasets/Spawning/PD12M',
    source_url: 'https://huggingface.co/datasets/Spawning/PD12M', attribution: 'Spawning, PD12M', size_label: '12 M imagens', languages: ['en'] },
  { slug: 'commons-video-cc0', name: 'Vídeos CC0 do Wikimedia Commons', modality: 'video', status: 'review', verified: false,
    description: 'Clipes curtos do Wikimedia Commons marcados como CC0 ou domínio público, reduzidos para 32×32.',
    license_spdx: 'CC0-1.0', license_url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    source_url: 'https://commons.wikimedia.org/wiki/Category:Videos', attribution: 'Autores no Wikimedia Commons', size_label: 'a definir', languages: [] },
];

const templates = TEMPLATES.map((t) => {
  const config = archConfigSchema.parse(t.config);
  return { ...t, config, params: estimate(config).params };
});

const [official] = await sql`
  insert into users (email, handle, name, bio, role, plan)
  values ('oficial@thinking.local', 'thinking', 'Thinking', 'Modelos de partida oficiais da plataforma.', 'admin', 'team')
  on conflict (email) do update set name = excluded.name returning id`;

for (const d of datasets) {
  await sql`
    insert into datasets (slug, name, modality, description, license_spdx, license_url, source_url, attribution, size_label, languages, status, verified_at, verified_by)
    values (${d.slug}, ${d.name}, ${d.modality}, ${d.description}, ${d.license_spdx}, ${d.license_url}, ${d.source_url}, ${d.attribution},
            ${d.size_label}, ${d.languages}, ${d.status}, ${d.verified ? sql`current_date` : null}, ${d.verified ? 'equipe Thinking' : null})
    on conflict (slug) do nothing`;
}

for (const t of templates) {
  await sql`
    insert into architectures (slug, owner_id, name, description, modality, config, params, visibility)
    values (${t.slug}, ${official.id}, ${t.name}, ${t.description}, ${t.config.modality}, ${sql.json(t.config)}, ${t.params}, 'public')
    on conflict (slug) do nothing`;
  await sql`
    insert into architecture_versions (arch_id, version, config, note)
    select id, 1, config, 'Modelo de partida' from architectures where slug = ${t.slug}
    on conflict do nothing`;
}
// Datasets de referência do placar (o teste deles é sempre o mesmo para todo mundo).
await sql`update datasets set benchmark = true where slug = 'wikipedia-pt'`;

const now = new Date();
const week = new Date(now.getTime() + 7 * 86400e3);
await sql`
  insert into challenges (slug, title, description, modality, dataset_slug, max_params, prize, starts_at, ends_at) values
  ('menor-bpc-5m', 'Menor BPC com até 5 M de parâmetros', 'Treine na Wikipedia em português com no máximo 5 milhões de parâmetros. Vence o menor BPC no teste escondido.', 'text', 'wikipedia-pt', 5000000, 'Destaque no placar', ${now}, ${week}),
  ('bilingue-10m', 'Melhor modelo bilíngue até 10 M', 'Some o BPC em português e em inglês. Vence a menor soma.', 'text', 'wikipedia-en', 10000000, 'Destaque no placar', ${now}, ${new Date(now.getTime() + 21 * 86400e3)})
  on conflict (slug) do nothing`;

console.log('Dados iniciais inseridos.');
await sql.end();
