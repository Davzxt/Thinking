// Vida por regras: sem rede neural. Cada ser lê a própria lista "quando / faz" de cima para baixo.
(function (G) {
const QUANDO = { fome: 'sente fome', cheio: 'está cheio', comida: 'vê comida', igual: 'vê um igual', dif: 'vê outra espécie', so: 'está sozinho', multidao: 'está na multidão', parede: 'encosta na borda', noite: 'é noite', dia: 'é dia', velho: 'fica velho', novo: 'acabou de nascer', acaso: 'o acaso decide', sempre: 'sempre' };
const FAZ = { comer: 'vai até a comida', juntar: 'anda até o igual', separar: 'se afasta dos iguais', fugir: 'foge da outra espécie', cacar: 'persegue a outra espécie', atacar: 'morde quem está perto', parar: 'fica parado', dormir: 'dorme e gasta menos', correr: 'corre em frente', girar: 'anda em círculos', dividir: 'se divide em dois', dar: 'divide a energia', plantar: 'planta comida', brilhar: 'brilha' };
let [DANO, GANHO, ESPERA] = [20, 8, 60];
const LX = 160, LY = 90, QK = Object.keys(QUANDO), FK = Object.keys(FAZ);
const CORES = ['#0047ab', '#14161f', '#8fa9e8', '#b3261e'];
const EXEMPLO = () => ({ comida: 5, mut: 4, vel: 1, dia: 1, volta: 1, especies: [
  { nome: 'Pastores', cor: 0, n: 30, regras: [['cheio', 'dividir'], ['fome', 'comer'], ['dif', 'fugir'], ['multidao', 'separar'], ['noite', 'dormir'], ['comida', 'comer'], ['igual', 'juntar']] },
  { nome: 'Caçadores', cor: 3, n: 8, regras: [['cheio', 'dividir'], ['multidao', 'separar'], ['fome', 'cacar'], ['noite', 'dormir'], ['acaso', 'cacar']] },
  { nome: 'Jardineiros', cor: 2, n: 18, regras: [['cheio', 'dividir'], ['acaso', 'plantar'], ['multidao', 'separar'], ['comida', 'comer'], ['so', 'juntar']] } ] });
function limpa(v) {
  if (!v || !Array.isArray(v.especies)) throw Error('Isso não parece uma vida por regras');
  const num = (x, d, a, b) => { x = Number(x); return Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : d; };
  return { comida: num(v.comida, 5, 0, 12), mut: num(v.mut, 4, 0, 60), vel: num(v.vel, 1, 1, 6), dia: +!!v.dia, volta: +!!v.volta, especies: v.especies.slice(0, 4).map(e => ({ nome: String(e?.nome || 'Espécie').slice(0, 30), cor: num(e?.cor, 0, 0, 3) | 0, n: num(e?.n, 10, 1, 60) | 0, regras: (Array.isArray(e?.regras) ? e.regras : []).slice(0, 10).filter(r => Array.isArray(r) && Object.hasOwn(QUANDO, r[0]) && Object.hasOwn(FAZ, r[1])).map(r => [r[0], r[1]]) })) };
}
function criar(cfg, R) {
  R = R || Math.random; const S = { t: 0, food: [], seres: [], hist: [], mutados: 0, voltas: 0, nasc: 0, mortes: 0 };
  const be = (e, x, y, en, rg, ger) => ({ e, x, y, a: R() * 6.28, en, id: 0, idade: 0, vida: 1400 + R() * 900, r: rg, ger: ger || 0, luz: 0 });
  cfg.especies.forEach((s, i) => { for (let k = 0; k < s.n; k++) S.seres.push(be(i, R() * LX, R() * LY, 45 + R() * 25, s.regras.map(q => q.slice()))); });
  const comida = (x, y) => S.food.length < 260 && S.food.push({ x: x ?? R() * LX, y: y ?? R() * LY }); for (let i = 0; i < 90; i++) comida();
  S.noite = () => cfg.dia && Math.sin(S.t / 220) < -.2;
  S.passo = () => {
    S.t++; const nt = S.noite(); for (let i = 0; i < 4; i++) if (R() < cfg.comida * (nt ? .035 : .06)) comida();
    const L = S.seres, novos = [];
    for (const b of L) {
      if (b.en <= 0) continue; b.idade++; if (b.pausa > 0) b.pausa--; let ig = null, di = null, dg = 1e9, dd = 1e9, viz = 0;
      for (const o of L) { if (o === b || o.en <= 0) continue; const q = (o.x - b.x) ** 2 + (o.y - b.y) ** 2; if (q > 196) continue; if (o.e === b.e) { if (q < 36) viz++; if (q < dg) { dg = q; ig = o; } } else if (q < dd) { dd = q; di = o; } }
      let f = null, df = 324; for (const o of S.food) { const q = (o.x - b.x) ** 2 + (o.y - b.y) ** 2; if (q < df) { df = q; f = o; } }
      const ok = { fome: b.en < 45, cheio: b.en > 80, comida: !!f, igual: !!ig, dif: !!di, so: !ig, multidao: viz >= 3, parede: b.x < 2 || b.y < 2 || b.x > LX - 2 || b.y > LY - 2, noite: nt, dia: !nt, velho: b.idade > b.vida * .5, novo: b.idade < 60, sempre: true };
      let v = .32, vira = (R() - .5) * .5, gasto = .07, moveu = false; b.luz *= .9;
      const rumo = (o, s) => { let d = Math.atan2(o.y - b.y, o.x - b.x) + (s < 0 ? Math.PI : 0) - b.a; vira = Math.max(-.35, Math.min(.35, Math.atan2(Math.sin(d), Math.cos(d)))); };
      for (const [q, z] of b.r) { // uma ação de movimento por passo; as outras se somam
        if (!(q === 'acaso' ? R() < .03 : ok[q])) continue;
        if (z === 'dividir') { if (b.en > 60 && L.length + novos.length < 420) { b.en /= 2; const rg = b.r.map(x => x.slice()); if (R() * 100 < cfg.mut) { S.mutados++; const i = R() * (rg.length + 1) | 0; if (i === rg.length) { if (rg.length < 10) rg.push([QK[R() * QK.length | 0], FK[R() * FK.length | 0]]); } else rg[i][R() < .5 ? 0 : 1] = 0, rg[i] = [rg[i][0] || QK[R() * QK.length | 0], rg[i][1] || FK[R() * FK.length | 0]]; } novos.push(be(b.e, b.x + R() - .5, b.y + R() - .5, b.en, rg, b.ger + 1)); S.nasc++; } continue; }
        if (z === 'dar') { if (ig && dg < 16 && b.en > ig.en + 6) { b.en -= 3; ig.en += 3; } continue; }
        if (z === 'plantar') { if (b.en > 45) { b.en -= 11; comida(b.x + R() * 6 - 3, b.y + R() * 6 - 3); } continue; }
        if (z === 'brilhar') { b.luz = 1; continue; }
        if (z === 'atacar') { if (di && dd < 6 && !(b.pausa > 0)) { di.en -= DANO; b.en += GANHO; b.pausa = ESPERA; } continue; }
        if (moveu) continue;
        if (z === 'comer') { if (!f) continue; rumo(f, 1); v = .5; } else if (z === 'juntar') { if (!ig) continue; rumo(ig, 1); v = .4; } else if (z === 'separar') { if (!ig) continue; rumo(ig, -1); v = .45; }
        else if (z === 'fugir') { if (!di) continue; rumo(di, -1); v = .62; gasto = .11; } else if (z === 'cacar') { if (!di) continue; rumo(di, 1); v = .6; gasto = .1; if (dd < 5 && !(b.pausa > 0)) { di.en -= DANO; b.en += GANHO; b.pausa = ESPERA; } }
        else if (z === 'parar') { v = 0; gasto = .045; } else if (z === 'dormir') { v = 0; gasto = .02; } else if (z === 'correr') { v = .75; vira *= .2; gasto = .13; } else if (z === 'girar') { vira = .16; v = .45; }
        moveu = true;
      }
      b.a += vira; b.x += Math.cos(b.a) * v; b.y += Math.sin(b.a) * v; if (b.x < 1 || b.x > LX - 1 || b.y < 1 || b.y > LY - 1) { b.x = Math.max(1, Math.min(LX - 1, b.x)); b.y = Math.max(1, Math.min(LY - 1, b.y)); b.a = Math.atan2(LY / 2 - b.y, LX / 2 - b.x) + (R() - .5); }
      b.en -= gasto; if (f && df < 3) { const i = S.food.indexOf(f); if (i >= 0) { S.food.splice(i, 1); b.en += 13; } } b.en = Math.min(b.en, 120); if (b.idade > b.vida) b.en = 0;
    }
    S.seres = L.filter(b => b.en > 0 || (S.mortes++, false)).concat(novos);
    if (cfg.volta && S.t % 300 === 0) cfg.especies.forEach((s, i) => { if (s.regras.length && !S.seres.some(b => b.e === i)) { S.voltas++; const x = R() * LX, y = R() * LY; for (let k = 0; k < 5; k++) S.seres.push(be(i, x + R() * 4, y + R() * 4, 60, s.regras.map(q => q.slice()))); } });
    if (S.t % 15 === 0) { S.hist.push(cfg.especies.map((_, i) => S.seres.reduce((n, b) => n + (b.e === i), 0))); if (S.hist.length > 240) S.hist.shift(); }
  };
  return S;
}
function desenha(c, W, H, S, cfg) {
  const k = W / LX, n = S.noite(); c.fillStyle = n ? '#12307a' : '#f1ebdb'; c.fillRect(0, 0, W, H); c.fillStyle = n ? '#8fa9e8' : '#1f7a4d'; for (const f of S.food) { c.beginPath(); c.arc(f.x * k, f.y * k, .55 * k, 0, 7); c.fill(); }
  for (const b of S.seres) { const R = (.8 + b.en / 100) * k, cor = CORES[cfg.especies[b.e]?.cor ?? 0]; if (b.luz > .1) { c.globalAlpha = .35; c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x * k, b.y * k, R * 2.4, 0, 7); c.fill(); c.globalAlpha = 1; }
    c.fillStyle = n && cor === '#14161f' ? '#000' : cor; c.beginPath(); c.ellipse(b.x * k, b.y * k, R * 1.25, R, b.a, 0, 7); c.fill(); if (n) { c.strokeStyle = '#fbf8ef'; c.lineWidth = 1; c.stroke(); } const ex = b.x * k + Math.cos(b.a) * R * .7, ey = b.y * k + Math.sin(b.a) * R * .7; c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, R * .38, 0, 7); c.fill(); c.fillStyle = '#14161f'; c.beginPath(); c.arc(ex + Math.cos(b.a) * R * .12, ey + Math.sin(b.a) * R * .12, R * .19, 0, 7); c.fill(); }
}
G.Vida = { ajuste: a => { [DANO, GANHO, ESPERA] = a; }, QUANDO, FAZ, CORES, EXEMPLO, limpa, criar, desenha, LX, LY };
if (typeof module !== 'undefined') module.exports = G.Vida;
})(typeof window !== 'undefined' ? window : globalThis);
