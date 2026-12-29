// Desenho dos mundos. A criatura é a marca Hemisférios com olhos.
(function (G) {
const TINTA = { fundo: '#fbf8ef', parede: '#14161f', corpo: '#14161f', alvo: '#0047ab', claro: '#8fa9e8', perigo: '#b3261e', texto: '#4e5160' };
function criatura(c, x, y, a, R, T, cor) {
  c.save(); c.translate(x, y); c.rotate(a); c.lineCap = 'round'; c.lineWidth = R * .42; c.strokeStyle = cor || T.corpo;
  c.beginPath(); c.arc(0, 0, R, .45, Math.PI - .45); c.stroke(); c.beginPath(); c.arc(0, 0, R, Math.PI + .45, -.45); c.stroke();
  c.fillStyle = T.alvo; c.beginPath(); c.arc(0, 0, R * .36, 0, 7); c.fill();
  for (const s of [-1, 1]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(R * .82, s * R * .5, R * .3, 0, 7); c.fill(); c.fillStyle = '#14161f'; c.beginPath(); c.arc(R * .92, s * R * .5, R * .15, 0, 7); c.fill(); }
  c.restore();
}
function caca(c, h, s, T) { c.save(); c.translate(h.x * s, h.y * s); c.rotate(h.a); c.fillStyle = T.perigo; c.beginPath(); c.moveTo(s * .45, 0); c.lineTo(-s * .34, s * .36); c.lineTo(-s * .16, 0); c.lineTo(-s * .34, -s * .36); c.closePath(); c.fill(); c.restore(); }
// Miniaturas para a galeria (só números entram no SVG)
function mini(g) { const N = (g && g.nodes || []).slice(0, 120); if (!N.length) return ''; const x = N.map(n => +n.x || 0), y = N.map(n => +n.y || 0), a = Math.min(...x), b = Math.min(...y), w = Math.max(...x) - a || 1, h = Math.max(...y) - b || 1, P = new Map(N.map(n => [n.id, [30 + ((+n.x || 0) - a) / w * 260, 26 + ((+n.y || 0) - b) / h * 128]])); return '<svg viewBox="0 0 320 180" aria-hidden="true">' + (g.edges || []).slice(0, 400).map(e => { const p = P.get(e.a), q = P.get(e.b); return p && q ? `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="${e.w < 0 ? '#14161f' : '#0047ab'}" stroke-width="${(1 + Math.min(3, Math.abs(+e.w || 0))).toFixed(1)}" opacity=".6"/>` : ''; }).join('') + N.map(n => { const p = P.get(n.id); return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="9" fill="${n.k === 'n' ? '#0047ab' : '#fbf8ef'}" stroke="#14161f" stroke-width="3"/>`; }).join('') + '</svg>'; }
function miniMapa(q) { const W = +q.W || 11, k = 180 / W; let s = '<svg viewBox="0 0 320 180" aria-hidden="true"><g transform="translate(70 0)">'; for (let i = 0; i < W * W; i++) if (String(q.w)[i] === '1') s += `<rect x="${(i % W * k).toFixed(1)}" y="${((i / W | 0) * k).toFixed(1)}" width="${(k + .4).toFixed(1)}" height="${(k + .4).toFixed(1)}" fill="#14161f"/>`; const p = (v, c, r) => v ? `<circle cx="${((+v[0] + .5) * k).toFixed(1)}" cy="${((+v[1] + .5) * k).toFixed(1)}" r="${(k * r).toFixed(1)}" fill="${c}"/>` : ''; return s + (q.frutas || []).slice(0, 8).map(f => p(f, '#8fa9e8', .3)).join('') + (q.cac || []).slice(0, 3).map(f => p(f, '#b3261e', .34)).join('') + p(q.fim, '#0047ab', .38) + p(q.ini, '#1f7a4d', .3) + '</g></svg>'; }
function mundo(c, W, H, e, T) {
  T = T || TINTA; c.fillStyle = T.fundo; c.fillRect(0, 0, W, H);
  if (e.cart) {
    const g = H * .72, k = W / 5.4, x = W / 2 + e.x * k; c.strokeStyle = T.parede; c.lineWidth = 3; c.beginPath(); c.moveTo(W * .04, g); c.lineTo(W * .96, g); c.stroke();
    c.lineCap = 'round'; c.lineWidth = 10; c.strokeStyle = T.alvo; const L = H * .42, tx = x + Math.sin(e.a) * L, ty = g - 34 - Math.cos(e.a) * L; c.beginPath(); c.moveTo(x, g - 34); c.lineTo(tx, ty); c.stroke();
    c.fillStyle = T.claro; c.beginPath(); c.arc(tx, ty, 11, 0, 7); c.fill(); criatura(c, x, g - 22, e.a > 0 ? 0 : Math.PI, 17, T); return;
  }
  if (e.jump) {
    const g = H * .7, k = W / 13, x0 = W * .25, X = v => x0 + (v - e.X) * k; c.strokeStyle = T.parede; c.lineWidth = 8; c.lineCap = 'round'; let p = e.X - 6; c.beginPath(); for (const h of e.H) { if (h[1] < e.X - 6) { p = h[1]; continue; } if (h[0] > e.X + 12) break; c.moveTo(X(p), g); c.lineTo(X(h[0]), g); c.moveTo(X(h[0]), g); c.lineTo(X(h[0]), H * .95); c.moveTo(X(h[1]), g); c.lineTo(X(h[1]), H * .95); p = h[1]; } c.moveTo(X(p), g); c.lineTo(X(Math.max(p, e.X + 12)), g); c.stroke();
    const caiu = e.done && e.score < 1; criatura(c, x0, g - 22 - e.y * k + (caiu ? 40 : 0), caiu ? 1 : -Math.min(.5, e.y * .3), 17, T); return;
  }
  if (e.land) {
    const g = H * .88, k = H / 13, x = W / 2 + e.x * k, y = g - 20 - e.y * k; c.strokeStyle = T.parede; c.lineWidth = 3; c.beginPath(); c.moveTo(0, g); c.lineTo(W, g); c.stroke(); c.lineWidth = 9; c.lineCap = 'round'; c.strokeStyle = T.alvo; c.beginPath(); c.moveTo(W / 2 - .8 * k, g); c.lineTo(W / 2 + .8 * k, g); c.stroke();
    if (!e.done) { c.strokeStyle = T.claro; c.lineWidth = 7; if (e.fogo > .05) { c.beginPath(); c.moveTo(x, y + 22); c.lineTo(x, y + 24 + e.fogo * 26); c.stroke(); } if (Math.abs(e.emp) > .1) { c.beginPath(); c.moveTo(x - Math.sign(e.emp) * 24, y); c.lineTo(x - Math.sign(e.emp) * (26 + 14 * Math.abs(e.emp)), y); c.stroke(); } } criatura(c, x, y, e.done && !e.score ? 2.4 : -Math.PI / 2, 17, T); return;
  }
  if (e.boat) {
    const y = H * .55, x = W * .12 + Math.min(1, e.x / 26) * W * .74; c.fillStyle = T.claro; c.fillRect(0, y + 14, W, H); c.strokeStyle = T.parede; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 60; i++) { const X = i * W / 60, Y = y + 14 + Math.sin(i * .9 - e.x * 3) * 3; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke(); c.beginPath(); c.moveTo(W * .88, y + 14); c.lineTo(W * .88, y - 70); c.lineTo(W * .96, y - 56); c.lineTo(W * .88, y - 42); c.fillStyle = T.alvo; c.fill(); c.stroke();
    c.save(); c.translate(x, y + 8); c.rotate(e.a * .4); criatura(c, 0, -18, 0, 14, T); c.fillStyle = T.fundo; c.lineWidth = 4; c.beginPath(); c.moveTo(-34, 0); c.quadraticCurveTo(0, 34, 34, 0); c.closePath(); c.fill(); c.stroke(); if (e.lado) { const q = Math.min(e.seg, 6) / 6; c.strokeStyle = T.alvo; c.lineWidth = 6; c.beginPath(); c.moveTo(0, -4); c.lineTo(e.lado * 40 * (1 - q * .7) + 16, 30); c.stroke(); } c.restore(); return;
  }
  if (e.choice) {
    const y = H * .56, x0 = W * .13, x1 = W * .72, p = Math.min(1, e.t / e.L); c.strokeStyle = T.parede; c.lineWidth = 3; c.lineJoin = 'round';
    const h = H * .1, w2 = W * .15; c.beginPath(); c.moveTo(x0 - 24, y - h); c.lineTo(x1, y - h); c.lineTo(x1, H * .14); c.moveTo(x1 + w2, H * .14); c.lineTo(x1 + w2, H * .94); c.moveTo(x1, H * .94); c.lineTo(x1, y + h); c.lineTo(x0 - 24, y + h); c.closePath; c.stroke();
    const lamp = (X, Y, on) => { c.beginPath(); c.arc(X, Y, H * .05, 0, 7); c.fillStyle = on ? T.alvo : T.fundo; c.fill(); c.lineWidth = 3; c.strokeStyle = T.parede; c.stroke(); if (on) { c.strokeStyle = T.claro; c.lineWidth = 4; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(X + Math.cos(a) * H * .075, Y + Math.sin(a) * H * .075); c.lineTo(X + Math.cos(a) * H * .1, Y + Math.sin(a) * H * .1); c.stroke(); } } };
    if (e.conta) lamp(W * .32, H * .25, e.acesa); else if (e.two) { lamp(W * .22, H * .25, e.two[0]); lamp(W * .42, H * .25, e.two[1]); } else { lamp(W * .2, H * .25, e.t <= 5 && e.alvo < 0); lamp(W * .2, H * .87, e.t <= 5 && e.alvo > 0); }
    const gx = x1 + w2 / 2, gy = e.alvo < 0 ? H * .22 : H * .86; c.fillStyle = T.alvo; c.beginPath(); c.arc(gx, gy, H * .028, 0, 7); c.fill();
    const end = e.done, cx = end ? gx : x0 + (gx - x0) * p, cy = end ? y + e.y * H * .24 : y; criatura(c, cx, cy, end ? (e.y > 0 ? 1 : -1) * Math.PI / 2 * Math.min(1, Math.abs(e.y) * 2) : 0, H * .055, T); return;
  }
  const m = e.m, s = Math.min(W, H) / m.W, ox = (W - s * m.W) / 2, oy = (H - s * m.W) / 2; c.save(); c.translate(ox, oy); c.fillStyle = T.parede;
  if (e.hunter || e.foods || e.key) { c.lineWidth = 3; c.strokeStyle = T.parede; c.beginPath(); c.roundRect(s * .8, s * .8, s * (m.W - 1.6), s * (m.W - 1.6), s * .5); c.stroke(); }
  else { // paredes ligadas em traço grosso
    c.strokeStyle = T.parede; c.lineWidth = s * .5; c.lineCap = 'round'; c.beginPath(); for (let y = 0; y < m.W; y++) for (let x = 0; x < m.W; x++) if (m.w[y * m.W + x]) { const X = (x + .5) * s, Y = (y + .5) * s; if (x + 1 < m.W && m.w[y * m.W + x + 1]) { c.moveTo(X, Y); c.lineTo(X + s, Y); } if (y + 1 < m.W && m.w[(y + 1) * m.W + x]) { c.moveTo(X, Y); c.lineTo(X, Y + s); } } c.stroke();
    c.fillStyle = T.alvo; c.beginPath(); c.arc(m.gx * s, m.gy * s, s * .3, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = T.claro; c.beginPath(); c.arc(m.gx * s, m.gy * s, s * .46, 0, 7); c.stroke();
  }
  if (e.key) { const q = e.door; c.lineWidth = 4; c.strokeStyle = T.parede; c.fillStyle = e.tem ? T.alvo : T.fundo; c.beginPath(); c.roundRect((q.x - .42) * s, (q.y - .55) * s, .84 * s, 1.1 * s, [s * .4, s * .4, 4, 4]); c.fill(); c.stroke(); c.fillStyle = T.parede; c.beginPath(); c.arc((q.x + .2) * s, q.y * s, s * .07, 0, 7); c.fill(); if (!e.tem) { const x = e.key.x * s, y = e.key.y * s; c.strokeStyle = T.alvo; c.lineWidth = s * .13; c.beginPath(); c.arc(x - s * .22, y, s * .16, 0, 7); c.moveTo(x - s * .06, y); c.lineTo(x + s * .4, y); c.lineTo(x + s * .4, y + s * .18); c.moveTo(x + s * .22, y); c.lineTo(x + s * .22, y + s * .16); c.stroke(); } }
  if (e.criado) { for (const f of e.frutas) { c.fillStyle = T.claro; c.strokeStyle = T.parede; c.lineWidth = 2.5; c.beginPath(); c.arc((f[0] + .5) * s, (f[1] + .5) * s, s * .2, 0, 7); c.fill(); c.stroke(); } for (const h of e.cac) caca(c, h, s, T); }
  const b = e.b, tr = e.trail; if (!e.done || !tr.length) tr.push([b.x, b.y]); c.strokeStyle = T.claro; c.lineWidth = Math.max(2, s * .1); c.setLineDash([1, s * .25]); c.lineCap = 'round'; c.beginPath(); tr.slice(-260).forEach((p, i) => i ? c.lineTo(p[0] * s, p[1] * s) : c.moveTo(p[0] * s, p[1] * s)); c.stroke(); c.setLineDash([]);
  if (e.foods) for (const f of e.foods) { c.fillStyle = T.alvo; c.beginPath(); c.arc(f.x * s, f.y * s, s * .24, 0, 7); c.fill(); }
  if (e.hunter) caca(c, e.hunter, s, T);
  criatura(c, b.x * s, b.y * s, b.a, s * (e.hunter || e.foods || e.key ? .4 : .27), T); c.restore();
}
G.Desenho = { mini, miniMapa, mundo, criatura, TINTA };
})(typeof window !== 'undefined' ? window : globalThis);
