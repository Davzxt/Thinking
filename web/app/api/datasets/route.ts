import { z } from 'zod';
import { sql } from '@/lib/db';
import { getUser, requireUser } from '@/lib/auth';
import { assertSameOrigin, body, HttpError, json, rateLimit, route, slugify } from '@/lib/http';
import { MODALITIES } from '@/lib/arch';
import { ALLOWED_LICENSES } from '@/lib/licenses';
import { uploadUrl } from '@/lib/storage';
import { randomToken } from '@/lib/crypto';

export const GET = route(async () => {
  const u = await getUser();
  const items = await sql`
    select slug, name, modality, description, license_spdx, license_url, source_url, attribution, size_label, languages, verified_at, status
    from datasets where status = 'approved' or (owner_id = ${u?.id ?? null} and status in ('private','review'))
    order by owner_id nulls first, modality, name`;
  return json({ items });
});

// Upload de dataset próprio: a pessoa declara a licença; o arquivo fica em quarentena até a checagem.
export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const u = await requireUser();
  await rateLimit(`dataset:${u.id}`, 10, 86400);
  const input = await body(
    req,
    z.object({
      name: z.string().trim().min(3).max(80),
      modality: z.enum(MODALITIES),
      description: z.string().trim().min(10).max(2000),
      license_spdx: z.string(),
      source_url: z.string().url().max(500),
      attribution: z.string().max(500).default(''),
      rights_confirmed: z.literal(true),
    }),
  );
  const lic = ALLOWED_LICENSES.find((l) => l.spdx === input.license_spdx);
  if (!lic) throw new HttpError(400, 'Essa licença não permite uso comercial. A Thinking só aceita licenças da lista.');
  const slug = `${slugify(input.name)}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
  await sql`
    insert into datasets (slug, name, modality, description, license_spdx, license_url, source_url, attribution, status, owner_id, storage_prefix)
    values (${slug}, ${input.name}, ${input.modality}, ${input.description}, ${lic.spdx}, ${lic.url}, ${input.source_url}, ${input.attribution},
            'review', ${u.id}, ${'quarantine/' + slug + '/'})`;
  return json({ slug, upload: { url: await uploadUrl(`quarantine/${slug}/raw`, 'application/octet-stream', 3600), max_bytes: 2_000_000_000 } }, 201);
});
