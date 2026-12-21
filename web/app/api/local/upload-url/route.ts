import { z } from 'zod';
import { sql } from '@/lib/db';
import { HttpError, json, route } from '@/lib/http';
import { requireDevice } from '@/lib/local';
import { uploadUrl } from '@/lib/storage';

// URL para o app subir o checkpoint do fim de cada lease (usado na prova de treino).
export const POST = route(async (req: Request) => {
  const raw = await req.text();
  const device = await requireDevice(req, raw);
  const input = z.object({ session_id: z.string().uuid(), seq: z.number().int().min(0).max(100) }).parse(JSON.parse(raw || '{}'));
  const [s] = await sql`select id, arch_id from local_sessions where id = ${input.session_id} and device_id = ${device.id} and status = 'active'`;
  if (!s) throw new HttpError(409, 'Sessão encerrada');
  const key = `local/${s.arch_id}/${s.id}/seg-${String(input.seq).padStart(3, '0')}.safetensors`;
  return json({ key, url: await uploadUrl(key, 'application/octet-stream', 1800) });
});
