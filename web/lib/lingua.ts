// Idioma do site: inglês por padrão, português para quem escolher (cookie "lingua").
import { workUnitAsyncStorage } from 'next/dist/server/app-render/work-unit-async-storage.external';
import { INGLES, PADROES } from './ingles';

export type Lingua = 'en' | 'pt';

export function lingua(): Lingua {
  if (typeof window !== 'undefined') return /(?:^|; )lingua=pt/.test(document.cookie) ? 'pt' : 'en';
  // Leitura síncrona do cookie do pedido atual. Fora de um pedido, vale o padrão.
  try {
    const s = workUnitAsyncStorage.getStore() as { cookies?: { get(n: string): { value: string } | undefined } } | undefined;
    return s?.cookies?.get('lingua')?.value === 'pt' ? 'pt' : 'en';
  } catch {
    return 'en';
  }
}
export const emIngles = () => lingua() === 'en';
export const local = () => (emIngles() ? 'en-US' : 'pt-BR');

const NUM = /\d+(?:[.,]\d+)*/g;
const comNumero = new Map([...INGLES].filter(([k]) => k.includes('#')));

// "#" no dicionário vale por qualquer número. Sem tradução, devolve o texto como veio.
export function traduz(s: string): string {
  const k = s.replace(/\s+/g, ' ').trim();
  if (!k || !/[A-Za-zÀ-ú]/.test(k)) return s;
  let v = INGLES.get(k);
  if (v === undefined && /\d/.test(k)) {
    const n: string[] = [];
    const p = comNumero.get(k.replace(NUM, (x) => (n.push(x), '#')));
    if (p) v = p.replace(/#/g, () => n.shift() ?? '');
  }
  if (v === undefined) for (const [re, t] of PADROES) if (re.test(k)) { v = k.replace(re, t); break; }
  // "· fork de x", ": explicação": traduz o que vem depois do sinal
  const sinal = v === undefined ? /^([·:,]\s*)(.+)$/.exec(k) : null;
  if (sinal) { const r = traduz(sinal[2]); if (r !== sinal[2]) v = sinal[1] + r; }
  if (v === undefined) return s;
  return (/^\s/.test(s) ? ' ' : '') + v + (/\s$/.test(s) ? ' ' : '');
}
export const T = (s: string) => (emIngles() ? traduz(s) : s);
