// Cérebros: tudo que chega do navegador é validado e conferido aqui. As fórmulas são lidas pelo
// analisador do motor (nunca eval) e a prova tem limite de peças e de tempo.
import { createHmac } from 'node:crypto';
import Motor, { type Grafo, type Opcoes } from '@/public/cerebros/motor.js';
import Vida from '@/public/cerebros/vida.js';
import { sql } from './db';
import { secret, randomToken } from './crypto';
import { HttpError, slugify } from './http';
import { conferirLLM, ehConjunto, lerModelo } from './llm-prova';

export const TIPOS = ['cerebro', 'vida', 'mundo', 'llm'] as const;
export type Tipo = (typeof TIPOS)[number];
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type BrainRow = {
  id: string; slug: string; owner_id: string; owner_handle: string; owner_name: string; kind: Tipo; world: string; name: string;
  description: string; data: Record<string, unknown>; size: number; neurons: number; links: number; score: number | null;
  visibility: 'private' | 'public'; remixable: boolean; forked_from: string | null; parent_slug: string | null; parent_name: string | null;
  parent_handle: string | null; likes_count: number; remixes_count: number; comments_count: number; liked: boolean; created_at: string; updated_at: string;
};

const LIMITE = { pecas: 60, ligacoes: 600 };
const tentar = <T>(f: () => T): T => {
  try { return f(); } catch (e) { throw new HttpError(400, (e as Error).message); }
};

// Casos da prova: derivados de um segredo do servidor, para ninguém treinar em cima deles.
function casosSecretos(quadro: string, mundo: string) {
  if (mundo === 'luzes') return Motor.TESTE.luzes;
  const h = createHmac('sha512', secret('GATEWAY_SECRET')).update('prova-cerebros:' + quadro).digest();
  return Array.from({ length: 30 }, (_, i) => 100_000 + h.readUInt16BE((i * 2) % 62) * 8 + i);
}

export function conferir(g: Grafo, mundo: string, quadro: string, op?: Opcoes | null) {
  return tentar(() => {
    const net = Motor.build(g);
    return Motor.evalP(net, Motor.params(g), mundo, casosSecretos(quadro, mundo), op, Date.now() + 6000).score;
  });
}

export function lerCerebro(raw: unknown) {
  return tentar(() => {
    const g = Motor.limpa(raw, LIMITE.pecas, LIMITE.ligacoes);
    return { g, size: Motor.tamanho(g), neurons: g.nodes.filter((n) => n.k === 'n').length, links: g.edges.length };
  });
}

export async function lerCriacao(tipo: Tipo, mundo: string, raw: unknown) {
  const d = (raw ?? {}) as Record<string, unknown>;
  if (tipo === 'llm') {
    if (!ehConjunto(d.ds)) throw new HttpError(400, 'Conjunto de dados desconhecido');
    const m = lerModelo(d.modelo), amostra = String(d.amostra ?? '').slice(0, 500);
    return { data: { ds: d.ds, modelo: { cfg: m.cfg, pesos: m.pesos, passos: m.passos }, amostra } as object, world: d.ds, size: m.nPesos, neurons: m.cfg.camadas.length, links: m.passos, score: await conferirLLM(m, d.ds) };
  }
  if (tipo === 'vida') return { data: tentar(() => Vida.limpa(d)) as object, world: '', size: 0, neurons: 0, links: 0, score: null };
  if (tipo === 'mundo') return { data: tentar(() => Motor.limpaMapa(d)) as object, world: 'criado', size: 0, neurons: 0, links: 0, score: null };
  if (!Object.hasOwn(Motor.MUNDOS, mundo)) throw new HttpError(400, 'Esse mundo não existe');
  const c = lerCerebro(d.g);
  const mapa = mundo === 'criado' && d.mapa ? tentar(() => Motor.limpaMapa(d.mapa)) : undefined;
  return { data: { g: c.g, ...(mapa ? { mapa } : {}) }, world: mundo, size: c.size, neurons: c.neurons, links: c.links, score: conferir(c.g, mundo, 'mundo:' + mundo, mapa ? { mapa } : null) };
}

export async function novoSlug(nome: string) {
  return `${slugify(nome).slice(0, 36)}-${randomToken(5).toLowerCase().replace(/[^a-z0-9]/g, '0')}`;
}

export const brainSelect = (eu: string | null, comDados: boolean | 'tudo' = true) => sql`
  select b.id, b.slug, b.owner_id, b.kind, b.world, b.name, b.description, ${comDados === 'tudo' ? sql`b.data,` : comDados ? sql`case when b.kind = 'llm' then jsonb_build_object('ds', b.data->'ds', 'amostra', b.data->'amostra', 'cfg', b.data->'modelo'->'cfg') else b.data end as data,` : sql``} b.size, b.neurons, b.links, b.score,
    b.visibility, b.remixable, b.forked_from, b.likes_count, b.remixes_count, b.created_at, b.updated_at,
    u.handle as owner_handle, u.name as owner_name,
    case when p.visibility = 'public' then p.slug end as parent_slug, case when p.visibility = 'public' then p.name end as parent_name,
    case when p.visibility = 'public' then pu.handle end as parent_handle,
    (select count(*)::int from brain_comments c where c.brain_id = b.id and not c.hidden) as comments_count,
    exists (select 1 from brain_likes l where l.brain_id = b.id and l.user_id = ${eu}) as liked
  from brains b join users u on u.id = b.owner_id and not u.banned
  left join brains p on p.id = b.forked_from left join users pu on pu.id = p.owner_id`;

export async function verCerebro(ref: string, eu: string | null) {
  const [b] = await sql<BrainRow[]>`${brainSelect(eu, 'tudo')} where ${UUID.test(ref) ? sql`b.id = ${ref}` : sql`b.slug = ${ref}`}`;
  if (!b || (b.visibility !== 'public' && b.owner_id !== eu)) throw new HttpError(404, 'Criação não encontrada');
  return b;
}

export async function meuCerebro(ref: string, eu: string) {
  const b = await verCerebro(ref, eu);
  if (b.owner_id !== eu) throw new HttpError(403, 'Essa criação é de outra pessoa');
  return b;
}

export function quadroValido(q: string) {
  if (q.startsWith('llm:') && ehConjunto(q.slice(4))) return { tipo: 'llm' as const, mundo: q.slice(4), op: null, dia: null };
  if (q.startsWith('mundo:') && Object.hasOwn(Motor.MUNDOS, q.slice(6)) && q !== 'mundo:criado') return { tipo: 'mundo' as const, mundo: q.slice(6), op: null, dia: null };
  if (/^dia:\d{4}-\d{2}-\d{2}$/.test(q)) {
    const d = tentar(() => Motor.desafio(q.slice(4)));
    return { tipo: 'dia' as const, mundo: d.w, op: d.op, dia: d.dia };
  }
  throw new HttpError(400, 'Placar desconhecido');
}
