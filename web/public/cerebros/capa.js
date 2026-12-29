// Capa: cabeça viva, criatura aprendendo do zero, prévias.
(function () {
const M = Motor, $ = i => document.getElementById(i), calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
const N = [[558, 228, 60, 2], [735, 161, 36, 0], [948, 235, 52, 1], [776, 297, 33, 0], [458, 385, 48, 1], [702, 435, 60, 1], [921, 397, 37, 2], [443, 520, 32, 0], [568, 606, 43, 2], [694, 659, 32, 0], [851, 592, 45, 1]].map(([x, y, r, c]) => ({ x, y, X: x, Y: y, vx: 0, vy: 0, r, c, l: 0 }));
const E = [[0, 1], [1, 2], [1, 3], [3, 2], [3, 5], [0, 4], [0, 5], [4, 5], [4, 7], [7, 5], [7, 8], [8, 5], [8, 9], [9, 10], [10, 5], [10, 6], [6, 5], [6, 2]], C = ['#fbf8ef', '#0047ab', '#8fa9e8'];
const g = $('cn'), NS = 'http://www.w3.org/2000/svg', mk = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); g.append(e); return e; };
const L = E.map(() => mk('line', {})), B = N.map((n, i) => { const c = mk('circle', { r: n.r, fill: C[n.c] }); c.dataset.i = i; return c; }); let sin = [], pega = -1, rato = null, f = 0;
const dispara = (i, de) => { N[i].l = 1; E.forEach(([a, b]) => { const j = a === i ? b : b === i ? a : -1; if (j >= 0 && j !== de && N[j].l < .3 && sin.length < 40 && Math.random() < .6) sin.push({ a: i, b: j, t: 0, el: mk('circle', { r: 13, class: 'sg' }) }); }); };
const s = $('cabeca'), pos = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse());
s.addEventListener('pointerdown', e => { const i = e.target.dataset?.i; if (i == null) return; pega = +i; s.setPointerCapture(e.pointerId); dispara(pega); }); s.addEventListener('pointermove', e => rato = pos(e)); for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, () => pega = -1); s.addEventListener('pointerleave', () => rato = null);
function cabeca() {
  f++; if (!calmo && f % 110 === 1) dispara(Math.random() * N.length | 0);
  N.forEach((n, i) => { if (i === pega && rato) { n.x += (rato.x - n.x) * .4; n.y += (rato.y - n.y) * .4; n.vx = n.vy = 0; } else { let ax = (n.X - n.x) * .03, ay = (n.Y - n.y) * .03; if (rato && pega < 0) { const dx = n.x - rato.x, dy = n.y - rato.y, d = Math.hypot(dx, dy) || 1; if (d < 170) { ax += dx / d * (170 - d) * .012; ay += dy / d * (170 - d) * .012; if (d < n.r && n.l < .1) dispara(i); } } if (!calmo) { ax += Math.sin(f * .017 + i * 2) * .03; ay += Math.cos(f * .021 + i * 3) * .03; } n.vx = (n.vx + ax) * .88; n.vy = (n.vy + ay) * .88; n.x += n.vx; n.y += n.vy; } n.l *= .95; B[i].setAttribute('cx', n.x.toFixed(1)); B[i].setAttribute('cy', n.y.toFixed(1)); B[i].setAttribute('r', (n.r * (1 + n.l * .16)).toFixed(1)); });
  E.forEach(([a, b], i) => { L[i].setAttribute('x1', N[a].x); L[i].setAttribute('y1', N[a].y); L[i].setAttribute('x2', N[b].x); L[i].setAttribute('y2', N[b].y); });
  sin = sin.filter(q => { q.t += .03; const a = N[q.a], b = N[q.b]; if (q.t >= 1) { q.el.remove(); if (Math.random() < .5) dispara(q.b, q.a); else N[q.b].l = 1; return false; } q.el.setAttribute('cx', a.x + (b.x - a.x) * q.t); q.el.setAttribute('cy', a.y + (b.y - a.y) * q.t); return true; });
}
const T = { fundo: '#0047ab', parede: '#fbf8ef', corpo: '#fbf8ef', alvo: '#8fa9e8', claro: '#8fa9e8', perigo: '#fff' };
let net, tr, P, e, es, k = 0, pausa = 0, pronto = 0, nota = 0; const ob = {}, ou = {};
function novo() { e = M.MUNDOS.labirinto.make(M.testes('labirinto')[k++ % 20]); e.trail = []; e.tt = 0; es = M.state(net, k); }
function zera() { const g = M.novo('labirinto', 'padrao'); net = M.build(g); P = M.params(g); tr = M.trainer(net, 'labirinto', 'evolucao', P, Math.random() * 1e6 | 0); pronto = 0; nota = 0; novo(); }
const fala = () => $('dfala').textContent = nota >= .85 ? 'Aprendeu a andar em labirintos que nunca viu.' : nota >= .4 ? 'Já entendeu que parede não se atravessa.' : tr.gen > 2 ? 'Bate muito a cabeça, mas está pegando o jeito.' : 'Ele nunca viu um labirinto.';
function demo() {
  if (!pronto) { const t = performance.now(), a = tr.fit; while (performance.now() - t < 5) if (tr.one()) { if (tr.fit > a || tr.mudou) { tr.mudou = false; P = tr.best; nota = M.evalP(net, P, 'labirinto', M.testes('labirinto')).score; } if (nota >= .85) pronto = 1; $('dg').textContent = tr.gen; $('dp').textContent = Math.round(nota * 100) + '%'; fala(); break; } if (tr.gen > 250) zera(); }
  for (let i = 0; i < 2; i++) { if (pausa > 0) { if (!--pausa) { novo(); if (pronto && ++pronto > 9) zera(); } } else { e.obs(ob); M.step(net, P, es, ob, ou); e.act(ou); if (++e.tt > 420) e.done = true; if (e.done) pausa = 70; } }
  const [x, W, H] = App.tela($('dc')); Desenho.mundo(x, W, H, e, T);
}
const mapa = App.mapaEx(); function mini() { const [c, W, H] = App.tela($('mc')), q = Math.min(W / 640, H / 380), X = p => W / 2 + (p.x - 420) * q * 1.35, Y = p => H / 2 + (p.y - 300) * q * .8; c.clearRect(0, 0, W, H); const I = new Map(mapa.n.map(n => [n.id, n])); c.strokeStyle = '#14161f'; c.lineWidth = 2.5; mapa.l.forEach(l => { const a = I.get(l[0]), b = I.get(l[1]); c.beginPath(); c.moveTo(X(a), Y(a)); c.lineTo(X(b), Y(b)); c.stroke(); }); mapa.n.forEach((n, i) => { c.beginPath(); c.arc(X(n), Y(n), 13 * q + 5, 0, 7); c.fillStyle = C[i % 3]; c.fill(); c.lineWidth = 3; c.stroke(); c.font = '600 14px "Hanken Grotesk",sans-serif'; c.textAlign = 'center'; c.fillStyle = '#14161f'; c.strokeStyle = '#fbf8ef'; c.lineWidth = 5; c.strokeText(TR(n.nome), X(n), Y(n) + 13 * q + 23); c.fillText(TR(n.nome), X(n), Y(n) + 13 * q + 23); c.strokeStyle = '#14161f'; }); }
const cfg = Vida.EXEMPLO(), S = Vida.criar(cfg); for (let i = 0; i < 200; i++) S.passo();
const vis = new Set(), io = new IntersectionObserver(q => q.forEach(i => i.isIntersecting ? vis.add(i.target.id) : vis.delete(i.target.id))); for (const i of ['cabeca', 'dc', 'mc', 'vc']) io.observe($(i)); zera(); let t = 0;
(function laco() { requestAnimationFrame(laco); if (App.vista !== 'inicio') return; t++; if (vis.has('cabeca')) cabeca(); if (vis.has('dc')) demo(); if (vis.has('mc') && t % 30 === 1) mini(); if (vis.has('vc') && t % 2) { S.passo(); const [x, W, H] = App.tela($('vc')); Vida.desenha(x, W, H, S, cfg); } })();
cabeca();
})();
