// Conferência das LLMs: cada modelo é medido num texto que ninguém baixa. O servidor busca linhas
// do Hugging Face numa posição tirada de um segredo, limpa do mesmo jeito que as amostras e guarda.
import { createHmac } from 'node:crypto';
import LLM from '@/public/cerebros/llm.js';
import LLMref from '@/public/cerebros/llm-ref.js';
import { sql } from './db';
import { secret } from './crypto';
import { HttpError } from './http';

export const CONJUNTOS = {
  'wiki-pt': { nome: 'Wikipedia em português', hf: 'wikimedia/wikipedia', cfg: '20231101.pt', licenca: 'CC BY-SA 3.0' },
  'fineweb-pt': { nome: 'FineWeb-2 em português', hf: 'HuggingFaceFW/fineweb-2', cfg: 'por_Latn', licenca: 'ODC-By 1.0' },
  'wiki-en': { nome: 'Wikipedia em inglês', hf: 'wikimedia/wikipedia', cfg: '20231101.en', licenca: 'CC BY-SA 3.0' },
  'fineweb-edu-en': { nome: 'FineWeb-Edu em inglês', hf: 'HuggingFaceFW/fineweb-edu', cfg: 'default', licenca: 'ODC-By 1.0' },
} as const;
export type Conjunto = keyof typeof CONJUNTOS;
export const ehConjunto = (s: unknown): s is Conjunto => typeof s === 'string' && Object.hasOwn(CONJUNTOS, s);
export const MAX_PESOS = 500_000;
export const MAX_SURPRESA = 4.6; // acima disso o modelo ainda não aprendeu nada

const TROCA: [RegExp, string][] = [[/[—–]/g, '-'], [/[“”]/g, '"'], [/[‘’]/g, "'"], [/\u00a0/g, ' ']];
function limpa(t: string) {
  const ps = t.normalize('NFC').replace(/\r/g, '').split('\n').map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length >= 80 && (p.match(/\|/g) ?? []).length <= 2 && !p.includes('http') && !/[{}<>=]{2}/.test(p));
  let s = ps.join('\n'); for (const [a, b] of TROCA) s = s.replace(a, b); return s;
}
const memoria = new Map<string, string>();
async function textoSecreto(ds: Conjunto) {
  const m = memoria.get(ds); if (m) return m;
  const [r] = await sql<{ texto: string }[]>`select texto from llm_provas where ds = ${ds}`;
  if (r) { memoria.set(ds, r.texto); return r.texto; }
  const c = CONJUNTOS[ds], h = createHmac('sha256', secret('GATEWAY_SECRET')).update('prova-llm:' + ds).digest(), off = 200_000 + h.readUInt32BE(0) % 400_000;
  const u = `https://datasets-server.huggingface.co/rows?dataset=${encodeURIComponent(c.hf)}&config=${c.cfg}&split=train&offset=${off}&length=40`;
  let rows: { row: { text: string } }[];
  try {
    const res = await fetch(u, { headers: { 'User-Agent': 'thinking-prova/1.0' }, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(String(res.status));
    rows = (await res.json()).rows;
  } catch { throw new HttpError(503, 'A conferência está indisponível agora (o Hugging Face não respondeu). Tente daqui a pouco.'); }
  const texto = rows.map((x) => limpa(x.row.text)).filter((t) => t.length > 300).join('\n').slice(0, 4000);
  if (texto.length < 2500) throw new HttpError(503, 'A conferência está indisponível agora. Tente daqui a pouco.');
  await sql`insert into llm_provas (ds, texto) values (${ds}, ${texto}) on conflict (ds) do nothing`;
  memoria.set(ds, texto); return texto;
}
export function lerModelo(raw: unknown) {
  const d = (raw ?? {}) as { cfg?: unknown; pesos?: unknown; passos?: unknown };
  let cfg, pesos;
  try { cfg = LLM.limpaCfg(d.cfg); if (!cfg.letras) throw new Error('Faltam as letras do modelo'); pesos = LLM.contaPesos(cfg, [...cfg.letras].length + 1); } catch (e) { throw new HttpError(400, (e as Error).message); }
  if (pesos > MAX_PESOS) throw new HttpError(400, `Modelo grande demais para publicar: o limite é de ${MAX_PESOS / 1000} mil pesos`);
  if (!Array.isArray(d.pesos)) throw new HttpError(400, 'Faltam os pesos');
  return { cfg, pesos: d.pesos as [number, string][], passos: Math.max(0, Math.floor(Number(d.passos) || 0)), nPesos: pesos };
}
export async function conferirLLM(modelo: ReturnType<typeof lerModelo>, ds: Conjunto) {
  const texto = await textoSecreto(ds);
  try { return LLMref.surpresa({ cfg: modelo.cfg, pesos: modelo.pesos }, texto, 3000, Date.now() + 15_000).bpc; }
  catch (e) { throw new HttpError(400, (e as Error).message); }
}
