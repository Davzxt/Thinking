import { z } from 'zod';
import Motor from '@/public/cerebros/motor.js';
import { sql } from '@/lib/db';
import { prontoBanco } from '@/lib/banco-cerebros';
import { getUser, requireUser } from '@/lib/auth';
import { assertSameOrigin, body, HttpError, json, rateLimit, route } from '@/lib/http';
import { conferir, lerCerebro, quadroValido } from '@/lib/cerebros';
import { conferirLLM, lerModelo, MAX_SURPRESA } from '@/lib/llm-prova';

export const maxDuration = 30;

// Ordem do placar: menor tamanho primeiro; no empate, quem chegou antes.
export const GET = route(async (req: Request) => {
  await prontoBanco();
  const p = new URL(req.url).searchParams;
  const quadro = p.get('quadro') ?? '';
  const q = quadroValido(quadro);
  const u = await getUser();
  // Abrir a solução de alguém: nos recordes de sempre, a qualquer hora; no desafio, só depois que o dia acaba.
  const ver = p.get('ver');
  if (ver) {
    if (q.dia && q.dia >= Motor.hojeUTC() && ver !== u?.handle) throw new HttpError(403, 'As soluções abrem quando o dia termina');
    const [r] = await sql`select r.data, r.size, us.handle from brain_records r join users us on us.id = r.user_id where r.board = ${quadro} and us.handle = ${ver} and not us.banned`;
    if (!r) throw new HttpError(404, 'Recorde não encontrado');
    return json({ ...r, mundo: q.mundo });
  }
  const [linhas, eu, [t]] = await Promise.all([
    sql`select us.handle, us.name, r.size, r.neurons, r.links, r.score, r.created_at from brain_records r join users us on us.id = r.user_id
      where r.board = ${quadro} and not us.banned order by r.size, r.created_at limit 50`,
    u ? sql`select r.size, r.neurons, r.links, r.score, (select count(*)::int + 1 from brain_records o join users ou on ou.id = o.user_id and not ou.banned
        where o.board = r.board and (o.size < r.size or (o.size = r.size and o.created_at < r.created_at))) as posicao
      from brain_records r where r.board = ${quadro} and r.user_id = ${u.id}` : Promise.resolve([]),
    sql<{ n: number }[]>`select count(*)::int as n from brain_records where board = ${quadro}`,
  ]);
  return json({ quadro, linhas, eu: eu[0] ?? null, total: t.n });
});

export const POST = route(async (req: Request) => {
  await prontoBanco();
  assertSameOrigin(req);
  const u = await requireUser();
  await rateLimit(`brain:record:${u.id}`, 60, 3600);
  const i = await body(req, z.object({ quadro: z.string().max(40), cerebro: z.unknown() }));
  const q = quadroValido(i.quadro);
  if (q.tipo === 'llm') { // placar de LLMs: menor surpresa no texto secreto; no empate, quem chegou antes
    const m = lerModelo(i.cerebro), bpc = await conferirLLM(m, q.mundo as never);
    if (bpc > MAX_SURPRESA) return json({ aceito: false, nota: bpc, minimo: MAX_SURPRESA, llm: true });
    const tam = Math.round(bpc * 1000), [ant] = await sql<{ size: number }[]>`select size from brain_records where board = ${i.quadro} and user_id = ${u.id}`;
    await sql`insert into brain_records (board, user_id, data, size, neurons, links, score) values (${i.quadro}, ${u.id}, ${sql.json({ cfg: m.cfg, pesos: m.pesos, passos: m.passos } as never)}, ${tam}, ${m.cfg.camadas.length}, ${m.nPesos}, ${bpc})
      on conflict (board, user_id) do update set data = excluded.data, size = excluded.size, neurons = excluded.neurons, links = excluded.links, score = excluded.score, created_at = now() where excluded.size < brain_records.size`;
    return json({ aceito: true, nota: bpc, melhorou: !ant || tam < ant.size, llm: true });
  }
  if (q.dia && q.dia !== Motor.hojeUTC()) throw new HttpError(409, 'Esse desafio já terminou. Atualize a página para ver o de hoje.');
  const c = lerCerebro(i.cerebro);
  const proibido = q.op ? Motor.podeNoDesafio(c.g, q.op) : '';
  if (proibido) throw new HttpError(400, proibido);
  const nota = conferir(c.g, q.mundo, i.quadro, q.op);
  const minimo = Motor.minimo(q.mundo);
  if (nota < minimo) return json({ aceito: false, nota, minimo });
  const [ant] = await sql<{ size: number }[]>`select size from brain_records where board = ${i.quadro} and user_id = ${u.id}`;
  await sql`insert into brain_records (board, user_id, data, size, neurons, links, score)
    values (${i.quadro}, ${u.id}, ${sql.json(c.g as never)}, ${c.size}, ${c.neurons}, ${c.links}, ${nota})
    on conflict (board, user_id) do update set data = excluded.data, size = excluded.size, neurons = excluded.neurons, links = excluded.links, score = excluded.score, created_at = now()
    where excluded.size < brain_records.size`;
  return json({ aceito: true, nota, tamanho: c.size, melhorou: !ant || c.size < ant.size });
});
