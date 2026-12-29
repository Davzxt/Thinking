import { getUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { prontoBanco } from '@/lib/banco-cerebros';
import { json, route } from '@/lib/http';

// Quem está usando, com a sequência de dias no desafio (para o topo da página). Sem conta: { eu: null }.
export const GET = route(async () => {
  await prontoBanco();
  const u = await getUser();
  if (!u) return json({ eu: null });
  const dias = await sql<{ d: string }[]>`select substr(board, 5) as d from brain_records where user_id = ${u.id} and board like 'dia:%' order by board desc limit 400`;
  const tem = new Set(dias.map((x) => x.d));
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  let t = Date.now();
  if (!tem.has(iso(t))) t -= 864e5; // hoje ainda dá tempo: a sequência só quebra amanhã
  let sequencia = 0;
  while (tem.has(iso(t))) { sequencia++; t -= 864e5; }
  const [n] = await sql`select (select count(*)::int from brains where owner_id = ${u.id}) as criacoes, (select count(*)::int from brain_records where user_id = ${u.id}) as recordes`;
  return json({ eu: { handle: u.handle, nome: u.name || u.handle, reputacao: u.reputation, sequencia, ...n } });
});
