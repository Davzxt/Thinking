// Tela "Crie sua LLM": dados do Hugging Face, arquitetura em blocos, treino ao vivo e conversa.
(function () {
'use strict';
const A = window.App, L = window.LLM, TR = window.TR, $ = i => document.getElementById(i), esc = A.esc, CH = 'thinking-llm-v1';
const DS = {
  'wiki-pt': { n: 'Wikipedia em português', l: 'CC BY-SA 3.0', u: 'https://huggingface.co/datasets/wikimedia/wikipedia', a: 'Colaboradores da Wikipedia', ini: 'O Brasil ' },
  'fineweb-pt': { n: 'FineWeb-2 em português', l: 'ODC-By 1.0', u: 'https://huggingface.co/datasets/HuggingFaceFW/fineweb-2', a: 'Hugging Face (sujeito aos termos do Common Crawl)', ini: 'A escola ' },
  'wiki-en': { n: 'Wikipedia em inglês', l: 'CC BY-SA 3.0', u: 'https://huggingface.co/datasets/wikimedia/wikipedia', a: 'Colaboradores da Wikipedia', ini: 'The city ' },
  'fineweb-edu-en': { n: 'FineWeb-Edu em inglês', l: 'ODC-By 1.0', u: 'https://huggingface.co/datasets/HuggingFaceFW/fineweb-edu', a: 'Hugging Face (sujeito aos termos do Common Crawl)', ini: 'Students ' },
};
const PRONTOS = { rapida: ['Rápida (recomendada)', { dim: 48, ctx: 48, cab: 4, camadas: ['conv', 'atencao'], kern: 4, lote: 24, lr: .008 }], classica: ['Transformer clássico', { dim: 64, ctx: 64, cab: 4, camadas: ['atencao', 'atencao'], lote: 16, lr: .006 }], funda: ['Mais funda', { dim: 64, ctx: 64, cab: 4, camadas: ['conv', 'atencao', 'conv', 'atencao'], kern: 4, lote: 16, lr: .005 }], grande: ['Grande (PC forte)', { dim: 128, ctx: 128, cab: 8, camadas: ['conv', 'atencao', 'atencao', 'atencao'], kern: 4, lote: 16, lr: .004 }] };
let st = { ds: LINGUA === 'pt' ? 'wiki-pt' : 'wiki-en', cfg: PRONTOS.rapida[1], meu: '' }; try { Object.assign(st, JSON.parse(localStorage.getItem(CH + '-cfg') || '{}')); } catch (e) {}
if (!DS[st.ds] && st.ds !== 'meu') st.ds = 'wiki-pt';
let w = null, pronto = false, treinando = false, curva = [], provas = [], textoAt = '', ids = 0, esperas = {}, info = {}, sujo = true, deRemix = null;
const salvaCfg = () => { try { localStorage.setItem(CH + '-cfg', JSON.stringify({ ds: st.ds, cfg: st.cfg, meu: st.meu.slice(0, 400000) })); } catch (e) {} };
const cfg = () => L.limpaCfg({ ...st.cfg, letras: 'x' });
// ---------- arquitetura ----------
function pintaArq() {
  const c = st.cfg, V = 100;
  $('lpre').innerHTML = Object.entries(PRONTOS).map(([k, [n]]) => `<button data-p="${k}">${n}</button>`).join('');
  $('lcam').innerHTML = (c.camadas || []).map((t, i) => `<div class="lc"><b>${i + 1}</b><select data-i="${i}" aria-label="${TR('Tipo da camada')} ${i + 1}">${A.opt(L.TIPOS, t)}</select><button data-x="${i}" aria-label="${TR('Tirar camada')}" ${c.camadas.length < 2 ? 'disabled' : ''}>×</button></div>`).join('') + (c.camadas.length < 8 ? `<button data-mais>${TR('Adicionar camada')}</button>` : '');
  const sl = (k, t, a, b, s) => `<label class="lb">${t}: <span>${c[k]}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${c[k]}"></label>`;
  $('lsl').innerHTML = sl('dim', 'Largura (números por letra)', 16, 192, 16) + sl('ctx', 'Memória (letras que ela vê)', 16, 256, 16) + sl('cab', 'Cabeças de atenção', 1, 8, 1) + (c.camadas.includes('conv') ? sl('kern', 'Alcance da convolução', 2, 16, 1) : '') + `<label class="lb">${TR('Ativação')}<select data-k="ativ">${A.opt({ gelu: 'GELU', relu: 'ReLU' }, c.ativ || 'gelu')}</select></label>`;
  const n = L.contaPesos(cfg(), V); $('lpes').textContent = n.toLocaleString(LINGUA === 'pt' ? 'pt-BR' : 'en-US'); $('lavi').textContent = n > 500000 ? TR('Grande demais para publicar (limite de 500 mil pesos).') : cfg().dim % cfg().cab ? '' : '';
}
$('lpre').onclick = e => { const k = e.target.dataset?.p; if (k) { st.cfg = { ...PRONTOS[k][1] }; mudou(); } };
$('lcam').onclick = e => { const d = e.target.dataset || {}; if ('mais' in d) st.cfg.camadas.push('atencao'); else if (d.x != null) st.cfg.camadas.splice(+d.x, 1); else return; mudou(); };
$('lcam').onchange = e => { const i = e.target.dataset?.i; if (i != null) { st.cfg.camadas[+i] = e.target.value; mudou(); } };
$('lsl').oninput = e => { const k = e.target.dataset?.k; if (!k) return; st.cfg[k] = k === 'ativ' ? e.target.value : +e.target.value; if (k === 'cab' || k === 'dim') st.cfg.dim = Math.max(st.cfg.cab, st.cfg.dim - st.cfg.dim % st.cfg.cab); e.target.parentNode.querySelector('span') && (e.target.parentNode.querySelector('span').textContent = st.cfg[k]); salvaCfg(); sujo = true; const n = L.contaPesos(cfg(), 100); $('lpes').textContent = n.toLocaleString(); $('lzero').hidden = !pronto; };
function mudou() { salvaCfg(); sujo = true; pintaArq(); if (pronto) diz(TR('A arquitetura mudou. Aperte "Começar do zero" para usar a nova.')); $('lzero').hidden = !pronto; }
// ---------- dados ----------
function pintaDados() { $('lds').innerHTML = Object.entries(DS).map(([k, d]) => `<label class="dsc ${st.ds === k ? 'on' : ''}"><input type="radio" name="ds" value="${k}" ${st.ds === k ? 'checked' : ''}><b>${TR(d.n)}</b><span>${d.l} · <a href="${d.u}" target="_blank" rel="noopener">Hugging Face</a></span></label>`).join('') + `<label class="dsc ${st.ds === 'meu' ? 'on' : ''}"><input type="radio" name="ds" value="meu" ${st.ds === 'meu' ? 'checked' : ''}><b>${TR('Meu texto')}</b><span>${TR('Cole ou abra um arquivo. Use só texto que você pode usar.')}</span></label>`; $('lmeu').hidden = st.ds !== 'meu'; $('lmt').value = st.meu; $('lcred').textContent = st.ds === 'meu' ? '' : `${TR('Amostra de cerca de 1,4 MB de')} ${DS[st.ds].u.split('/datasets/')[1]}. ${TR('Licença')} ${DS[st.ds].l}: ${TR(DS[st.ds].a)}.`; }
$('lds').onchange = e => { if (e.target.name === 'ds') { st.ds = e.target.value; salvaCfg(); sujo = true; pintaDados(); if (pronto) diz(TR('Os dados mudaram. Aperte "Começar do zero" para treinar com eles.')); $('lzero').hidden = !pronto; } };
$('lmt').onchange = e => { st.meu = e.target.value; salvaCfg(); sujo = true; }; $('lmf').onchange = async e => { const f = e.target.files[0]; if (f) { st.meu = (await f.text()).slice(0, 3e6); $('lmt').value = st.meu; salvaCfg(); sujo = true; } };
const cache = {}; async function texto() { if (st.ds === 'meu') return st.meu; if (!cache[st.ds]) { diz(TR('Baixando os dados...')); const r = await fetch((window.BASE || '/cerebros/') + 'llm/' + st.ds + '.txt'); if (!r.ok) throw Error(TR('Não consegui baixar os dados.')); cache[st.ds] = await r.text(); } return cache[st.ds]; }
// ---------- treino ----------
const diz = t => $('lst').textContent = t, pct = v => v == null ? '?' : v.toFixed(2);
function fala(m) {
  if (m.erro) { diz(TR('Parou:') + ' ' + m.erro); para(); return; }
  if (m.id && esperas[m.id]) { if (m.parcial != null) esperas[m.id].parcial?.(m.parcial); else { esperas[m.id].ok(m); delete esperas[m.id]; } return; }
  if (m.pronto) { pronto = true; info = m; provas = [[m.passos, m.prova]]; curva = []; $('lmot').textContent = { webgl: TR('placa de vídeo (WebGL)'), wasm: 'WebAssembly', cpu: TR('processador') }[m.motor] || m.motor; $('l2').textContent = m.passos; $('l1').textContent = pct(m.prova); $('lpes').textContent = m.pesos.toLocaleString(); esperas.monta?.(); return; }
  if (m.treino != null) { curva.push([m.passo, m.treino]); if (curva.length > 600) curva = curva.filter((_, i) => i % 2); $('l2').textContent = m.passo; $('l3').textContent = m.letras >= 1e6 ? (m.letras / 1e6).toFixed(1) + ' M' : Math.round(m.letras / 1000) + ' mil'; $('l4').textContent = m.porSeg.toFixed(1); }
  if (m.prova != null) { provas.push([m.passo, m.prova]); $('l1').textContent = pct(m.prova); if (m.passo % 300 === 0) amostra(); }
  grafico();
}
function grafico() { const s = $('lcv'), W = s.clientWidth || 400, H = 120, P = [...curva.map(q => q[0]), ...provas.map(q => q[0])], x0 = Math.min(...P, 0), x1 = Math.max(...P, 1), mx = Math.max(5, ...provas.map(q => q[1])), X = v => (v - x0) / (x1 - x0 || 1) * W, Y = v => H - 4 - Math.min(1, v / mx) * (H - 10), li = L => L.map((q, i) => (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join(''); s.innerHTML = `<path d="M0 ${H - 1}H${W}" stroke="#c9c1ac"/>${[1, 2, 3, 4].map(v => `<path d="M0 ${Y(v).toFixed(1)}H${W}" stroke="#e6dfcc"/><text x="4" y="${Y(v) - 3}" font-size="11" fill="#6b6e7c">${v}</text>`).join('')}<path d="${li(curva)}" fill="none" stroke="#8fa9e8" stroke-width="2"/><path d="${li(provas)}" fill="none" stroke="#0047ab" stroke-width="3"/>`; }
const pede = (o, parcial) => new Promise(ok => { const id = ++ids; esperas[id] = { ok, parcial }; w.postMessage({ ...o, id }); });
async function monta(modelo) {
  if (w) w.terminate(); pronto = false; esperas = {}; w = new Worker((window.BASE || '/cerebros/') + 'llm-treina.js'); w.onmessage = e => fala(e.data); w.onerror = e => { diz(TR('O treino parou: erro no navegador.')); para(); };
  const t = await texto(); if (t.length < 2000) throw Error(TR('O texto precisa ter pelo menos 2000 letras.')); diz(TR('Escolhendo o motor mais rápido deste aparelho...'));
  await new Promise(ok => { esperas.monta = ok; w.postMessage({ monta: modelo ? { texto: t, modelo } : { texto: t, cfg: st.cfg } }); }); delete esperas.monta; sujo = false; $('lzero').hidden = true; diz(TR('Pronta. Ela ainda não sabe nada.'));
}
async function treina() {
  if (treinando) return para(); try { if (!pronto || (sujo && !(await confirmaZero()))) await monta(); } catch (e) { diz(e.message); return; }
  treinando = true; w.postMessage({ treinar: 1 }); $('lgo').textContent = TR('Pausar'); $('lgo').setAttribute('aria-pressed', 'true'); diz(TR('Treinando. Ela lê o texto e tenta adivinhar a próxima letra.'));
}
async function confirmaZero() { return true; }
function para() { treinando = false; w?.postMessage({ pausar: 1 }); $('lgo').textContent = TR('Treinar'); $('lgo').setAttribute('aria-pressed', 'false'); if (pronto) guarda(); }
$('lgo').onclick = treina; $('lzero').onclick = async () => { para(); deRemix = null; try { await monta(); diz(TR('Começou do zero com a nova arquitetura.')); } catch (e) { diz(e.message); } };
async function amostra() { if (!pronto) return; const r = await pede({ escreve: (DS[st.ds]?.ini || 'A '), n: 120, temp: .6 }); $('lamo').textContent = (DS[st.ds]?.ini || 'A ') + r.texto; }
// ---------- conversa ----------
$('lesc').onclick = async () => { if (!pronto) { diz(TR('Treine primeiro: aperte Treinar.')); return; } const ini = $('lini').value || ' ', o = $('lout'); o.textContent = ini; $('lesc').disabled = true; try { const r = await pede({ escreve: ini, n: +$('ltam').value, temp: +$('ltemp').value }, p => o.textContent = ini + p); o.textContent = ini + r.texto; } finally { $('lesc').disabled = false; } };
$('ltemp').oninput = e => $('ltv').textContent = e.target.value; $('ltam').oninput = e => $('ltmv').textContent = e.target.value;
// ---------- guardar, baixar, publicar, placar ----------
async function modelo() { if (!pronto) throw Error(TR('Treine primeiro: aperte Treinar.')); return (await pede({ exporta: 1 })).modelo; }
async function guarda() { try { const m = await modelo(); localStorage.setItem(CH, JSON.stringify({ ds: st.ds, modelo: m, remix: deRemix })); } catch (e) {} }
$('lbx').onclick = async () => { try { const m = await modelo(); await A.baixa('minha-llm.json', JSON.stringify({ thinking: 'llm', ds: st.ds, modelo: m }), 'application/json'); } catch (e) { diz(e.message); } };
$('lab').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); await abre(j.modelo || j, j.ds); } catch (x) { diz(TR('Não abri:') + ' ' + x.message); } };
async function abre(m, ds, remix) { para(); if (ds && (DS[ds] || ds === 'meu')) st.ds = ds; L.limpaCfg(m.cfg); st.cfg = { ...m.cfg }; delete st.cfg.letras; salvaCfg(); pintaDados(); pintaArq(); deRemix = remix || null; await monta(m); diz(TR('Modelo aberto. Você pode escrever com ele ou continuar o treino.')); }
$('llpub').onclick = async () => { if (st.ds === 'meu') return diz(TR('Para publicar, treine com um dos conjuntos do Hugging Face: a nota é conferida nele.')); try { const m = await modelo(); const a = (await pede({ escreve: DS[st.ds].ini, n: 200, temp: .6 })).texto; window.Rede.publicarLLM({ ds: st.ds, modelo: m, amostra: DS[st.ds].ini + a }, deRemix); } catch (e) { diz(e.message); } };
$('lrank').onclick = async () => { if (st.ds === 'meu') return diz(TR('O placar usa os conjuntos do Hugging Face.')); try { diz(TR('O servidor está conferindo num texto secreto...')); const m = await modelo(); window.Rede.recordeLLM('llm:' + st.ds, m); } catch (e) { diz(e.message); } };
A.aoAbrir.llm = async () => { pintaDados(); pintaArq(); grafico(); window.Rede?.placarLLM?.('llm:' + st.ds, $('lplac')); if (!w) { try { const s = JSON.parse(localStorage.getItem(CH) || 'null'); if (s?.modelo) { await abre(s.modelo, s.ds, s.remix); diz(TR('Sua última LLM foi aberta.')); } } catch (e) {} } };
window.LLMtela = { abre: (m, ds, remix) => { location.hash = 'llm'; setTimeout(() => abre(m, ds, remix), 50); }, ds: () => st.ds };
addEventListener('hashchange', () => { if (location.hash !== '#llm' && treinando) diz(TR('O treino continua em segundo plano.')); });
})();
