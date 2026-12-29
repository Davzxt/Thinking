// Uma ilha de treino por núcleo: a tela nunca trava e as ilhas trocam seus melhores cérebros.
importScripts('motor.js');
const M = self.Motor; let T = null, net, d, vivo = 0;
function roda(id) {
  if (id !== vivo) return; const t0 = Date.now(); let fechou = false, ant = T.fit;
  while (Date.now() - t0 < 60) if (T.one()) { fechou = true; break; }
  if (fechou) { const novo = T.fit > ant || T.mudou || T.gen === 1; postMessage({ gen: T.gen, fit: T.fit, score: T.score, mudou: !!T.mudou, ...(novo ? { best: T.best, teste: M.evalP(net, T.best, d.w, M.testes(d.w), d.op).score } : {}) }); T.mudou = false; }
  setTimeout(() => roda(id), fechou && !d.turbo ? Math.max(0, 120 - (Date.now() - t0)) : 0);
}
onmessage = e => { const m = e.data; if (m.g) { d = m; net = M.build(m.g); T = M.trainer(net, m.w, m.met, m.P, m.seed, m.op); roda(++vivo); } else if (m.imigra && T) T.imigra(m.imigra); else if ('turbo' in m && d) d.turbo = m.turbo; };
