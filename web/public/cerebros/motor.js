// Motor dos cérebros: fórmula -> grafo -> mundo -> treino. Sem DOM, roda igual no navegador e no Node.
(function (G) {
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function rng(seed) { let s = (seed * 2654435761 >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---------- Fórmulas: lidas por um analisador próprio, nunca por eval ----------
const FN = {
  sin: [1, Math.sin], cos: [1, Math.cos], tanh: [1, Math.tanh], exp: [1, v => Math.exp(Math.min(v, 20))],
  log: [1, v => Math.log(Math.abs(v) + 1e-9)], raiz: [1, v => Math.sqrt(Math.abs(v))], abs: [1, Math.abs],
  sinal: [1, Math.sign], arred: [1, Math.round], piso: [1, Math.floor], sig: [1, v => 1 / (1 + Math.exp(-clamp(v, -30, 30)))],
  relu: [1, v => v > 0 ? v : 0], max: [2, Math.max], min: [2, Math.min], se: [3, null], acaso: [0, null],
};
const VAR = { x: 'entrada', m: 'saída anterior', p: 'entrada anterior', t: 'passo', e: 'energia' };
// nomes em inglês também valem
const APEL = { sqrt: 'raiz', sign: 'sinal', round: 'arred', floor: 'piso', if: 'se', rand: 'acaso' };
function compile(src) {
  const T = []; const re = /\s*(?:(\d+(?:[.,]\d+)?|\.\d+)|([a-zA-Z_]+)|(>=|<=|[-+*\/^()<>;,]))/y;
  src = String(src).trim().replace(/(\d),(\d)/g, '$1.$2');
  if (!src) throw Error('Escreva uma fórmula');
  if (src.length > 200) throw Error('Fórmula longa demais');
  while (re.lastIndex < src.length) { const at = re.lastIndex, k = re.exec(src); if (!k) throw Error('Não entendi "' + src.slice(at, at + 6).trim() + '"'); T.push(k[1] ? { n: +k[1] } : k[2] ? { w: Object.hasOwn(APEL, k[2].toLowerCase()) ? APEL[k[2].toLowerCase()] : k[2].toLowerCase() } : { o: k[3] }); if (re.lastIndex >= src.length) break; }
  let i = 0; const is = o => T[i] && T[i].o === o, eat = o => { if (!is(o)) throw Error('Faltou "' + o + '"'); i++; };
  function cmp() { let a = add(); if (T[i] && ['>', '<', '>=', '<='].includes(T[i].o)) { const o = T[i++].o, l = a, r = add(); a = o === '>' ? v => l(v) > r(v) ? 1 : 0 : o === '<' ? v => l(v) < r(v) ? 1 : 0 : o === '>=' ? v => l(v) >= r(v) ? 1 : 0 : v => l(v) <= r(v) ? 1 : 0; } return a; }
  function add() { let a = mul(); while (is('+') || is('-')) { const o = T[i++].o, l = a, r = mul(); a = o === '+' ? v => l(v) + r(v) : v => l(v) - r(v); } return a; }
  function mul() { let a = un(); while (is('*') || is('/')) { const o = T[i++].o, l = a, r = un(); a = o === '*' ? v => l(v) * r(v) : v => { const d = r(v); return d === 0 ? NaN : l(v) / d; }; } return a; }
  function un() { if (is('-')) { i++; const a = un(); return v => -a(v); } if (is('+')) { i++; return un(); } return pow(); }
  function pow() { const a = atom(); if (is('^')) { i++; const b = un(); return v => Math.pow(a(v), b(v)); } return a; }
  function atom() {
    const k = T[i++]; if (!k) throw Error('A fórmula terminou antes da hora');
    if (k.n != null) { const c = k.n; return () => c; }
    if (k.o === '(') { const a = cmp(); eat(')'); return a; }
    if (k.w) {
      if (Object.hasOwn(FN, k.w)) {
        const [n, f] = FN[k.w], A = []; eat('(');
        for (let j = 0; j < n; j++) { if (j) { if (!is(',') && !is(';')) throw Error(k.w + ' pede ' + n + ' valores'); i++; } A.push(cmp()); } eat(')');
        if (k.w === 'se') { const [a, b, c] = A; return v => a(v) > 0 ? b(v) : c(v); }
        if (k.w === 'acaso') return v => v.r() * 2 - 1;
        const [a, b] = A; return n === 1 ? v => f(a(v)) : v => f(a(v), b(v));
      }
      if (k.w === 'pi') return () => Math.PI;
      if (Object.hasOwn(VAR, k.w)) { switch (k.w) { case 'x': return v => v.x; case 'm': return v => v.m; case 'p': return v => v.p; case 't': return v => v.t; default: return v => v.e; } }
      throw Error('Não conheço "' + k.w + '"');
    }
    throw Error('Não esperava "' + k.o + '"');
  }
  const f = cmp(); if (i < T.length) throw Error('Sobrou algo no fim da fórmula'); f.ops = T.filter(k => k.n != null || k.w || !'(),;'.includes(k.o)).length; return f;
}

// ---------- Peças ----------
const AGG = { soma: 'Soma', media: 'Média', max: 'Maior', min: 'Menor', prod: 'Multiplica', dif: 'Primeira menos as outras' };
const PECAS = [
  ['Suave', 'soma', 'tanh(x)', 'responde de -1 a 1'], ['ReLU', 'soma', 'relu(x)', 'ignora o negativo'], ['ReLU que vaza', 'soma', 'se(x > 0, x, 0.1*x)', 'deixa passar um pouco'],
  ['Sigmoide', 'soma', 'sig(x)', 'de 0 a 1'], ['GELU', 'soma', 'x*sig(1.7*x)', 'curva dos Transformers (aproximada)'], ['Swish', 'soma', 'x*sig(x)', 'ReLU sem quina'],
  ['Linear', 'soma', 'x', 'só repassa'], ['Degrau', 'soma', 'x > 0', 'tudo ou nada'], ['Sinal', 'soma', 'sinal(x)', 'só -1, 0 ou 1'], ['Ternário', 'soma', 'max(-1, min(1, arred(x)))', 'arredonda para -1, 0, 1'],
  ['Seno', 'soma', 'sin(3*x)', 'responde em ondas'], ['Sino', 'soma', 'exp(-x^2)', 'acende perto de zero'], ['Valor absoluto', 'soma', 'abs(x)', 'só o tamanho importa'], ['Quadrático', 'soma', 'x^2', 'exagera o que é grande'],
  ['Memória', 'soma', '0.95*m + 0.3*x', 'lembra e vai esquecendo'], ['Trava', 'soma', 'se(abs(x) > 0.5, sinal(x), m)', 'segura até mandarem mudar'], ['Contador', 'soma', 'm + 0.1*(x > 0.5)', 'conta quantas vezes acendeu'],
  ['Mudança', 'soma', 'x - p', 'percebe o que mudou'], ['Atraso', 'soma', 'p', 'entrega no passo seguinte'], ['Eco', 'soma', '0.7*m + tanh(x)', 'repete e some'], ['Carrega e dispara', 'soma', 'se(m > 1, 0, 0.9*m + 0.3*abs(x))', 'enche e zera'],
  ['Relógio', 'soma', 'sin(0.3*t + x)', 'pulsa em ritmo próprio'], ['Cansado', 'soma', 'tanh(x)/(1 + 3*e)', 'enfraquece se usado demais'], ['Curioso', 'soma', 'tanh(3*abs(x - p))', 'acende com novidade'], ['Barulhento', 'soma', 'tanh(x + 0.3*acaso())', 'erra de propósito'],
  ['Maior ganha', 'max', 'tanh(x)', 'ouve só a mais forte'], ['Menor ganha', 'min', 'tanh(x)', 'ouve só a mais fraca'], ['Multiplicador', 'prod', 'tanh(x)', 'precisa de todas juntas'], ['Média', 'media', 'tanh(x)', 'calma o barulho'], ['Comparador', 'dif', 'tanh(x)', 'uma contra as outras'],
].map(([n, agg, f, d]) => ({ n, agg, f, d }));

const SENS = { esq: 'Parede à esquerda', fre: 'Parede à frente', dir: 'Parede à direita', alvoL: 'Alvo: lado', alvoF: 'Alvo: frente', perL: 'Perigo: lado', perF: 'Perigo: frente', pos: 'Posição', vel: 'Velocidade', ang: 'Inclinação', gir: 'Giro da vara', luz: 'Luz 1', luz2: 'Luz 2', portaL: 'Porta: lado', portaF: 'Porta: frente', pegou: 'Pegou agora', dist: 'Distância do buraco', alt: 'Altura', cai: 'Velocidade de queda', cruz: 'Hora de decidir', fixo: 'Sempre 1' };
const OUTS = { lado: 'Virar', andar: 'Andar' };
const WHEN = { saida: 'a saída dele', entrada: 'a entrada dele', energia: 'a energia recente', parado: 'passos sem acender', passo: 'o passo da vida' };
const DO = { forca: 'multiplicar a força por', vies: 'somar ao viés', valor: 'forçar a saída para', inverter: 'inverter a saída', dormir: 'dormir por (passos)', hebb: 'reforçar ligações usadas em', esquecer: 'enfraquecer ligações em' };

// ---------- Grafo -> rede ----------
// ordem: das entradas para as saídas; ligação que volta usa o valor do passo anterior (laço)
function build(g) {
  const N = g.nodes, ix = new Map(N.map((n, i) => [n.id, i])), E = g.edges.filter(e => ix.has(e.a) && ix.has(e.b));
  const pend = N.map(() => 0), sai = N.map(() => []); E.forEach(e => { if (e.a !== e.b) { pend[ix.get(e.b)]++; sai[ix.get(e.a)].push(ix.get(e.b)); } });
  const left = new Set(N.map((_, i) => i)), order = [];
  while (left.size) {
    let best = -1; for (const i of left) if (best < 0 || (pend[i] === 0) > (pend[best] === 0) || ((pend[i] === 0) === (pend[best] === 0) && N[i].x < N[best].x)) best = i;
    left.delete(best); order.push(best); sai[best].forEach(j => pend[j]--);
  }
  const rank = []; order.forEach((n, k) => rank[n] = k);
  const inc = N.map(() => []); E.forEach((e, k) => inc[ix.get(e.b)].push([ix.get(e.a), k]));
  const gr = new Map((g.groups || []).map(q => [q.id, q]));
  const nodes = N.map((n, i) => { let f = null; if (n.k !== 'in') f = compile(n.k === 'out' ? (n.f || 'tanh(x)') : n.f); return { k: n.k, key: n.key, agg: n.agg || 'soma', f, inc: inc[i], rules: n.k === 'n' ? [...(g.rules || []), ...((gr.get(n.g) || {}).rules || []), ...(n.rules || [])] : [] }; });
  return { nodes, order, E, nE: E.length, nP: E.length + N.length, loop: E.map(e => rank[ix.get(e.a)] >= rank[ix.get(e.b)]) };
}
const params = g => { const ids = new Set(g.nodes.map(n => n.id)); return Float64Array.from([...g.edges.filter(e => ids.has(e.a) && ids.has(e.b)).map(e => e.w), ...g.nodes.map(n => n.b || 0)]); };
function writeParams(g, net, p) { net.E.forEach((e, i) => e.w = +p[i].toFixed(3)); g.nodes.forEach((n, i) => n.b = n.k === 'in' ? 0 : +p[net.nE + i].toFixed(3)); }
function state(net, seed) { const n = net.nodes.length; return { v: new Float64Array(n), px: new Float64Array(n), gain: new Float64Array(n).fill(1), off: new Float64Array(n), sl: new Int32Array(n), en: new Float64Array(n), idle: new Int32Array(n), dw: new Float64Array(net.nE), t: 0, env: { x: 0, m: 0, p: 0, t: 0, e: 0, r: rng(seed || 1) } }; }
function step(net, P, s, obs, out) {
  const V = s.v, env = s.env; env.t = s.t++; out.lado = 0; out.andar = 0;
  for (const i of net.order) {
    const n = net.nodes[i]; if (n.k === 'in') { V[i] = obs[n.key] || 0; continue; }
    let x = 0; const I = n.inc, L = I.length;
    if (L) {
      if (n.agg === 'soma' || n.agg === 'media') { for (let j = 0; j < L; j++) x += V[I[j][0]] * (P[I[j][1]] + s.dw[I[j][1]]); if (n.agg === 'media') x /= L; }
      else for (let j = 0; j < L; j++) { const q = V[I[j][0]] * (P[I[j][1]] + s.dw[I[j][1]]); x = j === 0 ? q : n.agg === 'max' ? Math.max(x, q) : n.agg === 'min' ? Math.min(x, q) : n.agg === 'prod' ? x * q : x - q; }
    }
    x = (x + P[net.nE + i] + s.off[i]) * s.gain[i];
    let y;
    if (s.sl[i] > 0) { s.sl[i]--; y = 0; } else { env.x = x; env.m = V[i]; env.p = s.px[i]; env.e = s.en[i]; y = n.f(env); if (!(y === y)) y = 0; y = clamp(y, -5, 5); }
    s.px[i] = x; const ay = Math.abs(y); s.en[i] += (Math.min(ay, 1) - s.en[i]) * .1; s.idle[i] = ay > .1 ? 0 : s.idle[i] + 1;
    for (const r of n.rules) {
      const a = r.w === 'saida' ? y : r.w === 'entrada' ? x : r.w === 'energia' ? s.en[i] : r.w === 'parado' ? s.idle[i] : s.t;
      if (r.op === '>' ? a > r.v : a < r.v) switch (r.a) {
        case 'forca': s.gain[i] = clamp(s.gain[i] * r.q, .05, 5); break;
        case 'vies': s.off[i] = clamp(s.off[i] + r.q, -5, 5); break;
        case 'valor': y = clamp(r.q, -5, 5); break;
        case 'inverter': y = -y; break;
        case 'dormir': s.sl[i] = clamp(r.q | 0, 0, 999); break;
        case 'hebb': for (const [j, k] of I) s.dw[k] = clamp(s.dw[k] + r.q * V[j] * y, -3, 3); break;
        case 'esquecer': for (const [, k] of I) s.dw[k] -= (P[k] + s.dw[k]) * clamp(r.q, 0, 1); break;
      }
    }
    V[i] = y; if (n.k === 'out') out[n.key] = y;
  }
}

// ---------- Mundos ----------
function maze(seed, n) {
  const r = rng(seed), W = 2 * n + 1, w = new Uint8Array(W * W).fill(1), st = [[0, 0]]; w[W + 1] = 0;
  while (st.length) { const [x, y] = st[st.length - 1], o = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => { const X = x + a, Y = y + b; return X >= 0 && Y >= 0 && X < n && Y < n && w[(2 * Y + 1) * W + 2 * X + 1]; }); if (!o.length) { st.pop(); continue; } const [a, b] = o[r() * o.length | 0]; w[(2 * y + 1 + b) * W + 2 * x + 1 + a] = 0; w[(2 * (y + b) + 1) * W + 2 * (x + a) + 1] = 0; st.push([x + a, y + b]); }
  const D = new Int32Array(W * W).fill(-1), gx = W - 2, gy = W - 2, q = [gy * W + gx]; D[q[0]] = 0; for (let h = 0; h < q.length; h++) for (const d of [1, -1, W, -W]) { const k = q[h] + d; if (!w[k] && D[k] < 0) { D[k] = D[q[h]] + 1; q.push(k); } }
  return { W, w, D, gx: gx + .5, gy: gy + .5 };
}
function room(W) { const w = new Uint8Array(W * W); for (let i = 0; i < W; i++) w[i] = w[(W - 1) * W + i] = w[i * W] = w[i * W + W - 1] = 1; return { W, w }; }
function ray(m, x, y, a) { const c = Math.cos(a) * .1, s = Math.sin(a) * .1; for (let i = 1; i <= 25; i++) if (m.w[(y + s * i | 0) * m.W + (x + c * i | 0)]) return 1 - i / 25; return 0; }
function move(b, m, turn, v) { b.a += clamp(turn, -1, 1) * .45; const c = Math.cos(b.a) * v, s = Math.sin(b.a) * v, R = .22, free = (x, y) => !m.w[(y - R | 0) * m.W + (x - R | 0)] && !m.w[(y - R | 0) * m.W + (x + R | 0)] && !m.w[(y + R | 0) * m.W + (x - R | 0)] && !m.w[(y + R | 0) * m.W + (x + R | 0)]; if (free(b.x + c, b.y)) b.x += c; if (free(b.x, b.y + s)) b.y += s; }
function see(o, b, m) { o.esq = ray(m, b.x, b.y, b.a - Math.PI / 2); o.fre = ray(m, b.x, b.y, b.a); o.dir = ray(m, b.x, b.y, b.a + Math.PI / 2); }
function smell(o, b, tx, ty, L, F, far) { const a = Math.atan2(ty - b.y, tx - b.x) - b.a, d = Math.hypot(tx - b.x, ty - b.y), k = far ? clamp(1 - d / far, 0, 1) : 1; o[L] = Math.sin(a) * k; o[F] = Math.cos(a) * k; }
const speed = o => .1 + .15 * clamp((o.andar + 1) / 2, 0, 1);
function labir(seed, n, cheiro) { const m = maze(seed, n), b = { x: 1.5, y: 1.5, a: m.w[m.W + 2] ? Math.PI / 2 : 0 }, d0 = m.D[m.W + 1]; let bd = d0, t = 0; return { m, b, trail: [], score: 0, done: false, fit: 0, obs(o) { see(o, b, m); if (cheiro) smell(o, b, m.gx, m.gy, 'alvoL', 'alvoF'); }, act(o) { t++; move(b, m, o.lado, speed(o)); const d = m.D[(b.y | 0) * m.W + (b.x | 0)]; if (d >= 0 && d < bd) bd = d; this.fit = .8 * (1 - bd / d0); if (d === 0) { this.done = true; this.score = 1; this.fit = 1 - .2 * t / 420; } } }; }
function passos(w, W, gx, gy) { const D = new Int32Array(W * W).fill(-1), q = [gy * W + gx]; D[q[0]] = 0; for (let h = 0; h < q.length; h++) for (const d of [1, -1, W, -W]) { const k = q[h] + d; if (!w[k] && D[k] < 0) { D[k] = D[q[h]] + 1; q.push(k); } } return D; }
const memo = new Map();
function doMapa(seed, q) {
  const W = q.W, ch = JSON.stringify(q); let c = memo.get(ch);
  if (!c) { const w = Uint8Array.from(q.w, Number), al = [...q.frutas, q.fim]; c = { w, al, D: al.map(p => passos(w, W, p[0], p[1])) }; if (memo.size > 30) memo.clear(); memo.set(ch, c); }
  const r = rng(seed + 71), m = { W, w: c.w, gx: q.fim[0] + .5, gy: q.fim[1] + .5 }, b = { x: q.ini[0] + .5 + (r() - .5) * .3, y: q.ini[1] + .5 + (r() - .5) * .3, a: r() * 6.28 }, falta = c.al.map((_, i) => i), H = q.cac.map(p => ({ x: p[0] + .5, y: p[1] + .5, a: 0 })), n = c.al.length;
  let t = 0, feito = 0, ult = q.ini[1] * W + q.ini[0], alvo = -1, base = 1, bd = 1; const mira = () => { alvo = falta.length > 1 ? falta.slice(0, -1).reduce((p, i) => c.D[i][ult] < c.D[p][ult] ? i : p, falta[0]) : falta[0]; base = Math.max(1, c.D[alvo][ult]); bd = base; }; mira();
  return { m, b, criado: true, trail: [], score: 0, fit: 0, done: false, get frutas() { return falta.filter(i => i < n - 1).map(i => c.al[i]); }, cac: H,
    obs(o) { see(o, b, m); const D = c.D[alvo]; let v = ult; for (let i = 0; i < 2; i++) for (const d of [1, -1, W, -W]) if (D[v + d] >= 0 && D[v + d] < D[v]) { v += d; break; } smell(o, b, v % W + .5, (v / W | 0) + .5, 'alvoL', 'alvoF'); let h = null, d = 1e9; for (const x of H) { const k = Math.hypot(x.x - b.x, x.y - b.y); if (k < d) { d = k; h = x; } } if (h) smell(o, b, h.x, h.y, 'perL', 'perF', 8); else o.perL = o.perF = 0; },
    act(o) { t++; move(b, m, o.lado, speed(o)); const k = (b.y | 0) * W + (b.x | 0); if (!m.w[k]) ult = k; for (const h of H) { const D = passosAte(c, m, ult), hk = (h.y | 0) * W + (h.x | 0); let best = hk; for (const d of [1, -1, W, -W]) if (D[hk + d] >= 0 && D[hk + d] < D[best]) best = hk + d; const tx = best % W + .5, ty = (best / W | 0) + .5, dd = Math.hypot(tx - h.x, ty - h.y) || 1; h.a = Math.atan2(ty - h.y, tx - h.x); h.x += (tx - h.x) / dd * Math.min(dd, .11); h.y += (ty - h.y) / dd * Math.min(dd, .11); if (Math.hypot(h.x - b.x, h.y - b.y) < .5) { this.done = true; return; } }
      const d = c.D[alvo][ult]; if (d < bd) bd = d; if (d === 0) { feito++; falta.splice(falta.indexOf(alvo), 1); if (!falta.length) { this.done = true; this.score = 1; this.fit = 1 - .1 * t / 700; return; } mira(); } this.fit = .9 * (feito + 1 - bd / base) / n; } };
}
const passosAte = (c, m, k) => { c.P = c.P || new Map(); let D = c.P.get(k); if (!D) { D = passos(m.w, m.W, k % m.W, k / m.W | 0); c.P.set(k, D); } return D; };
function limpaMapa(q) {
  if (!q || !Number.isInteger(q.W) || q.W < 7 || q.W > 21 || typeof q.w !== 'string' || q.w.length !== q.W * q.W || /[^01]/.test(q.w)) throw Error('Mapa inválido');
  const W = q.W, w = [...q.w]; for (let i = 0; i < W; i++) w[i] = w[(W - 1) * W + i] = w[i * W] = w[i * W + W - 1] = '1';
  const p = v => { if (!Array.isArray(v) || !Number.isInteger(v[0]) || !Number.isInteger(v[1]) || v[0] < 1 || v[1] < 1 || v[0] > W - 2 || v[1] > W - 2) throw Error('Há algo fora do mapa'); if (w[v[1] * W + v[0]] !== '0') throw Error('Há algo dentro da parede'); return [v[0], v[1]]; };
  const o = { W, w: w.join(''), ini: p(q.ini), fim: p(q.fim), frutas: (q.frutas || []).slice(0, 8).map(p), cac: (q.cac || []).slice(0, 3).map(p) }, D = passos(Uint8Array.from(o.w, Number), W, o.ini[0], o.ini[1]);
  if (String(o.ini) === String(o.fim)) throw Error('Começo e saída estão no mesmo lugar'); for (const [x, y] of [o.fim, ...o.frutas]) if (D[y * W + x] < 0) throw Error('Não há caminho até a saída ou até uma fruta'); return o;
}
const MUNDOS = {
  labirinto: { n: 'Labirinto', d: 'Ache a saída. Depois ele é testado em labirintos que nunca viu.', sens: ['esq', 'fre', 'dir', 'alvoL', 'alvoF'], outs: ['lado', 'andar'], T: 420, cases: [11, 12, 13, 14, 15], need: .9,
    make(seed) { const m = maze(seed, 5), b = { x: 1.5, y: 1.5, a: m.w[m.W + 2] ? Math.PI / 2 : 0 }, d0 = m.D[m.W + 1]; let bd = d0; return { m, b, trail: [], score: 0, done: false, fit: 0, t: 0, obs(o) { see(o, b, m); smell(o, b, m.gx, m.gy, 'alvoL', 'alvoF'); }, act(o) { this.t++; move(b, m, o.lado, speed(o)); const d = m.D[(b.y | 0) * m.W + (b.x | 0)]; if (d >= 0 && d < bd) bd = d; this.fit = .8 * (1 - bd / d0); if (d === 0) { this.done = true; this.score = 1; this.fit = 1 - .2 * this.t / 420; } } }; } },
  comida: { n: 'Caça à comida', d: 'Coma 12 frutas antes do tempo acabar.', sens: ['esq', 'fre', 'dir', 'alvoL', 'alvoF'], outs: ['lado', 'andar'], T: 175, cases: [1, 2, 3, 4, 5, 6], need: .9,
    make(seed) { const r = rng(seed + 77), m = room(11), b = { x: 5.5, y: 5.5, a: r() * 6.28 }, sp = () => ({ x: 1.6 + r() * 7.8, y: 1.6 + r() * 7.8 }), foods = [sp(), sp(), sp(), sp()]; let eat = 0; const near = () => foods.reduce((p, f) => Math.hypot(f.x - b.x, f.y - b.y) < Math.hypot(p.x - b.x, p.y - b.y) ? f : p); return { m, b, foods, score: 0, fit: 0, done: false, trail: [], get eat() { return eat; }, obs(o) { see(o, b, m); const f = near(); smell(o, b, f.x, f.y, 'alvoL', 'alvoF'); }, act(o) { move(b, m, o.lado, speed(o)); const f = near(); if (Math.hypot(f.x - b.x, f.y - b.y) < .5) { Object.assign(f, sp()); eat++; } this.score = Math.min(1, eat / 12); this.fit = eat / 12; if (eat >= 12) this.done = true; } }; } },
  fuga: { n: 'Fuga', d: 'O caçador é mais rápido, mas faz curva mal. Sobreviva.', sens: ['esq', 'fre', 'dir', 'perL', 'perF'], outs: ['lado', 'andar'], T: 300, cases: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], need: .85,
    make(seed) { const r = rng(seed + 191), m = room(13), b = { x: 6.5, y: 6.5, a: r() * 6.28 }, h = { x: r() < .5 ? 1.6 : 11.4, y: 1.6 + r() * 9.8, a: 0 }; let t = 0; return { m, b, hunter: h, score: 0, fit: 0, done: false, trail: [], obs(o) { see(o, b, m); smell(o, b, h.x, h.y, 'perL', 'perF', 12); }, act(o) { t++; move(b, m, o.lado, speed(o)); let d = Math.atan2(b.y - h.y, b.x - h.x) - h.a; d = Math.atan2(Math.sin(d), Math.cos(d)); move(h, m, clamp(d, -.09, .09) / .45, .28); this.score = this.fit = t / 300; if (Math.hypot(h.x - b.x, h.y - b.y) < .55) { this.done = true; if (t < 300) this.score = this.fit = t / 300; } } }; } },
  vara: { n: 'Equilibrar a vara', d: 'Empurre o carrinho para a vara não cair.', sens: ['pos', 'vel', 'ang', 'gir'], outs: ['lado'], T: 400, cases: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], need: .95,
    make(seed) { const r = rng(seed + 5), q = () => (r() - .5) * .4; let x = q(), v = q(), a = q(), g = q(), t = 0; return { cart: true, score: 0, fit: 0, done: false, get x() { return x; }, get a() { return a; }, obs(o) { o.pos = x / 2.4; o.vel = v / 2; o.ang = a * 4; o.gir = g / 2; }, act(o) { t++; const F = 10 * clamp(o.lado, -1, 1), c = Math.cos(a), s = Math.sin(a), k = (F + .05 * g * g * s) / 1.1, aa = (9.8 * s - c * k) / (.5 * (4 / 3 - .1 * c * c / 1.1)), xa = k - .05 * aa * c / 1.1; x += .02 * v; v += .02 * xa; a += .02 * g; g += .02 * aa; if (Math.abs(x) > 2.4 || Math.abs(a) > .35) this.done = true; this.score = this.fit = t / 400; } }; } },
  memoria: { n: 'Lembrar a pista', d: 'A luz pisca no começo e some. No fim, vire para o lado dela.', sens: ['luz', 'cruz', 'fixo'], outs: ['lado'], T: 60, cases: [0, 1, 2, 3, 4, 5], need: .95,
    make(seed) { const alvo = seed % 2 ? 1 : -1, L = 14 + (seed * 7 % 5) * 5; let t = 0, y = 0; return { choice: true, L, alvo, score: 0, fit: 0, done: false, get t() { return t; }, get y() { return y; }, obs(o) { o.luz = t < 5 ? alvo : 0; o.cruz = t >= L ? 1 : 0; o.fixo = 1; }, act(o) { if (t >= L) { y = clamp(o.lado, -1, 1); this.done = true; this.score = y * alvo > .2 ? 1 : 0; this.fit = (1 + y * alvo) / 2; } t++; } }; } },
  luzes: { n: 'Duas luzes', d: 'Vire à direita só se as luzes forem diferentes. Impossível sem uma peça especial no caminho.', sens: ['luz', 'luz2', 'fixo'], outs: ['lado'], T: 8, cases: [0, 1, 2, 3], need: .95,
    make(seed) { const A = seed & 1, B = seed >> 1 & 1, alvo = A ^ B ? 1 : -1; let t = 0, y = 0; return { choice: true, two: [A, B], L: 6, alvo, score: 0, fit: 0, done: false, get t() { return t; }, get y() { return y; }, obs(o) { o.luz = A; o.luz2 = B; o.fixo = 1; }, act(o) { t++; if (t > 6) { y = clamp(o.lado, -1, 1); this.done = true; this.score = y * alvo > .2 ? 1 : 0; this.fit = (1 + y * alvo) / 2; } } }; } },
  escuro: { n: 'Labirinto no escuro', d: 'Ele não sabe onde é a saída. Só sente as paredes.', sens: ['esq', 'fre', 'dir'], outs: ['lado', 'andar'], T: 420, cases: [21, 22, 23, 24, 25], need: .85,
    make(seed) { return labir(seed, 4, false); } },
  chave: { n: 'Chave e porta', d: 'Pegue a chave e só depois vá até a porta. Encostar na porta sem a chave acaba com tudo.', sens: ['alvoL', 'alvoF', 'portaL', 'portaF', 'pegou'], outs: ['lado', 'andar'], T: 220, cases: [1, 2, 3, 4, 5, 6, 7, 8], need: .85,
    make(seed) { const r = rng(seed + 311), m = room(11), q = () => ({ x: 1.8 + r() * 7.4, y: 1.8 + r() * 7.4 }), b = { x: 5.5, y: 5.5, a: r() * 6.28 }, k = q(); let p = q(); for (let i = 0; i < 30 && Math.hypot(p.x - k.x, p.y - k.y) < 4; i++) p = q(); const d0 = Math.hypot(b.x - k.x, b.y - k.y), d1 = Math.hypot(p.x - k.x, p.y - k.y); let t = 0, pulso = 0, mk = d0, mp = d1; return { m, b, key: k, door: p, tem: false, score: 0, fit: 0, done: false, trail: [], obs(o) { smell(o, b, k.x, k.y, 'alvoL', 'alvoF'); smell(o, b, p.x, p.y, 'portaL', 'portaF'); o.pegou = pulso; pulso = 0; }, act(o) { t++; move(b, m, o.lado, speed(o)); const dk = Math.hypot(b.x - k.x, b.y - k.y), dp = Math.hypot(b.x - p.x, b.y - p.y); if (!this.tem) { mk = Math.min(mk, dk); this.fit = .4 * (1 - mk / d0); if (dp < .8) { this.done = true; this.fit *= .5; return; } if (dk < .55) { this.tem = true; pulso = 1; mp = dp; } } else { mp = Math.min(mp, dp); this.fit = .4 + .4 * (1 - mp / d1); if (dp < .55) { this.done = true; this.score = 1; this.fit = 1 - .15 * t / 220; } } } }; } },
  pular: { n: 'Pular buracos', d: 'O chão corre cada vez mais rápido. Pule na hora certa.', sens: ['dist', 'vel', 'alt'], outs: ['lado'], rot: { lado: 'Pular' }, T: 400, cases: [1, 2, 3, 4, 5, 6], need: .9,
    make(seed) { const r = rng(seed + 47), H = []; let x = 9; for (let i = 0; i < 24; i++) { const L = 1.1 + r() * 1.1; H.push([x, x + L]); x += L + 5.5 + r() * 5; } let X = 0, y = 0, vy = 0, t = 0; return { jump: true, H, score: 0, fit: 0, done: false, get X() { return X; }, get y() { return y; }, obs(o) { const h = H.find(q => q[1] > X); o.dist = h ? clamp(1 - (h[0] - X) / 6, 0, 1) : 0; o.vel = (t / 400); o.alt = y; }, act(o) { t++; X += .2 + .16 * t / 400; if (y <= 0 && o.lado > .3) vy = .34; if (vy || y > 0) { y += vy; vy -= .045; } if (y <= 0) { y = 0; vy = 0; if (H.some(h => X > h[0] + .1 && X < h[1] - .1)) this.done = true; } this.fit = t / 400; this.score = t >= 400 ? 1 : 0; } }; } },
  pouso: { n: 'Pouso suave', d: 'Desça a nave na plataforma, devagar e no lugar certo.', sens: ['pos', 'vel', 'alt', 'cai'], outs: ['lado', 'andar'], rot: { andar: 'Motor' }, T: 260, cases: [1, 2, 3, 4, 5, 6, 7, 8], need: .85,
    make(seed) { const r = rng(seed + 613); let x = (r() - .5) * 6, y = 8 + r() * 2, vx = (r() - .5) * .1, vy = 0, t = 0; const x0 = Math.abs(x) + 1; return { land: true, score: 0, fit: 0, done: false, get x() { return x; }, get y() { return y; }, fogo: 0, emp: 0, obs(o) { o.pos = x / 4; o.vel = vx * 6; o.alt = y / 10; o.cai = vy * 5; }, act(o) { t++; const f = clamp(o.andar, 0, 1); this.fogo = f; this.emp = clamp(o.lado, -1, 1); vy += -.006 + .013 * f; vx += .005 * this.emp; vx *= .995; x += vx; y += vy; if (y <= 0) { y = 0; this.done = true; const v = Math.abs(vy), ok = v < .09 && Math.abs(x) < .8 && Math.abs(vx) < .09; this.score = ok ? 1 : 0; this.fit = ok ? 1 : .35 * clamp(1 - (v - .06) / .3, 0, 1) + .35 * clamp(1 - Math.abs(x) / x0, 0, 1) + .1 * clamp(1 - Math.abs(vx) * 5, 0, 1); } else { this.fit = .12 * clamp(1 - Math.abs(x) / x0, 0, 1) + .1 * clamp(1 - y / 10, 0, 1); if (Math.abs(x) > 6 || y > 13) { this.done = true; this.fit = 0; } } } }; } },
  contar: { n: 'Contar as luzes', d: 'A luz pisca algumas vezes. Com três ou mais, vire à direita. Com menos, à esquerda.', sens: ['luz', 'cruz', 'fixo'], outs: ['lado'], T: 70, cases: [0, 1, 2, 3, 4, 5, 6, 7], need: .95,
    make(seed) { const r = rng(seed + 88), n = 1 + seed % 4, on = new Set(); let q = 2; for (let i = 0; i < n; i++) { on.add(q); on.add(q + 1); q += 4 + (r() * 6 | 0); } const L = Math.max(q + 2, 24 + (r() * 10 | 0)), alvo = n >= 3 ? 1 : -1; let t = 0, y = 0; return { choice: true, conta: n, L, alvo, score: 0, fit: 0, done: false, get acesa() { return on.has(t); }, get t() { return t; }, get y() { return y; }, obs(o) { o.luz = on.has(t) ? 1 : 0; o.cruz = t >= L ? 1 : 0; o.fixo = 1; }, act(o) { if (t >= L) { y = clamp(o.lado, -1, 1); this.done = true; this.score = y * alvo > .1 ? 1 : 0; this.fit = (1 + y * alvo) / 2; } t++; } }; } },
  remo: { n: 'Remar', d: 'Uma remada de cada lado, no ritmo. Não há nada para ver: o ritmo tem de vir de dentro.', sens: ['fixo'], outs: ['lado'], rot: { lado: 'Remo' }, T: 200, cases: [1, 2, 3], need: .95,
    make(seed) { let x = 0, v = 0, a = 0, lado = 0, seg = 0, t = 0; const vento = .001 * (seed % 5); return { boat: true, score: 0, fit: 0, done: false, get x() { return x; }, get a() { return a; }, get lado() { return lado; }, get seg() { return seg; }, obs(o) { o.fixo = 1; }, act(o) { t++; const s = o.lado > .3 ? 1 : o.lado < -.3 ? -1 : 0; if (s && s !== lado) { if (seg >= 3 && lado) v += .13 * Math.min(seg, 7) / 7; lado = s; seg = 0; } else if (s) { seg++; if (seg <= 7) v += .004; else v *= .93; } a += (lado * Math.min(seg, 12) * .05 - a) * .2; v = v * .955 - vento; if (v < 0) v = 0; x += v; this.fit = Math.min(1, x / 26); this.score = x >= 26 ? 1 : x / 26 * .9; if (x >= 26) { this.done = true; this.score = this.fit = 1; } } }; } },
  criado: { n: 'Mundo criado', d: 'Um mundo desenhado por alguém. Pegue as frutas e chegue na saída.', sens: ['esq', 'fre', 'dir', 'alvoL', 'alvoF', 'perL', 'perF'], outs: ['lado', 'andar'], T: 700, cases: [1, 2, 3, 4], need: .85,
    make(seed, q) { return doMapa(seed, q && q.mapa || MAPA); } },
};
const MAPA = {"W":11,"w":"1111111111110001000001101010111011010001000110111110101100000101011110101010110001000101101111111011000000000111111111111","ini":[1,1],"fim":[9,9],"frutas":[[5,1],[5,5]],"cac":[]};
const TESTE = { contar: Array.from({ length: 16 }, (_, i) => 40 + i), remo: [4, 5, 6, 7], memoria: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15], luzes: [0, 1, 2, 3] };
const testes = w => TESTE[w] || Array.from({ length: 20 }, (_, i) => 1001 + i);
const provaFinal = w => w === 'luzes' ? [0, 1, 2, 3] : Array.from({ length: 50 }, (_, i) => 2001 + i);
function olha(e, o, t, op, r) { e.obs(o); if (!op) return; if (op.sem) o[op.sem] = 0; if (op.ruido) for (const k in o) o[k] += (r() - .5) * 2 * op.ruido; if (op.apagao && t % 14 >= 7) for (const k in o) o[k] = 0; }
function life(net, P, w, seed, op) { const e = MUNDOS[w].make(seed, op), s = state(net, seed + 1), r = rng(seed + 9), o = {}, out = {}; for (let t = 0; t < MUNDOS[w].T && !e.done; t++) { olha(e, o, t, op, r); step(net, P, s, o, out); e.act(out); } return e; }
function evalP(net, P, w, seeds, op, prazo) { let f = 0, s = 0, lo = 1; for (const k of seeds) { if (prazo && Date.now() > prazo) throw Error('O cérebro demorou demais para ser conferido'); const e = life(net, P, w, k, op); f += e.fit; s += e.score; if (e.fit < lo) lo = e.fit; } f /= seeds.length; if (TESTE[w]) f = (f + lo) / 2; return { fit: f, score: s / seeds.length }; }

