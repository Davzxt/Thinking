// Uma LLM pequena (estilo GPT, letra por letra) que treina no navegador com TensorFlow.js.
// Cada camada é escolhida pela pessoa: atenção, convolução ou só a parte que "pensa" (MLP).
(function (G) {
'use strict';
const LIM = { dim: [16, 192], ctx: [16, 256], cab: [1, 8], cam: [1, 8], kern: [2, 16] };
const TIPOS = { atencao: 'Atenção', conv: 'Convolução', mlp: 'Só MLP' };
const int = (v, [a, b], d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
function limpaCfg(c) {
  c = c || {}; const dim = int(c.dim, LIM.dim, 64), cab = int(c.cab, LIM.cab, 4), cams = (Array.isArray(c.camadas) && c.camadas.length ? c.camadas : ['atencao', 'atencao']).slice(0, LIM.cam[1]).map(t => Object.hasOwn(TIPOS, t) ? t : 'atencao');
  return { dim: dim - dim % cab || cab, ctx: int(c.ctx, LIM.ctx, 64), cab, camadas: cams, kern: int(c.kern, LIM.kern, 4), mult: [2, 4].includes(+c.mult) ? +c.mult : 4, ativ: c.ativ === 'relu' ? 'relu' : 'gelu', lr: Math.max(1e-4, Math.min(.02, Number(c.lr) || .003)), lote: int(c.lote, [4, 64], 24), letras: typeof c.letras === 'string' ? [...new Set(c.letras)].join('').slice(0, 200) : '' };
}
function contaPesos(c, V) { const D = c.dim, H = D * c.mult; let n = V * D + c.ctx * D + 2 * D; for (const t of c.camadas) n += 4 * D + (t === 'atencao' ? 4 * D * D : t === 'conv' ? c.kern * D + D : 0) + 2 * D * H + H + D; return n; }

function criaLLM(tf, cfg, pesos) {
  const c = limpaCfg(cfg), V = [...c.letras].length + 1, D = c.dim, C = c.ctx, Hh = c.cab, dh = D / Hh, HID = D * c.mult; // letra 0 = desconhecida
  const ix = new Map([...c.letras].map((ch, i) => [ch, i + 1])), vars = [], nomes = [];
  let k = 0; const ini = pesos ? (shape) => { const t = tf.tensor(pesos[k++], shape); return t; } : null;
  const v = (nome, shape, esc) => { const t = tf.variable(ini ? ini(shape) : esc === 1 ? tf.ones(shape) : esc === 0 ? tf.zeros(shape) : tf.randomNormal(shape, 0, esc)); vars.push(t); nomes.push(nome); return t; };
  const emb = v('emb', [V, D], .05), pos = v('pos', [C, D], .02), L = c.camadas.map((tipo, i) => { const r = .02 / Math.sqrt(2 * c.camadas.length), o = { tipo, g1: v(i + 'g1', [D], 1), b1: v(i + 'b1', [D], 0), g2: v(i + 'g2', [D], 1), b2: v(i + 'b2', [D], 0) };
    if (tipo === 'atencao') { o.qkv = v(i + 'qkv', [D, 3 * D], .02); o.wo = v(i + 'wo', [D, D], r); } else if (tipo === 'conv') { o.ker = v(i + 'ker', [c.kern, D], .1); o.cb = v(i + 'cb', [D], 0); }
    o.w1 = v(i + 'w1', [D, HID], .02); o.c1 = v(i + 'c1', [HID], 0); o.w2 = v(i + 'w2', [HID, D], r); o.c2 = v(i + 'c2', [D], 0); return o; }), gf = v('gf', [D], 1), bf = v('bf', [D], 0);
  const norma = (x, g, b) => { const m = tf.moments(x, -1, true); return x.sub(m.mean).div(m.variance.add(1e-5).sqrt()).mul(g).add(b); };
  const ativ = x => c.ativ === 'relu' ? tf.relu(x) : x.mul(tf.sigmoid(x.mul(1.702)));
  const mascaras = new Map(); const mascara = T => { if (!mascaras.has(T)) mascaras.set(T, tf.keep(tf.linalg.bandPart(tf.ones([T, T]), -1, 0).sub(1).mul(1e9))); return mascaras.get(T); };
  function frente(x) { // x: int32 [B, T] -> logits [B, T, V]
    const [B, T] = x.shape; let h = tf.oneHot(x.reshape([-1]), V).matMul(emb).reshape([B, T, D]).add(pos.slice([0, 0], [T, D])); // oneHot em vez de gather: funciona em todos os motores
    for (const l of L) {
      const a = norma(h, l.g1, l.b1);
      if (l.tipo === 'atencao') {
        const qkv = a.reshape([B * T, D]).matMul(l.qkv).reshape([B, T, 3, Hh, dh]).transpose([2, 0, 3, 1, 4]), [q, kk, vv] = tf.unstack(qkv);
        const p = tf.softmax(tf.matMul(q, kk, false, true).mul(1 / Math.sqrt(dh)).add(mascara(T)));
        h = h.add(tf.matMul(p, vv).transpose([0, 2, 1, 3]).reshape([B * T, D]).matMul(l.wo).reshape([B, T, D]));
      } else if (l.tipo === 'conv') { // cada canal olha para as últimas letras (convolução causal por canal)
        const K = c.kern, pad = tf.pad(a, [[0, 0], [K - 1, 0], [0, 0]]); let s = l.cb;
        for (let j = 0; j < K; j++) s = tf.add(s, pad.slice([0, j, 0], [B, T, D]).mul(l.ker.slice([j, 0], [1, D]).reshape([D])));
        h = h.add(s);
      }
      const m = norma(h, l.g2, l.b2).reshape([B * T, D]);
      h = h.add(ativ(m.matMul(l.w1).add(l.c1)).matMul(l.w2).add(l.c2).reshape([B, T, D]));
    }
    return norma(h, gf, bf).reshape([B * T, D]).matMul(emb, false, true).reshape([B, T, V]);
  }
  const perda = (x, y) => tf.losses.softmaxCrossEntropy(tf.oneHot(y.reshape([-1]), V), frente(x).reshape([-1, V]));
  let opt = tf.train.adam(c.lr, .9, .99); const passos = { n: 0 };
  const codifica = s => Int32Array.from([...s], ch => ix.get(ch) || 0), letra = i => i ? [...c.letras][i - 1] : '·';
  function lote(dados, de, ate, B, r) { const x = new Int32Array(B * C), y = new Int32Array(B * C); for (let b = 0; b < B; b++) { const s = de + Math.floor(r() * (ate - de - C - 1)); x.set(dados.subarray(s, s + C), b * C); y.set(dados.subarray(s + 1, s + C + 1), b * C); } return [tf.tensor2d(x, [B, C], 'int32'), tf.tensor2d(y, [B, C], 'int32')]; }
  function passo(dados, de, ate, r, lr) { // um passo de treino; devolve a perda em bits por letra
    if (lr) opt.learningRate = lr; const [x, y] = lote(dados, de, ate, c.lote, r); const l = opt.minimize(() => perda(x, y), true, vars); x.dispose(); y.dispose(); passos.n++; return l;
  }
  async function prova(dados, de, ate, n = 8) { // bits por letra em texto guardado (sempre os mesmos pedaços)
    let s = 0; const B = 8, pas = Math.max(1, Math.floor((ate - de - C - 1) / (n * B)));
    for (let i = 0; i < n; i++) { const x = new Int32Array(B * C), y = new Int32Array(B * C); for (let b = 0; b < B; b++) { const o = de + (i * B + b) * pas; x.set(dados.subarray(o, o + C), b * C); y.set(dados.subarray(o + 1, o + C + 1), b * C); } const t = tf.tidy(() => perda(tf.tensor2d(x, [B, C], 'int32'), tf.tensor2d(y, [B, C], 'int32'))); s += (await t.data())[0]; t.dispose(); }
    return s / n / Math.LN2;
  }
  async function surpresaTexto(texto, max = 3000) { // as mesmas janelas que o servidor usa para conferir
    const ids = codifica([...texto].slice(0, max + 1).join('')); let soma = 0, n = 0;
    for (let i = 0; i + 1 < ids.length; i += C) { const T = Math.min(C, ids.length - 1 - i), l = tf.tidy(() => perda(tf.tensor2d(ids.slice(i, i + T), [1, T], 'int32'), tf.tensor2d(ids.slice(i + 1, i + T + 1), [1, T], 'int32')).mul(T)); soma += (await l.data())[0]; l.dispose(); n += T; }
    return soma / n / Math.LN2;
  }
  async function escreve(inicio, n = 200, temp = .8, aoEscrever) { // gera letra por letra
    let ids = Array.from(codifica(inicio)); if (!ids.length) ids = [ix.get(' ') || 0]; let out = '';
    for (let i = 0; i < n; i++) { const ctx = ids.slice(-C), lg = tf.tidy(() => frente(tf.tensor2d(Int32Array.from(ctx), [1, ctx.length], 'int32')).slice([0, ctx.length - 1, 0], [1, 1, V]).reshape([V]).div(Math.max(.05, temp)).softmax()); const p = await lg.data(); lg.dispose(); let r = Math.random(), j = 0; for (; j < V - 1; j++) { r -= p[j]; if (r <= 0) break; } if (j === 0) j = ix.get(' ') || 1; ids.push(j); out += letra(j); if (aoEscrever && i % 4 === 3) aoEscrever(out); }
    return out;
  }
  async function exporta() { const P = []; for (const t of vars) { const a = await t.data(); let m = 1e-8; for (const x of a) m = Math.max(m, Math.abs(x)); const q = new Int8Array(a.length); for (let i = 0; i < a.length; i++) q[i] = Math.round(a[i] / m * 127); let s = ''; for (let i = 0; i < q.length; i += 8192) s += String.fromCharCode.apply(null, new Uint8Array(q.buffer, i, Math.min(8192, q.length - i))); P.push([m, btoa(s)]); } return { cfg: c, pesos: P, passos: passos.n }; }
  const fim = () => { vars.forEach(t => t.dispose()); mascaras.forEach(t => t.dispose()); opt.dispose(); };
  return { cfg: c, V, nomes, vars, pesos: contaPesos(c, V), codifica, passo, prova, surpresaTexto, escreve, exporta, fim, passos, set lr(x) { opt.learningRate = x; } };
}
// pesos guardados como int8 + escala; volta para Float32
function lePesos(P) { if (!Array.isArray(P) || P.length > 200) throw Error('Pesos inválidos'); return P.map(([m, b]) => { const s = atob(String(b)), q = new Int8Array(s.length); for (let i = 0; i < s.length; i++) q[i] = s.charCodeAt(i) << 24 >> 24; return Float32Array.from(q, x => x / 127 * (Number(m) || 0)); }); }
function abre(tf, dados) { const c = limpaCfg(dados.cfg), p = lePesos(dados.pesos), m = criaLLM(tf, c, p); if (m.vars.length !== p.length || m.vars.some((t, i) => t.size !== p[i].length)) { m.fim(); throw Error('Os pesos não combinam com a arquitetura'); } m.passos.n = Number(dados.passos) || 0; return m; }
G.LLM = { criaLLM, abre, limpaCfg, contaPesos, lePesos, TIPOS, LIM };
if (typeof module !== 'undefined') module.exports = G.LLM;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
