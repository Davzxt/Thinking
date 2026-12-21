import { requireUser } from './auth';
import { HttpError } from './http';

export async function requireModerator() {
  const u = await requireUser();
  if (u.role === 'user') throw new HttpError(403, 'Sem permissão');
  return u;
}