// ---------- Treinos: pedem candidatos, recebem notas ----------
const TREINOS = { evolucao: 'Evolução', encosta: 'Subida de encosta', nuvem: 'Nuvem de palpites' };
function trainer(net, w, metodo, P0, seed, op) {
  const r = rng(seed || 1), n = net.nP, gs = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.2832 * r()), N = 40;
  const T = { gen: 0, best: null, fit: -1, score: 0, metodo, casos: (op && op.casos || MUNDOS[w].cases).slice() }; let cheio = 0, pop = [], i = 0, res = [], sg = .6, mu = Float64Array.from(P0), sd = new Float64Array(n).fill(1);
  const zero = P0.every(v => v === 0), mut = (p, s, q) => p.map(v => r() < q ? clamp(v + gs() * s, -6, 6) : v);
  const ask = () => {
    if (metodo === 'nuvem') return Array.from({ length: N }, (_, k) => k === 0 && T.best ? T.best : mu.map((m, j) => clamp(m + sd[j] * gs(), -6, 6)));
    if (!T.gen) return Array.from({ length: N }, (_, k) => k === 0 ? Float64Array.from(P0) : mut(P0, zero ? 1.2 : .4, 1));
    if (metodo === 'encosta') return Array.from({ length: N }, () => mut(T.best, sg * (.2 + r()), Math.max(.15, 2 / n)));
    const el = res.slice(0, 10).map(q => q[1]); return Array.from({ length: N }, (_, k) => { if (k < 4) return el[k]; if (k > 37) return mut(P0, 1.5, 1); const a = el[r() * 10 | 0], b = el[r() * 10 | 0], c = r() < .5 ? a.map((v, j) => r() < .5 ? v : b[j]) : a; return mut(c, sg * (.15 + r()), .35); });
  };
  pop = ask();
  T.one = () => { // avalia um candidato; true quando fecha uma geração
    const p = pop[i], e = evalP(net, p, w, T.casos, op); res[i] = [e.fit, p, e.score]; if (++i < pop.length) return false;
    res.sort((a, b) => b[0] - a[0]); const up = res[0][0] > T.fit + 1e-9; if (up) { T.fit = res[0][0]; T.best = res[0][1]; T.score = res[0][2]; } sg = clamp(sg * (up ? 1.1 : .93), .05, 1);
    if (metodo === 'nuvem') { const el = res.slice(0, 10); for (let j = 0; j < n; j++) { let m = 0, v = 0; el.forEach(q => m += q[1][j] / 10); el.forEach(q => v += (q[1][j] - m) ** 2 / 10); mu[j] = m; sd[j] = Math.max(.08, .3 * sd[j] + .7 * Math.sqrt(v)); } }
    T.gen++; pop = ask();
    // acertou tudo no treino: entram casos novos, senão ele só decora
    if (!TESTE[w] && T.casos.length < 16 && T.score >= .97 && ++cheio >= 6) { cheio = 0; T.casos.push(101 + T.casos.length, 102 + T.casos.length); const e = evalP(net, T.best, w, T.casos, op); T.fit = e.fit; T.score = e.score; T.mudou = true; }
    res = []; i = 0; return true;
  };
  T.imigra = p => { if (p && p.length === n && metodo !== 'nuvem') pop[pop.length - 1] = Float64Array.from(p); };
  return T;
}

