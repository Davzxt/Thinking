// Cena 3D com cara de ilustração: cor chapada, uma sombra só e contorno de tinta.
// Um cérebro de 256 neurônios que se desmonta e vira neurônio, laço, camadas, labirinto e, no fim, a marca.
import * as T from './lib/three.module.min.js';

export const COR = { tinta: 0x14161f, cobalto: 0x0047ab, ceu: 0x8fa9e8, marfim: 0xfbf8ef, perigo: 0xb3261e, fundo: 0x12307a };
const rgb = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
const lim = (v, a, b) => v < a ? a : v > b ? b : v, suave = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); }, mist = (a, b, t) => a + (b - a) * t;
function dado(s) { return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- materiais ----------
const V_COMUM = `
#ifdef USE_INSTANCING
attribute vec3 cor;
#define MM (modelViewMatrix * instanceMatrix)
#else
uniform vec3 uCor;
#define MM modelViewMatrix
#endif
`;
export function tinta(cor, faces) { // faces: caixa com topo claro e lados em azul, como num bloco impresso
  return new T.ShaderMaterial({
    uniforms: { uCor: { value: new T.Vector3(...rgb(cor ?? 0xffffff)) }, luz: { value: new T.Vector3(-.45, .62, .64).normalize() } }, defines: faces ? { FACES: 1 } : {},
    vertexShader: V_COMUM + 'varying vec3 vC, vN, vO; void main(){\n#ifdef USE_INSTANCING\nvC = cor;\n#else\nvC = uCor;\n#endif\nvO = normal; vN = mat3(MM) * normal; gl_Position = projectionMatrix * MM * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 luz; varying vec3 vC, vN, vO; void main(){
      #ifdef FACES
      vec3 c = vO.z > .5 ? vC : abs(vO.x) > .5 ? vec3(.561,.663,.910) : vec3(0.,.278,.671); gl_FragColor = vec4(c, 1.);
      #else
      float d = dot(normalize(vN), luz); float a = fwidth(d); gl_FragColor = vec4(mix(vC * vec3(.74,.77,.86), vC, smoothstep(-.12 - a, -.12 + a, d)), 1.);
      #endif
    }`,
  });
}
export function contorno(px) {
  return new T.ShaderMaterial({
    side: T.BackSide, uniforms: { esp: { value: .003 }, uCor: { value: new T.Vector3(...rgb(COR.tinta)) } }, userData: { px },
    vertexShader: V_COMUM.replace('attribute vec3 cor;', '') + 'uniform float esp; attribute vec3 liso; void main(){ vec4 mv = MM * vec4(position, 1.); vec3 n = mat3(MM) * liso; float l = length(n); if (l > 1e-6) mv.xyz += n / l * esp * -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(.078, .086, .122, 1.); }',
  });
}
const alisa = (g, centro) => { g.setAttribute('liso', centro ? new T.BufferAttribute(Float32Array.from(g.attributes.position.array), 3) : g.attributes.normal); return g; };
const ajustaTinta = (mats, H, fov) => mats.forEach(m => m.uniforms.esp.value = m.userData.px * 2 * Math.tan(fov * Math.PI / 360) / H);
function lote(geo, n, mats) { // instâncias com contorno, dividindo as mesmas matrizes
  const g = new T.Group(), c = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); geo.setAttribute('cor', c); const a = new T.InstancedMesh(geo, mats[0], n), b = new T.InstancedMesh(geo, mats[1], n); b.instanceMatrix = a.instanceMatrix; a.instanceMatrix.setUsage(T.DynamicDrawUsage); a.frustumCulled = b.frustumCulled = false; g.add(b, a);
  return { g, a, c, n: k => { a.count = b.count = k; }, muda: () => { a.instanceMatrix.needsUpdate = true; } };
}
const peca = (geo, cor, ct) => { const g = new T.Group(); alisa(geo); g.add(new T.Mesh(geo, ct), new T.Mesh(geo, tinta(cor))); return g; };

// ---------- a criatura (a marca Hemisférios, com olhos) ----------
export function criatura(corpo, miolo, ct) {
  const g = new T.Group(), arco = () => new T.TorusGeometry(1, .24, 12, 28, 2.24), a = peca(arco(), corpo, ct), b = peca(arco(), corpo, ct); a.rotation.z = .45; b.rotation.z = Math.PI + .45; const m = peca(new T.SphereGeometry(.4, 20, 14), miolo, ct); g.add(a, b, m);
  for (const s of [-1, 1]) { const o = peca(new T.SphereGeometry(.3, 16, 12), 0xffffff, ct); o.position.set(.86, s * .5, .3); const p = new T.Mesh(new T.SphereGeometry(.15, 12, 8), new T.MeshBasicMaterial({ color: COR.tinta })); p.position.set(1.02, s * .5, .46); g.add(o, p); } g.userData.miolo = m; return g;
}

// ---------- formações ----------
export const N = 256; const CORES = [COR.marfim, COR.cobalto, COR.ceu, COR.tinta].map(rgb);
function formacoes() {
  const r = dado(11), F = [];
  const vizinhos = (P, k, max) => { const E = [], v = new Set(); P.forEach((p, i) => P.map((q, j) => [(p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2, j]).sort((a, b) => a[0] - b[0]).slice(1, k + 1).forEach(([d, j]) => { const c = Math.min(i, j) + '-' + Math.max(i, j); if (d < max * max && !v.has(c)) { v.add(c); E.push([i, j]); } })); return E; };
  { // cérebro de perfil, olhando para a direita
    const el = (x, y, a, b, c, d) => 1 - ((x - a) / c) ** 2 - ((y - b) / d) ** 2, fundo = (x, y) => Math.max(el(x, y, .64, .40, .31, .31), el(x, y, .38, .38, .32, .31), el(x, y, .57, .62, .27, .16), el(x, y, .23, .70, .15, .12), y > .6 && y < .93 ? .25 - Math.abs(x - .38) * 4 : -1), P = [];
    while (P.length < N) { let b = null, m = -1; for (let t = 0; t < 14; t++) { const x = r(), y = r(), f = fundo(x, y); if (f <= 0) continue; const z = (r() * 2 - 1) * Math.sqrt(f) * .3, p = [(x - .5) * 2.1, (.47 - y) * 2.1, z * 2.1]; let d = 9; for (const q of P) d = Math.min(d, (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2); if (d > m) { m = d; b = p; } } if (b) P.push(b); }
    P.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2); F.push({ P, S: P.map((_, i) => i % 11 === 0 ? .092 : i % 3 === 0 ? .066 : .045), C: P.map((_, i) => [1, 0, 2, 0, 1, 2, 0][i % 7]), E: vizinhos(P, 3, .42) });
  }
  { // um neurônio só
    const P = [[-.12, 0, 0]], S = [.44], E = [], G = []; for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + .3; G.push({ p: [-.12 + Math.cos(a) * .4, Math.sin(a) * .4, (r() - .5) * .3], a, e: (r() - .5) * .8, s: .1, de: 0, n: 0 }); }
    while (P.length < N && G.length) { const g = G.shift(), i = P.length; P.push(g.p); S.push(g.s); E.push([g.de, i]); const pas = .105, a = g.a + (r() - .5) * .5, e = g.e * .8 + (r() - .5) * .5, q = d => ({ p: [g.p[0] + Math.cos(a + d) * pas, g.p[1] + Math.sin(a + d) * pas, g.p[2] + Math.sin(e) * pas * .7], a: a + d, e, s: Math.max(.026, g.s * .9), de: i, n: g.n + 1 }); if (g.n < 13) { if (g.n % 4 === 3 && G.length < 40) G.push(q(.5), q(-.5)); else G.push(q(0)); } }
    while (P.length < N) { const i = 1 + P.length % 200, q = P[i]; P.push([q[0], q[1], q[2]]); S.push(.02); } F.push({ P, S, C: P.map(() => 1), E });
  }
  { // laço: a saída volta para a entrada
    const P = Array.from({ length: N }, (_, i) => { const t = i / N * 6.2832; return [(Math.sin(t) + 2 * Math.sin(2 * t)) * .37, (Math.cos(t) - 2 * Math.cos(2 * t)) * .37, -Math.sin(3 * t) * .42]; }), E = P.map((_, i) => [i, (i + 1) % N]); for (let i = 0; i < N; i += 9) E.push([i, (i + 85) % N]); F.push({ P, S: P.map((_, i) => i % 16 === 0 ? .1 : i % 4 === 0 ? .058 : .036), C: P.map((_, i) => i % 16 === 0 ? 1 : i % 4 === 0 ? 0 : 2), E });
  }
  { // camadas
    const P = Array.from({ length: N }, (_, i) => { const c = i >> 6, k = i & 63; return [(c - 1.5) * .72, ((k >> 3) - 3.5) * .235, ((k & 7) - 3.5) * .235]; }), E = []; for (let i = 0; i < 192; i++) if (i % 2 === 0) for (let k = 0; k < 2; k++) E.push([i, ((i >> 6) + 1) * 64 + lim((i & 63) + ((r() * 5 | 0) - 2) * 8 + (r() * 3 | 0) - 1, 0, 63)]); F.push({ P, S: P.map(() => .068), C: P.map((_, i) => [0, 1, 2, 0][i >> 6]), E });
  }
  F.push({ P: P0(), S: Array(N).fill(.05), C: Array(N).fill(0), E: [] }); // labirinto: preenchido ao vivo
  { // a marca
const P = [[0, 0, 0]], S = [.31]; for (let i = 1; i < N; i++) { const l = i % 2, n = i >> 1, a = -1.12 + n / 127 * 2.24 + (l ? Math.PI : 0); P.push([Math.cos(a), Math.sin(a), 0]); S.push(.185); } F.push({ P, S, C: P.map((_, i) => i ? 3 : 1), E: [] });
  }
  return F;
}
const P0 = () => Array.from({ length: N }, () => [0, 0, 0]);
function paredes(m) { // cada pedaço de parede vira uma fila de neurônios
  const W = m.W, L = [], k = 2 / W; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (m.w[y * W + x]) { L.push([x, y]); if (x + 1 < W && m.w[y * W + x + 1]) L.push([x + .5, y]); if (y + 1 < W && m.w[(y + 1) * W + x]) L.push([x, y + .5]); } return Array.from({ length: N }, (_, i) => { const [x, y] = L[i % L.length]; return [(x + .5) * k - 1, 1 - (y + .5) * k, i >= L.length ? .13 : 0]; });
}

// layout: centro na tela (0 a 1), tamanho em relação à altura, giro
const LARGO = [null, { c: [.735, .5], t: .335, r: [-.15, .3, 0] }, { c: [.31, .5], t: .34, r: [.25, .2, 0] }, { c: [.735, .5], t: .265, r: [.3, -.55, 0] }, { c: [.70, .49], t: .39, r: [-.72, 0, .0] }, { c: [.5, .3], t: .2, r: [0, 0, 0] }];
const ALTO = [null, { c: [.5, .29], t: .24, r: [-.15, .35, 0] }, { c: [.5, .29], t: .21, r: [.25, .2, 0] }, { c: [.5, .29], t: .2, r: [.32, -.62, 0] }, { c: [.5, .29], t: .23, r: [-.6, 0, 0] }, { c: [.5, .3], t: .17, r: [0, 0, 0] }];

const MEIO = [{ c: [.5, .5], t: .4, r: [-.1, -.3, 0] }, { c: [.5, .5], t: .255, r: [-.1, .2, 0] }, { c: [.5, .52], t: .36, r: [.2, .2, 0] }, { c: [.5, .5], t: .3, r: [.3, -.55, 0] }, null, { c: [.5, .5], t: .34, r: [0, 0, 0] }];

export function cena(canvas, op = {}) {
  const R = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); R.outputColorSpace = T.LinearSRGBColorSpace; R.setClearColor(0, 0);
  const S = new T.Scene(), FOV = 30, cam = new T.PerspectiveCamera(FOV, 1, .1, 60); cam.position.z = 10; const g = new T.Group(); S.add(g);
  const F = formacoes(), ct = contorno(op.traco || 3.2), cf = contorno(op.traco ? op.traco * .8 : 2.6), con = lote(alisa(new T.SphereGeometry(1, 18, 13)), N, [tinta(), ct]); g.add(con.g);
  const maxE = 760, fio = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, .5, 0), new T.MeshBasicMaterial({ color: COR.tinta }), maxE); fio.frustumCulled = false; g.add(fio); fio.material.color.setRGB(...rgb(COR.tinta), T.LinearSRGBColorSpace);
  const pul = lote(alisa(new T.SphereGeometry(1, 10, 8)), 26, [tinta(), cf]); g.add(pul.g); const bic = criatura(COR.marfim, COR.ceu, cf); g.add(bic); const alvo = peca(new T.SphereGeometry(1, 20, 14), COR.ceu, cf); g.add(alvo); const rast = lote(alisa(new T.SphereGeometry(1, 8, 6)), 70, [tinta(), cf]); rast.a.parent.children[0].visible = false; for (let i = 0; i < 70; i++) rast.c.setXYZ(i, ...rgb(COR.ceu)); g.add(rast.g);
  const at = F[0].P.map(p => p.slice()), sor = dado(5), atraso = F[0].P.map(() => sor()), jeito = F[0].P.map(() => [sor() - .5, sor() - .5, sor() - .5]), emp = F[0].P.map(() => [0, 0]), M4 = new T.Matrix4(), Q = new T.Quaternion(), A = new T.Vector3(), B = new T.Vector3(), D = new T.Vector3(), UP = new T.Vector3(0, 1, 0), E3 = new T.Vector3(), Pt = Array.from({ length: 26 }, () => ({ e: null, t: 1 }));
  let W = 1, H = 1, f = 0, mx = 0, my = 0, rx = 0, ry = 0, px = -9, py = -9, alvoM = P0(), mAt = null, lay0 = { c: [.7, .45], t: .3, r: [0, 0, 0] }, vivo = true, q = 0, dpr = Math.min(1.75, devicePixelRatio || 1), lento = 0, tAnt = 0, de = -1, para = 0;
  const mede = () => { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; R.setPixelRatio(dpr); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); ajustaTinta([ct, cf], H, FOV); }; const ro = new ResizeObserver(mede); ro.observe(canvas); mede();
  const mouse = e => { const b = canvas.getBoundingClientRect(); px = (e.clientX - b.left) / b.width; py = (e.clientY - b.top) / b.height; mx = px - .5; my = py - .5; }; addEventListener('pointermove', mouse, { passive: true });
  function quadro(agora) {
    q++; const dt = Math.min(.05, (agora - tAnt) / 1000 || .016); if (tAnt && q > 20 && q < 400) { lento = lento * .95 + (agora - tAnt) * .05; if (lento > 27 && dpr > .8 && q % 40 === 0) { dpr = Math.max(.8, dpr * .8); mede(); } } tAnt = agora; const tp = calmo ? 0 : agora / 1000;
    const livre = de >= 0, i0 = livre ? de : lim(Math.floor(f), 0, 5), i1 = livre ? para : Math.min(5, i0 + 1), t = livre ? f : f - i0, X = F[i0], Y = F[i1], L = op.meio ? MEIO : W / H < .9 ? ALTO : LARGO, La = L[i0] || lay0, Lb = L[i1] || lay0, k = 2 * 10 * Math.tan(FOV * Math.PI / 360) / H, base = Math.min(H, W * 1.15), e = suave(t);
    rx += (my * .22 - rx) * .05; ry += (mx * .4 - ry) * .05; const so = 1 - e, zoom = i0 === 0 && !livre ? 1 + Math.sin(Math.PI * t) * 1.1 : 1; // do 0 para o 1 a câmera entra na cabeça
    g.position.set((mist(La.c[0], Lb.c[0], e) - .5) * W * k, (.5 - mist(La.c[1], Lb.c[1], e)) * H * k, 0); g.scale.setScalar(mist(La.t * (La === lay0 ? H : base), Lb.t * base, e) * k * zoom);
    const giro = (i, w) => i === 0 ? Math.sin(tp * .5) * .22 * w : i === 1 ? Math.sin(tp * .4) * .3 * w : i === 2 ? tp * .25 % 6.2832 * w : i === 3 ? Math.sin(tp * .35) * .35 * w : 0; g.rotation.set(mist(La.r[0], Lb.r[0], e) + rx, mist(La.r[1], Lb.r[1], e) + ry + giro(i0, so) + giro(i1, e), mist(La.r[2], Lb.r[2], e));
    const mz = i0 === 4 ? so : i1 === 4 ? e : 0; if (mz > 0 && op.env) { const en = op.env(); if (en) { if (en.m !== mAt) { mAt = en.m; alvoM = paredes(en.m); } const s = 2 / en.m.W; bic.position.set(en.b.x * s - 1, 1 - en.b.y * s, .06); bic.rotation.z = -en.b.a; bic.scale.setScalar(s * .42 * mz + 1e-4); alvo.position.set(en.m.gx * s - 1, 1 - en.m.gy * s, .06); alvo.scale.setScalar(s * (.36 + (calmo ? 0 : Math.sin(tp * 4) * .05)) * mz + 1e-4); const tr = en.trail || [], n = Math.min(70, tr.length / 5 | 0); for (let i = 0; i < n; i++) { const p = tr[tr.length - 1 - i * 5]; M4.makeScale(s * .09 * mz, s * .09 * mz, s * .09 * mz).setPosition(p[0] * s - 1, 1 - p[1] * s, .02); rast.a.setMatrixAt(i, M4); } rast.n(n); rast.muda(); } }
    bic.visible = alvo.visible = rast.g.visible = mz > .01; const P4 = F[4].P; for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) P4[i][j] += (alvoM[i][j] - P4[i][j]) * .09;
    const alto = g.scale.x; for (let i = 0; i < N; i++) { const l = suave(t * 1.55 - atraso[i] * .55), a = X.P[i], b = Y.P[i], o = Math.sin(Math.PI * l), J = jeito[i], p = at[i]; p[0] = mist(a[0], b[0], l) + J[0] * o * .9; p[1] = mist(a[1], b[1], l) + J[1] * o * .9; p[2] = mist(a[2], b[2], l) + J[2] * o * 1.1; if (!calmo && mz < .5) { p[0] += Math.sin(tp * .9 + i) * .008; p[1] += Math.cos(tp * .8 + i * 2) * .008; }
      if (mz < .3) { const sx = .5 + (g.position.x + p[0] * alto) / k / W, sy = .5 - (g.position.y + p[1] * alto) / k / H, dx = (sx - px) * W, dy = (sy - py) * H, d = Math.hypot(dx, dy), m = d < 110 ? (110 - d) / 110 * .13 : 0; emp[i][0] += (dx / (d || 1) * m - emp[i][0]) * .12; emp[i][1] += (-dy / (d || 1) * m - emp[i][1]) * .12; p[0] += emp[i][0]; p[1] += emp[i][1]; }
      const s = mist(X.S[i], Y.S[i], l) * (1 + o * .25); M4.makeScale(s, s, s).setPosition(p[0], p[1], p[2]); con.a.setMatrixAt(i, M4); const c = CORES[X.C[i]], c2 = CORES[Y.C[i]]; con.c.setXYZ(i, mist(c[0], c2[0], l), mist(c[1], c2[1], l), mist(c[2], c2[2], l)); }
    con.muda(); con.c.needsUpdate = true;
    let n = 0; const liga = (E, w) => { if (w < .02) return; for (const [a, b] of E) { if (n >= maxE) return; A.fromArray(at[a]); D.fromArray(at[b]).sub(A); const l = D.length(); if (l < 1e-4 || l > 1.6) continue; Q.setFromUnitVectors(UP, D.divideScalar(l)); const s = .0105 * w; M4.compose(A, Q, E3.set(s, l, s)); fio.setMatrixAt(n++, M4); } }; const wa = suave(1 - t * 3), wb = suave(t * 3 - 2); liga(X.E, wa); if (i1 !== i0) liga(Y.E, wb); fio.count = n; fio.instanceMatrix.needsUpdate = true;
    const Ev = wa > .5 ? X.E : wb > .5 ? Y.E : null; let c = 0; for (const s of Pt) { if (!Ev || !Ev.length) { s.e = null; continue; } s.t += dt * 1.1; if (s.t >= 1 || !s.e || s.L !== Ev) { const ant = s.e && s.L === Ev ? s.e[1] : -1, seg = ant >= 0 && Ev.filter(x => x[0] === ant); s.e = seg && seg.length ? seg[Math.random() * seg.length | 0] : Ev[Math.random() * Ev.length | 0]; s.L = Ev; s.t = 0; } const a = at[s.e[0]], b = at[s.e[1]], v = .03; M4.makeScale(v, v, v).setPosition(mist(a[0], b[0], s.t), mist(a[1], b[1], s.t), mist(a[2], b[2], s.t)); pul.a.setMatrixAt(c, M4); pul.c.setXYZ(c++, ...CORES[1]); } pul.n(calmo ? 0 : c); pul.muda(); pul.c.needsUpdate = true;
    R.render(S, cam);
  }
  // sem rolagem: troca de forma sozinho (página inicial)
  function passeia(ordem, seg) { let ini = 0, fim = false; const v = new IntersectionObserver(q => { vivo = q[0].isIntersecting; }); v.observe(canvas); requestAnimationFrame(function l(a) { if (fim) return; requestAnimationFrame(l); if (!vivo) return; ini = ini || a; if (!calmo) { const p = (a - ini) / 1000 / seg, n = Math.floor(p) % ordem.length, m = (n + 1) % ordem.length, t = lim((p % 1 - .62) / .38, 0, 1); de = ordem[n]; para = ordem[m]; f = t; } quadro(a); }); return () => { fim = true; v.disconnect(); }; }
  return { passeia, quadro, set f(v) { f = lim(v, 0, 5); }, get f() { return f; }, base0(c, t) { lay0 = { c, t, r: [0, 0, 0] }; }, fim() { ro.disconnect(); removeEventListener('pointermove', mouse); R.dispose(); }, get lento() { return lento; } };
}

// ---------- o mundo da criatura em 3D, para o laboratório ----------
export function mundo3d(canvas) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.outputColorSpace = T.LinearSRGBColorSpace; R.setClearColor(new T.Color().setRGB(...rgb(0xdfe6f8), T.LinearSRGBColorSpace), 1);
  const S = new T.Scene(), FOV = 32, cam = new T.PerspectiveCamera(FOV, 1, .1, 200), ct = contorno(2.4), cx = alisa(new T.BoxGeometry(1, 1, 1), true), mur = lote(cx, 441, [tinta(COR.marfim, true), ct]), M4 = new T.Matrix4(); S.add(mur.g); const chao = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial()); chao.material.color.setRGB(...rgb(COR.marfim), T.LinearSRGBColorSpace); S.add(chao); chao.renderOrder = -3; mur.g.children[0].renderOrder = -2; mur.g.children[0].material = contorno(2.4); mur.g.children[0].material.depthWrite = false; mur.a.renderOrder = -1; const ctm = mur.g.children[0].material; // o contorno sai antes dos blocos: só a borda de fora aparece
  const bic = criatura(COR.tinta, COR.cobalto, ct), alvo = peca(new T.SphereGeometry(.34, 20, 14), COR.cobalto, ct); S.add(bic, alvo); bic.scale.setScalar(.33); const fr = Array.from({ length: 8 }, () => { const o = peca(new T.SphereGeometry(.24, 16, 12), COR.ceu, ct); S.add(o); return o; }), ca = Array.from({ length: 3 }, () => { const o = new T.Group(), c = peca(new T.ConeGeometry(.34, .9, 5).rotateZ(-Math.PI / 2), COR.perigo, ct); o.add(c); S.add(o); return o; });
  const chv = new T.Group(); chv.add(peca(new T.TorusGeometry(.2, .07, 8, 20), COR.cobalto, ct)); { const h = peca(new T.BoxGeometry(.5, .12, .12), COR.cobalto, ct); h.position.x = .45; const d = peca(new T.BoxGeometry(.1, .22, .12), COR.cobalto, ct); d.position.set(.62, -.12, 0); chv.add(h, d); } S.add(chv); const por = peca(new T.BoxGeometry(.95, .3, 1.3), COR.ceu, ct); S.add(por);
  const rast = lote(alisa(new T.SphereGeometry(.055, 8, 6)), 90, [tinta(), ct]); rast.g.children[0].visible = false; for (let i = 0; i < 90; i++) rast.c.setXYZ(i, ...rgb(COR.ceu)); S.add(rast.g);
  let W = 0, H = 0, m = null, az = -.42, el = .98, foco = new T.Vector3(), arr = null, som = 0; const mede = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; if (w === W && h === H) return; W = w; H = h; R.setPixelRatio(Math.min(1.75, devicePixelRatio || 1)); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); ajustaTinta([ct, ctm], H, FOV); };
  canvas.addEventListener('pointerdown', e => { arr = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointermove', e => { if (!arr) return; az += (e.clientX - arr[0]) * .008; el = lim(el + (e.clientY - arr[1]) * .006, .35, 1.5); arr = [e.clientX, e.clientY]; }); for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => arr = null); canvas.addEventListener('keydown', e => { const d = { ArrowLeft: -.12, ArrowRight: .12 }[e.key]; if (d) { az += d; e.preventDefault(); } });
  function monta(e) { m = e.m; som = 0; const w = m.W; let n = 0; for (let i = 0; i < w * w && n < 441; i++) if (m.w[i]) { const x = i % w, y = i / w | 0; M4.makeScale(1.004, 1.004, .8).setPosition(x + .5, w - y - .5, .4); mur.a.setMatrixAt(n, M4); mur.c.setXYZ(n++, ...rgb(COR.marfim)); } mur.n(n); mur.muda(); mur.c.needsUpdate = true; chao.scale.set(w, w, 1); chao.position.set(w / 2, w / 2, 0); }
  function desenha(e, agora) {
    mede(); if (e.m !== m) monta(e); const w = m.W, y = v => w - v, b = e.b; som = Math.min(1, som + .06); mur.g.scale.z = calmo ? 1 : .02 + .98 * suave(som); bic.position.set(b.x, y(b.y), .3); bic.rotation.z = -b.a; const sala = e.hunter || e.foods || e.key; bic.scale.setScalar(sala ? .42 : .33);
    alvo.visible = !sala; if (!sala) alvo.position.set(m.gx, y(m.gy), .36 + (calmo ? 0 : Math.sin(agora / 260) * .06)); const FR = e.foods || (e.criado ? e.frutas.map(p => ({ x: p[0] + .5, y: p[1] + .5 })) : []); fr.forEach((o, i) => { const p = FR[i]; o.visible = !!p; if (p) o.position.set(p.x, y(p.y), .26); }); const CA = e.hunter ? [e.hunter] : e.criado ? e.cac : []; ca.forEach((o, i) => { const p = CA[i]; o.visible = !!p; if (p) { o.position.set(p.x, y(p.y), .36); o.rotation.z = -p.a; } });
    chv.visible = !!e.key && !e.tem; por.visible = !!e.key; if (e.key) { chv.position.set(e.key.x - .2, y(e.key.y), .3); chv.rotation.z = calmo ? 0 : Math.sin(agora / 500) * .2; por.position.set(e.door.x, y(e.door.y), .65); }
    const tr = e.trail || []; if (!e.done || !tr.length) tr.push([b.x, b.y]); const n = Math.min(90, tr.length / 4 | 0); for (let i = 0; i < n; i++) { const p = tr[tr.length - 1 - i * 4]; M4.makeTranslation(p[0], y(p[1]), .05); rast.a.setMatrixAt(i, M4); } rast.n(n); rast.muda();
    const d = w * (W / H < 1 ? 2.3 * H / W : 2.3); foco.x += (mist(w / 2, b.x, .22) - foco.x) * (foco.lengthSq() ? .05 : 1); foco.y += (mist(w / 2, y(b.y), .22) - foco.y) * (foco.y ? .05 : 1); cam.up.set(0, 0, 1); cam.position.set(foco.x + Math.sin(az) * Math.cos(el) * d, foco.y - Math.cos(az) * Math.cos(el) * d, Math.sin(el) * d); cam.lookAt(foco.x, foco.y, 0); R.render(S, cam);
  }
  return { desenha };
}
