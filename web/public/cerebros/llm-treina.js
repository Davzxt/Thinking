// Treino da LLM em segundo plano. Na primeira vez, mede os motores (placa de vídeo, WebAssembly) e fica com o mais rápido.
// O TensorFlow.js tenta criar esta variável com Function() se ela não existir, e a proteção do site (CSP) barra isso.
self.regeneratorRuntime = undefined;
importScripts('lib/tf.min.js', 'lib/tf-backend-wasm.min.js', 'llm.js');
let m = null, dados = null, corte = 0, rodando = false, motor = '', sem = 1, base = 0, lr0 = .004, letras = 0, seq = 0;
const r = () => (sem = (sem * 16807) % 2147483647) / 2147483647, diz = o => postMessage(o);
async function escolhe(cfg, d) {
  if (motor) return tf.setBackend(motor);
  tf.wasm.setWasmPaths(new URL('lib/', location.href).href); const tem = [];
  for (const b of ['webgl', 'wasm']) { try { if (b === 'webgl' && typeof OffscreenCanvas === 'undefined') continue; if (await tf.setBackend(b)) { await tf.ready(); tem.push(b); } } catch (e) {} }
  let melhor = null;
  for (const b of tem) { try { await tf.setBackend(b); const t = LLM.criaLLM(tf, cfg), q = d.subarray(0, 40000); for (let i = 0; i < 4; i++) { if (i === 1) var t0 = performance.now(); const l = t.passo(q, 0, q.length, r); await l.data(); l.dispose(); } const ms = performance.now() - t0; t.fim(); if (!melhor || ms < melhor[1]) melhor = [b, ms]; } catch (e) {} }
  motor = melhor ? melhor[0] : 'cpu'; await tf.setBackend(motor); await tf.ready();
}
async function monta(o) {
  rodando = false; seq++; if (m) { m.fim(); m = null; }
  const txt = String(o.texto || ''); if (txt.length < 2000) throw Error('O texto precisa ter pelo menos 2000 letras');
  const cfg = o.modelo ? LLM.limpaCfg(o.modelo.cfg) : LLM.limpaCfg({ ...o.cfg, letras: [...new Set(txt)].sort().join('').slice(0, 200) });
  const ix = new Map([...cfg.letras].map((ch, i) => [ch, i + 1])); const d = Int32Array.from([...txt], ch => ix.get(ch) || 0);
  await escolhe(cfg, d);
  m = o.modelo ? LLM.abre(tf, o.modelo) : LLM.criaLLM(tf, cfg); dados = d; corte = Math.floor(d.length * .95); base = m.passos.n; letras = 0; lr0 = m.cfg.lr;
  diz({ pronto: true, motor: tf.getBackend(), pesos: m.pesos, cfg: m.cfg, passos: m.passos.n, prova: await m.prova(dados, corte, dados.length, 6) });
}
async function treina() {
  const eu = ++seq, t0 = performance.now(); let n = 0, ult = 0;
  while (rodando && eu === seq) {
    const k = m.passos.n - base, l = m.passo(dados, 0, corte, r, lr0 * Math.min(1, (k + 1) / 40)), v = (await l.data())[0] / Math.LN2; l.dispose(); n++; letras += m.cfg.lote * m.cfg.ctx;
    const agora = performance.now(); if (agora - ult > 600) { ult = agora; diz({ passo: m.passos.n, treino: v, porSeg: n / ((agora - t0) / 1000), letras }); }
    if (m.passos.n % 50 === 0) diz({ passo: m.passos.n, prova: await m.prova(dados, corte, dados.length, 4) });
    if (n % 3 === 0) await new Promise(f => setTimeout(f));
  }
}
onmessage = async e => {
  const o = e.data;
  try {
    if (o.monta) await monta(o.monta);
    else if (!m) return;
    else if (o.treinar) { rodando = true; treina(); }
    else if (o.pausar) rodando = false;
    else if ('escreve' in o) { const s = await m.escreve(o.escreve, o.n || 240, o.temp ?? .7, t => diz({ id: o.id, parcial: t })); diz({ id: o.id, texto: s }); }
    else if (o.exporta) diz({ id: o.id, modelo: { ...(await m.exporta()), prova: await m.prova(dados, corte, dados.length, 8) } });
  } catch (x) { rodando = false; diz({ erro: x.message || String(x) }); }
};