// ---------- Cérebros prontos ----------
// Tamanho: uma medida só para o placar. Fórmula comprida e bloco também contam, para ninguém esconder um cérebro num neurônio.
function tamanho(g) { let t = g.edges.length; const rg = L => (L || []).length * 3; t += rg(g.rules); for (const q of g.groups || []) t += rg(q.rules); for (const n of g.nodes) if (n.k !== 'in') { t += Math.max(0, compile(n.f || 'tanh(x)').ops - 2) + rg(n.rules); if (n.k === 'n') t += 3; if (n.k === 'out' && n.agg && n.agg !== 'soma') t++; } return t; }
const num = (v, d, a, b) => { v = Number(v); return Number.isFinite(v) ? clamp(v, a, b) : d; };
const regras = L => (Array.isArray(L) ? L : []).slice(0, 12).filter(r => r && Object.hasOwn(WHEN, r.w) && Object.hasOwn(DO, r.a)).map(r => ({ w: r.w, op: r.op === '<' ? '<' : '>', v: num(r.v, 0, -999, 999), a: r.a, q: num(r.q, 1, -999, 999) }));
// Tudo que vem de fora (arquivo, servidor, colagem) passa por aqui antes de virar cérebro.
function limpa(g, maxN = 120, maxE = 1500) {
  if (!g || !Array.isArray(g.nodes) || !Array.isArray(g.edges)) throw Error('Isso não parece um cérebro');
  if (g.nodes.length > maxN || g.edges.length > maxE) throw Error(`Cérebro grande demais: o limite aqui é de ${maxN} peças e ${maxE} ligações`);
  const G = { groups: (Array.isArray(g.groups) ? g.groups : []).slice(0, 40).map(q => ({ id: String(q.id).slice(0, 30), nome: String(q.nome || 'Camada').slice(0, 40), rules: regras(q.rules) })), rules: regras(g.rules) }, ids = new Set(), gi = new Set(G.groups.map(q => q.id)), chaves = new Set();
  G.nodes = g.nodes.map(n => { const k = n.k === 'in' || n.k === 'out' ? n.k : 'n', o = { id: String(n.id).slice(0, 30), k, x: Math.round(num(n.x, 100, -5000, 5000)), y: Math.round(num(n.y, 100, -5000, 5000)), b: num(n.b, 0, -10, 10) }; if (ids.has(o.id)) throw Error('Há neurônios repetidos'); ids.add(o.id); if (k !== 'n') { if (!Object.hasOwn(k === 'in' ? SENS : OUTS, n.key)) throw Error('Sensor desconhecido'); if (chaves.has(k + n.key)) throw Error('Há sensores repetidos'); chaves.add(k + n.key); o.key = n.key; } if (k !== 'in') { o.f = String(n.f || 'tanh(x)').slice(0, 200); compile(o.f); o.agg = Object.hasOwn(AGG, n.agg) ? n.agg : 'soma'; } if (k === 'n') { o.nome = String(n.nome || 'Neurônio').slice(0, 40); o.rules = regras(n.rules); if (gi.has(n.g)) o.g = n.g; } return o; });
  const vi = new Set(), tipo = new Map(G.nodes.map(n => [n.id, n.k])); G.edges = g.edges.filter(e => e && ids.has(e.a) && ids.has(e.b) && tipo.get(e.a) !== 'out' && tipo.get(e.b) !== 'in' && !vi.has(e.a + '>' + e.b) && vi.add(e.a + '>' + e.b)).map(e => ({ a: e.a, b: e.b, w: num(e.w, 0, -10, 10) })); return G;
}
// ---------- Desafio do dia: igual para o mundo todo, virando à meia-noite UTC ----------
const RODA = [['memoria', {}], ['pular', {}], ['labirinto', { ruido: .1 }], ['fuga', { ruido: .25 }], ['contar', {}], ['vara', { sem: 'vel' }], ['remo', {}], ['comida', { apagao: 1 }], ['luzes', {}], ['pouso', {}], ['escuro', {}], ['vara', { apagao: 1 }], ['chave', {}], ['fuga', { semDireto: 1 }], ['labirinto', { semDireto: 1 }], ['pular', { ruido: .1 }], ['vara', { semDireto: 1 }], ['comida', { sem: 'alvoF' }]];
const dizRegra = o => o.semDireto ? 'Proibido ligar sensor direto no músculo.' : o.ruido ? 'Os sensores estão tremendo.' : o.apagao ? 'A energia dos sensores cai e volta o tempo todo.' : o.sem ? `O sensor "${SENS[o.sem]}" quebrou.` : '';
const minimo = w => MUNDOS[w].need - .15; // folga entre a prova daqui e a secreta do servidor
const hojeUTC = () => new Date().toISOString().slice(0, 10);
function desafio(dia) { const n = Math.floor(Date.parse(dia + 'T00:00:00Z') / 864e5); if (!Number.isFinite(n)) throw Error('Dia inválido'); const [w, o] = RODA[((n - 20816) % RODA.length + RODA.length) % RODA.length], fixo = !!TESTE[w]; return { dia, n: n - 20815, w, op: { ...o, casos: fixo ? MUNDOS[w].cases : MUNDOS[w].cases.map((_, i) => n * 50 + i) }, regra: dizRegra(o) }; }
function podeNoDesafio(g, op) { if (op && op.semDireto) { const T = new Map(g.nodes.map(n => [n.id, n.k])); if (g.edges.some(e => T.get(e.a) === 'in' && T.get(e.b) === 'out')) return 'Hoje é proibido ligar um sensor direto no músculo. Passe por um neurônio.'; } return ''; }
let uid = 1; const id = () => 'n' + (Date.now() % 1e7).toString(36) + (uid++).toString(36);
const peca = n => PECAS.find(p => p.n === n);
function novo(w, forma) {
  const M = MUNDOS[w], g = { nodes: [], edges: [], groups: [], rules: [] }, ed = (a, b) => { if (!g.edges.some(e => e.a === a.id && e.b === b.id)) g.edges.push({ a: a.id, b: b.id, w: 0 }); };
  const H = Math.max(440, M.sens.length * 84), col = (n, i) => 40 + (H - 80) * (n < 2 ? .5 : i / (n - 1));
  const add = o => { const n = { id: id(), b: 0, ...o }; g.nodes.push(n); return n; };
  const I = M.sens.map((k, i) => add({ k: 'in', key: k, x: 90, y: col(M.sens.length, i) })), O = M.outs.map((k, i) => add({ k: 'out', key: k, x: 760, y: M.outs.length < 2 ? H / 2 : 140 + 160 * i }));
  const mid = (p, x, y, g2) => { const q = peca(p); return add({ k: 'n', nome: q.n, agg: q.agg, f: q.f, x, y, rules: [], ...(g2 ? { g: g2 } : {}) }); };
  const all = (A, B) => A.forEach(a => B.forEach(b => ed(a, b)));
  if (forma === 'vazio') return g;
  if (forma === 'direto') { all(I, O); return g; }
  if (forma === 'camadas') { g.groups.push({ id: 'g1', nome: 'Camada 1', rules: [] }, { id: 'g2', nome: 'Camada 2', rules: [] }); const A = [0, 1, 2, 3].map(i => mid('Suave', 300, col(4, i), 'g1')), B = [0, 1, 2].map(i => mid('Suave', 530, 40 + col(3, i) * .82, 'g2')); all(I, A); all(A, B); all(B, O); return g; }
  if (forma === 'laco') { g.groups.push({ id: 'g1', nome: 'Laço', rules: [] }); const A = [0, 1, 2].map(i => mid('Suave', 340 + 130 * (i % 2), 90 + 130 * i, 'g1')); all(I, A); all(A, O); ed(A[0], A[1]); ed(A[1], A[2]); ed(A[2], A[0]); A.forEach(a => ed(a, a)); return g; }
  if (forma === 'teia') { const r = rng(Date.now() % 99991), A = Array.from({ length: 8 }, (_, i) => mid(PECAS[r() * PECAS.length | 0].n, 230 + 140 * (i % 4) + r() * 40, 90 + 220 * (i >> 2) + r() * 60)); I.forEach(a => { ed(a, A[r() * 8 | 0]); ed(a, A[r() * 8 | 0]); }); A.forEach(a => { for (let k = 0; k < 2; k++) ed(a, A[r() * 8 | 0]); }); O.forEach(o => { ed(A[r() * 8 | 0], o); ed(A[r() * 8 | 0], o); ed(A[r() * 8 | 0], o); }); return g; }
  // padrão: dois neurônios no meio
  const ms = w === 'memoria' ? ['Trava', 'Suave'] : w === 'contar' ? ['Contador', 'Suave'] : w === 'remo' ? ['Relógio'] : w === 'chave' ? ['Trava', 'Suave', 'Suave', 'Suave'] : w === 'luzes' ? ['Suave', 'Suave'] : ['Suave', 'Suave'], A = ms.map((p, i) => mid(p, w === 'chave' && i ? 520 : 400, ms.length > 2 ? 60 + 110 * i : ms.length < 2 ? 220 : 130 + 180 * i)); all(I, A); if (w === 'chave') A.slice(1).forEach(b => ed(A[0], b)); all(A, O); if (!TESTE[w]) all(I, O); return g;
}
G.Motor = { minimo, tamanho, num, regras, limpa, limpaMapa, APEL, desafio, hojeUTC, podeNoDesafio, olha, TESTE, RODA, MAPA, clamp, rng, compile, FN, VAR, AGG, PECAS, SENS, OUTS, WHEN, DO, build, params, writeParams, state, step, MUNDOS, testes, provaFinal, evalP, trainer, TREINOS, novo, id, peca };
if (typeof module !== 'undefined') module.exports = G.Motor;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
