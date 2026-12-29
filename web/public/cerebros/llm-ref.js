// A mesma LLM do llm.js, só a parte de prever, em JavaScript puro. O servidor usa isto para conferir
// a nota de quem publica, num texto que ninguém vê. Não depende de TensorFlow.
(function (G) {
'use strict';
const LLM = G.LLM || (typeof require !== 'undefined' ? require('./llm.js') : null);
function surpresa(dados, texto, maxLetras = 3000, prazo = 0) {
  const c = LLM.limpaCfg(dados.cfg), P = LLM.lePesos(dados.pesos), V = [...c.letras].length + 1, D = c.dim, C = c.ctx, H = c.cab, dh = D / H, HID = D * c.mult;
  let k = 0; const pega = n => { const a = P[k++]; if (!a || a.length !== n) throw Error('Os pesos não combinam com a arquitetura'); return a; };
  const emb = pega(V * D), pos = pega(C * D), L = c.camadas.map(t => { const o = { t, g1: pega(D), b1: pega(D), g2: pega(D), b2: pega(D) }; if (t === 'atencao') { o.qkv = pega(D * 3 * D); o.wo = pega(D * D); } else if (t === 'conv') { o.ker = pega(c.kern * D); o.cb = pega(D); } o.w1 = pega(D * HID); o.c1 = pega(HID); o.w2 = pega(HID * D); o.c2 = pega(D); return o; }), gf = pega(D), bf = pega(D);
  if (k !== P.length) throw Error('Os pesos não combinam com a arquitetura');
  const ix = new Map([...c.letras].map((ch, i) => [ch, i + 1])), ids = Int32Array.from([...texto].slice(0, maxLetras + 1), ch => ix.get(ch) || 0);
  const norma = (x, T, g, b, o) => { for (let t = 0; t < T; t++) { let m = 0, v = 0; for (let d = 0; d < D; d++) m += x[t * D + d]; m /= D; for (let d = 0; d < D; d++) v += (x[t * D + d] - m) ** 2; const s = 1 / Math.sqrt(v / D + 1e-5); for (let d = 0; d < D; d++) o[t * D + d] = (x[t * D + d] - m) * s * g[d] + b[d]; } return o; };
  const mm = (a, T, w, I, O, o, bias) => { for (let t = 0; t < T; t++) for (let j = 0; j < O; j++) { let s = bias ? bias[j] : 0; for (let i = 0; i < I; i++) s += a[t * I + i] * w[i * O + j]; o[t * O + j] = s; } return o; };
  const at = x => c.ativ === 'relu' ? (x > 0 ? x : 0) : x / (1 + Math.exp(-1.702 * x));
  let soma = 0, n = 0;
  for (let ini = 0; ini + 1 < ids.length; ini += C) {
    if (prazo && Date.now() > prazo) throw Error('A conferência demorou demais');
    const T = Math.min(C, ids.length - 1 - ini), h = new Float32Array(T * D), a = new Float32Array(T * D);
    for (let t = 0; t < T; t++) for (let d = 0; d < D; d++) h[t * D + d] = emb[ids[ini + t] * D + d] + pos[t * D + d];
    for (const l of L) {
      norma(h, T, l.g1, l.b1, a);
      if (l.t === 'atencao') {
        const q = mm(a, T, l.qkv, D, 3 * D, new Float32Array(T * 3 * D)), z = new Float32Array(T * D), p = new Float32Array(T);
        for (let hh = 0; hh < H; hh++) for (let i = 0; i < T; i++) { let mx = -1e30; for (let j = 0; j <= i; j++) { let s = 0; for (let d = 0; d < dh; d++) s += q[i * 3 * D + hh * dh + d] * q[j * 3 * D + D + hh * dh + d]; p[j] = s / Math.sqrt(dh); if (p[j] > mx) mx = p[j]; } let sm = 0; for (let j = 0; j <= i; j++) sm += p[j] = Math.exp(p[j] - mx); for (let j = 0; j <= i; j++) { const w = p[j] / sm; for (let d = 0; d < dh; d++) z[i * D + hh * dh + d] += w * q[j * 3 * D + 2 * D + hh * dh + d]; } }
        const o = mm(z, T, l.wo, D, D, new Float32Array(T * D)); for (let i = 0; i < T * D; i++) h[i] += o[i];
      } else if (l.t === 'conv') { const K = c.kern; for (let t = T - 1; t >= 0; t--) for (let d = 0; d < D; d++) { let s = l.cb[d]; for (let j = 0; j < K; j++) { const tt = t - (K - 1) + j; if (tt >= 0) s += a[tt * D + d] * l.ker[j * D + d]; } h[t * D + d] += s; } }
      norma(h, T, l.g2, l.b2, a); const u = mm(a, T, l.w1, D, HID, new Float32Array(T * HID), l.c1); for (let i = 0; i < u.length; i++) u[i] = at(u[i]); const o = mm(u, T, l.w2, HID, D, new Float32Array(T * D), l.c2); for (let i = 0; i < T * D; i++) h[i] += o[i];
    }
    norma(h, T, gf, bf, a);
    for (let t = 0; t < T; t++) { const lg = new Float32Array(V); let mx = -1e30; for (let v = 0; v < V; v++) { let s = 0; for (let d = 0; d < D; d++) s += a[t * D + d] * emb[v * D + d]; lg[v] = s; if (s > mx) mx = s; } let sm = 0; for (let v = 0; v < V; v++) sm += Math.exp(lg[v] - mx); soma += Math.log(sm) + mx - lg[ids[ini + t + 1]]; n++; }
  }
  return { bpc: soma / n / Math.LN2, letras: n, pesos: LLM.contaPesos(c, V) };
}
G.LLMref = { surpresa };
if (typeof module !== 'undefined') module.exports = G.LLMref;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
