// Traduz o texto na hora de montar a tela, no servidor e no navegador. O código é escrito em português;
// o que está em lib/ingles.ts sai em inglês, a não ser que a pessoa escolha português.
// Conteúdo das pessoas (nomes, comentários) leva translate="no" e nunca é trocado.
import * as R from 'react/jsx-runtime';
import type { ElementType, Key } from 'react';
import { emIngles, traduz } from '../lingua';

export type { JSX } from 'react/jsx-runtime';
export const Fragment = R.Fragment;
const ATRIBUTOS = ['placeholder', 'aria-label', 'alt', 'title'] as const;

// Vale também para componentes (Link, por exemplo), mas só no texto direto e nestes atributos.
export function props(type: unknown, p: Record<string, unknown>) {
  if (!p || p.translate === 'no' || type === 'script' || type === 'style' || !emIngles()) return p;
  let n = p;
  const set = (k: string, v: unknown) => { if (n === p) n = { ...p }; n[k] = v; };
  for (const a of ATRIBUTOS) if (typeof p[a] === 'string') { const v = traduz(p[a] as string); if (v !== p[a]) set(a, v); }
  const c = p.children;
  if (typeof c === 'string') { const v = traduz(c); if (v !== c) set('children', v); }
  else if (Array.isArray(c) && c.some((x) => typeof x === 'string')) set('children', c.map((x) => (typeof x === 'string' ? traduz(x) : x)));
  return n;
}

export const jsx = (type: ElementType, p: object, key?: Key) => R.jsx(type, props(type, p as Record<string, unknown>), key);
export const jsxs = (type: ElementType, p: object, key?: Key) => R.jsxs(type, props(type, p as Record<string, unknown>), key);
