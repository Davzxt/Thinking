// Conta, galeria, desafio do dia, placar, comentários e remix. Tudo de outras pessoas passa por esc().
(function () {
'use strict';
const M = Motor, V = Vida, A = App, esc = A.esc, $ = i => document.getElementById(i), st = A.st;
let eu = null, no_ar = null; // no_ar: null = ainda não sei, false = sem servidor (prévia ou VPS fora do ar)
class Falha extends Error { constructor(m, s) { super(m); this.status = s; } }
async function api(path, o = {}) {
  let r; try { r = await fetch('/api/' + path, { method: o.method || 'GET', credentials: 'same-origin', headers: o.json ? { 'Content-Type': 'application/json' } : {}, body: o.json ? JSON.stringify(o.json) : undefined }); } catch (e) { throw new Falha('Sem conexão com o servidor.', 0); }
  const tipo = r.headers.get('content-type') || ''; if (!tipo.includes('json')) throw new Falha('O servidor não respondeu. Tente de novo daqui a pouco.', 0);
  const d = await r.json(); if (!r.ok) throw new Falha(d.error + (d.details?.length ? ': ' + d.details.map(x => x.message).join('; ') : ''), r.status); return d;
}
const entrar = () => '/entrar?next=' + encodeURIComponent('/cerebros' + (location.hash || ''));
const pessoa = h => `<a href="#" data-pessoa="${esc(h)}" translate="no">@${esc(h)}</a>`;
const quando = d => { const s = (Date.now() - new Date(d)) / 1000; return s < 90 ? 'agora' : s < 5400 ? `há ${Math.round(s / 60)} min` : s < 129600 ? `há ${Math.round(s / 3600)} h` : `há ${Math.round(s / 86400)} dias`; };
const pc = v => Math.round(v * 100) + '%', TIPO = { cerebro: 'Cérebro', vida: 'Vida', mundo: 'Mundo' };
const aviso = e => `<div class="vazio"><p>${esc(e.message || e)}</p>${e.status === 401 ? `<a class="btn" href="${esc(entrar())}">Entrar ou criar conta</a>` : ''}</div>`;
const SEM = '<div class="vazio"><h3>A comunidade mora no site</h3><p>Aqui está rodando só a parte que funciona sozinha no navegador. No endereço da Thinking aparecem contas, galeria e placar.</p></div>';

async function quem() {
  try { eu = (await api('cerebros/eu')).eu; no_ar = true; } catch (e) { eu = null; no_ar = false; }
  const c = $('conta'); if (!no_ar) c.innerHTML = ''; else c.innerHTML = eu ? `<a href="#eu" class="chip" translate="no">@${esc(eu.handle)}</a>` : `<a class="chip" href="${esc(entrar())}">Entrar</a>`;
  return eu;
}
const pronto = quem();

// ---------- caixas de diálogo ----------
const dlg = $('dlg'); function caixa(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); return dlg; } dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-fecha]')) dlg.close(); });
function pedeConta(t) { caixa(`<h2>${no_ar ? 'Entre para continuar' : 'Isso funciona no site'}</h2><p>${no_ar ? t : 'Contas, galeria e placar ficam no endereço da Thinking. Aqui você pode exportar o arquivo.'}</p><div class="bar">${no_ar ? `<a class="btn" href="${esc(entrar())}">Entrar ou criar conta</a>` : '<a class="btn" href="#exportar" data-fecha>Exportar</a>'}<button data-fecha>Agora não</button></div><p class="hint">Seu trabalho fica guardado neste navegador.</p>`); }

// ---------- publicar ----------
const dadosDe = t => t === 'cerebro' ? { g: A.g, ...(A.mundo === 'criado' ? { mapa: A.op.mapa } : {}) } : t === 'vida' ? st.vida : Mundos.atual();
async function publicar(tipo) {
  await pronto; if (!eu) return pedeConta('Com uma conta você publica, recebe curtidas e entra no placar.');
  let d; try { d = JSON.parse(JSON.stringify(dadosDe(tipo))); if (tipo === 'mundo') M.limpaMapa(d); } catch (e) { return caixa(`<h2>Ainda não dá para publicar</h2><p>${esc(e.message)}</p><button data-fecha>Voltar</button>`); }
  const de = st.de[tipo], sug = tipo === 'mundo' ? $('mnome').value : '';
  caixa(`<form id="fp"><h2>Publicar ${TIPO[tipo].toLowerCase()}</h2><label>Nome<input id="pn" required minlength="2" maxlength="60" value="${esc(sug)}" autocomplete="off"></label><label>Descrição<textarea id="pd" rows="3" maxlength="600" placeholder="O que ele faz de especial?"></textarea></label><label class="ck"><input type="checkbox" id="pp" checked> Todo mundo pode ver</label><label class="ck"><input type="checkbox" id="pr" checked> Outras pessoas podem remixar</label>${de ? `<p class="hint"><span>Remix de</span> <span translate="no">${esc(de.nome)}</span></p>` : ''}<p id="pe" class="err" role="alert"></p><div class="bar"><button class="btn">Publicar</button><button type="button" data-fecha>Cancelar</button></div></form>`);
  $('pn').focus(); $('fp').onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('.btn'); b.disabled = true; try { const r = await api('cerebros', { method: 'POST', json: { tipo, nome: $('pn').value, descricao: $('pd').value, publico: $('pp').checked, remix: $('pr').checked, mundo: tipo === 'cerebro' ? A.mundo : '', dados: d, de: de?.id } }); delete st.de[tipo]; A.salvar(); dlg.close(); quem(); location.hash = 'criacao-' + r.slug; } catch (x) { $('pe').textContent = x.message; b.disabled = false; } };
}
async function recorde(quadro, g) {
  await pronto; if (!eu) return pedeConta('Com uma conta seu resultado entra no placar.'); const s = $('envr') || $('dst'); s.textContent = 'O servidor está conferindo com casos secretos...';
  try { const r = await api('cerebros/placar', { method: 'POST', json: { quadro, cerebro: g } }); s.textContent = r.aceito ? `Aceito, com ${pc(r.nota)} na prova secreta. ` + (r.melhorou ? 'Você está no placar.' : 'Seu recorde anterior era menor e continua valendo.') : `Ainda não: ${pc(r.nota)} na prova secreta, e precisa de ${pc(r.minimo)}. Treine mais um pouco.`; quem(); if (A.vista === 'desafio') desafio(); } catch (e) { s.textContent = e.message; }
}

// ---------- galeria ----------
const F = { ordem: 'quentes', tipo: '', mundo: '', q: '', de: '', p: 0 }; let pedido = 0;
const arte = b => b.kind === 'cerebro' ? Desenho.mini(b.data?.g) : b.kind === 'mundo' ? Desenho.miniMapa(b.data || {}) : `<svg viewBox="0 0 320 180" aria-hidden="true"><rect width="320" height="180" fill="#f1ebdb"/>${(b.data?.especies || []).slice(0, 4).map((e, i) => Array.from({ length: 6 }, (_, k) => `<ellipse cx="${30 + (k * 53 + i * 31) % 270}" cy="${28 + (k * 37 + i * 47) % 130}" rx="12" ry="9" fill="${V.CORES[e.cor | 0] || '#0047ab'}"/>`).join('')).join('')}</svg>`;
const carta = b => `<a class="carta" href="#criacao-${esc(b.slug)}"><div class="arte">${arte(b)}</div><b translate="no">${esc(b.name)}</b><span class="lin"><span translate="no">@${esc(b.owner_handle)}</span><span>${b.kind === 'cerebro' ? esc(M.MUNDOS[b.world]?.n || '') : TIPO[b.kind]}</span></span><span class="lin"><span><i>♥</i> ${+b.likes_count}</span><span><span>remixes</span> ${+b.remixes_count}</span>${b.kind === 'cerebro' ? `<span><span>tamanho</span> ${+b.size}</span>` : ''}</span></a>`;
async function explorar(mais) {
  const n = ++pedido, L = $('elista'); await pronto; if (!no_ar) { L.innerHTML = SEM; $('emais').hidden = true; return; } if (!mais) { F.p = 0; L.innerHTML = '<p class="hint">Carregando...</p>'; }
  try { const r = await api('cerebros?' + new URLSearchParams(Object.entries(F).filter(([, v]) => v !== '').map(([k, v]) => [k, String(v)]))); if (n !== pedido) return; const h = r.items.map(carta).join(''); if (mais) L.insertAdjacentHTML('beforeend', h); else L.innerHTML = h || `<div class="vazio"><h3>Nada por aqui ainda</h3><p>Seja a primeira pessoa a publicar.</p><a class="btn" href="#laboratorio">Montar um cérebro</a></div>`; $('emais').hidden = !r.mais; } catch (e) { if (n === pedido) { L.innerHTML = aviso(e); $('emais').hidden = true; } }
}
$('ef').innerHTML = `<input id="eq" type="search" placeholder="Buscar criações ou pessoas" aria-label="Buscar criações ou pessoas"><label class="sr" for="eo">Ordem</label><select id="eo">${A.opt({ quentes: 'Em alta', novas: 'Mais novas', curtidas: 'Mais curtidas', remixes: 'Mais remixadas' }, 'quentes')}</select><label class="sr" for="et">Tipo</label><select id="et">${A.opt({ '': 'Tudo', cerebro: 'Cérebros', mundo: 'Mundos', vida: 'Vidas' }, '')}</select><label class="sr" for="em">Mundo</label><select id="em">${A.opt({ '': 'Todos os mundos', ...Object.fromEntries(Object.entries(M.MUNDOS).map(([k, m]) => [k, m.n])) }, '')}</select><button id="es" aria-pressed="false">Quem eu sigo</button><button id="esu">Surpresa</button>`;
let tq; $('eq').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { const v = e.target.value.trim(); F.de = ''; F.q = v; marca(); explorar(); }, 300); };
const marca = () => $('es').setAttribute('aria-pressed', F.de === 'seguindo');
$('eo').onchange = e => { F.ordem = e.target.value; explorar(); }; $('et').onchange = e => { F.tipo = e.target.value; explorar(); }; $('em').onchange = e => { F.mundo = e.target.value; explorar(); };
$('es').onclick = async () => { await pronto; if (!eu) return pedeConta('Entre para ver quem você segue.'); F.de = F.de === 'seguindo' ? '' : 'seguindo'; marca(); explorar(); };
$('esu').onclick = async () => { await pronto; if (!no_ar) return; try { const r = await api('cerebros?ordem=novas&p=' + (Math.random() * 3 | 0)), L = r.items.length ? r.items : (await api('cerebros')).items; if (L.length) location.hash = 'criacao-' + L[Math.random() * L.length | 0].slug; } catch (e) { $('elista').innerHTML = aviso(e); } };
$('emais').onclick = () => { F.p++; explorar(true); };
document.addEventListener('click', e => { const p = e.target.closest('[data-pessoa]'); if (!p) return; e.preventDefault(); if (no_ar) location.href = '/u/' + encodeURIComponent(p.dataset.pessoa); });

// ---------- uma criação ----------
let cr = null, palco = null; const ob = {}, ou = {};
function montaPalco(b) {
  palco = null; try { if (b.kind === 'cerebro') { const g = M.limpa(b.data.g), net = M.build(g), op = b.world === 'criado' && b.data.mapa ? { mapa: M.limpaMapa(b.data.mapa) } : null; palco = { t: 'c', net, P: M.params(g), w: b.world, op, r: M.rng(2), k: 0, f: 0 }; novaVida(); } else if (b.kind === 'vida') { const c = V.limpa(b.data); palco = { t: 'v', c, S: V.criar(c) }; } else palco = { t: 'm', mapa: M.limpaMapa(b.data) }; } catch (e) { palco = null; }
}
function novaVida() { const p = palco, T = M.testes(p.w); p.e = M.MUNDOS[p.w].make(T[p.k++ % T.length], p.op); p.e.trail = p.e.trail || []; p.s = M.state(p.net, p.k); p.n = 0; p.pausa = 0; }
A.quadro.criacao = () => { const c = $('cpalco'); if (!palco || !c) return; const p = palco, [x, W, H] = A.tela(c); if (p.t === 'v') { p.S.passo(); return V.desenha(x, W, H, p.S, p.c); } if (p.t === 'm') return; p.f++; if (p.pausa) { if (!--p.pausa) novaVida(); } else if (!p.e.choice || p.f % 6 === 0) { M.olha(p.e, ob, p.n, p.op, p.r); M.step(p.net, p.P, p.s, ob, ou); p.e.act(ou); if (++p.n >= M.MUNDOS[p.w].T) p.e.done = true; if (p.e.done) p.pausa = 50; } Desenho.mundo(x, W, H, p.e); };
async function criacao(slug) {
  const C = $('cconteudo'); palco = null; C.innerHTML = '<p class="hint">Carregando...</p>'; await pronto; if (!no_ar) { C.innerHTML = SEM; return; }
  let b; try { b = await api('cerebros/' + encodeURIComponent(slug)); } catch (e) { C.innerHTML = aviso(e); return; } cr = b; const podeR = b.remixable || b.meu;
  C.innerHTML = `<div class="cr"><div><div class="palco">${b.kind === 'mundo' ? Desenho.miniMapa(b.data) : `<canvas id="cpalco" class="${b.kind === 'vida' ? 'larga' : ''}" role="img" aria-label="Criação rodando"></canvas>`}</div>${b.kind === 'cerebro' ? `<div class="arte grande">${Desenho.mini(b.data.g)}</div>` : ''}</div>
  <div><h2 translate="no">${esc(b.name)}</h2><p class="autor">${pessoa(b.owner_handle)} <span class="hint">${quando(b.created_at)}</span>${b.meu ? '' : ` <button id="cseg" aria-pressed="${b.segue}">${b.segue ? 'Seguindo' : 'Seguir'}</button>`}</p>${b.parent_slug ? `<p><span>Remix de</span> <a href="#criacao-${esc(b.parent_slug)}" translate="no">${esc(b.parent_name)}</a> ${pessoa(b.parent_handle)}</p>` : ''}${b.description ? `<p class="desc" translate="no">${esc(b.description)}</p>` : ''}
  ${b.kind === 'cerebro' ? `<div class="nums"><div><b>${+b.size}</b><span>tamanho</span></div><div><b>${+b.neurons}</b><span>neurônios</span></div><div><b>${b.score == null ? '?' : pc(b.score)}</b><span>na prova do servidor</span></div></div><p><span>Mundo:</span> <b>${esc(M.MUNDOS[b.world]?.n || '')}</b></p>` : ''}
  <div class="bar"><button class="btn" id="cab" ${podeR ? '' : 'disabled'}>${b.kind === 'mundo' ? 'Treinar neste mundo' : podeR ? 'Abrir e remixar' : 'Remix desligado pelo autor'}</button>${b.kind === 'mundo' && podeR ? '<button id="ced">Remixar o mapa</button>' : ''}<button id="cli" aria-pressed="${b.liked}">♥ ${+b.likes_count}</button><button id="cco">Copiar link</button></div><p id="cst" class="hint" role="status"></p>
  ${b.meu ? `<div class="bar"><button id="cvi">${b.visibility === 'public' ? 'Tornar privada' : 'Tornar pública'}</button><button id="cedt">Editar texto</button><button id="cap">Apagar</button></div>` : '<button id="cde" class="fino">Denunciar</button>'}
  <h3>Comentários</h3><div id="ccm"></div><form id="cf"><label class="sr" for="ct">Comentar</label><textarea id="ct" rows="2" maxlength="2000" placeholder="Escreva um comentário"></textarea><button>Comentar</button></form></div></div>${b.remixes.length ? `<h3>Remixes</h3><div class="grade" id="crx"></div>` : ''}`;
  if (b.remixes.length) $('crx').innerHTML = b.remixes.map(r => carta({ ...r, data: r.kind === 'cerebro' ? null : null })).join('');
  montaPalco(b); const falha = f => async () => { try { await f(); } catch (e) { if (e.status === 401) pedeConta('Entre para participar.'); else $('cst').textContent = e.message; } };
  const coments = () => { $('ccm').innerHTML = b.comentarios.length ? b.comentarios.map(c => `<div class="cm"><p>${pessoa(c.handle)} <span class="hint">${quando(c.created_at)}</span></p><p translate="no">${esc(c.body)}</p>${c.meu || b.meu ? `<button class="fino" data-ax="${esc(c.id)}">Apagar</button>` : ''}${c.meu ? '' : `<button class="fino" data-dx="${esc(c.id)}">Denunciar</button>`}</div>`).join('') : '<p class="hint">Nenhum comentário ainda.</p>'; }; coments();
  $('ccm').onclick = e => { const a = e.target.dataset?.ax, d = e.target.dataset?.dx; if (a) falha(async () => { await api(`cerebros/${b.id}/comentarios?c=${a}`, { method: 'DELETE' }); b.comentarios = b.comentarios.filter(c => c.id !== a); coments(); })(); if (d) denuncia('brain_comment', d); };
  $('cf').onsubmit = e => { e.preventDefault(); const t = $('ct').value.trim(); if (t) falha(async () => { b.comentarios.push(await api(`cerebros/${b.id}/comentarios`, { method: 'POST', json: { texto: t } })); $('ct').value = ''; coments(); })(); };
  $('cli').onclick = falha(async () => { const r = await api(`cerebros/${b.id}/curtir`, { method: b.liked ? 'DELETE' : 'POST' }); b.liked = r.curtiu; $('cli').setAttribute('aria-pressed', r.curtiu); $('cli').textContent = '♥ ' + r.total; });
  $('cco').onclick = async () => { const u = location.origin + '/c/' + b.slug; try { await navigator.clipboard.writeText(u); $('cst').textContent = b.visibility === 'public' ? 'Link copiado.' : 'Link copiado, mas só você consegue abrir enquanto for privada.'; } catch (e) { $('cst').textContent = u; } };
  $('cab').onclick = () => abrir(b, false); if ($('ced')) $('ced').onclick = () => abrir(b, true);
  if ($('cseg')) $('cseg').onclick = falha(async () => { await api('follow/' + encodeURIComponent(b.owner_handle), { method: b.segue ? 'DELETE' : 'POST' }); b.segue = !b.segue; $('cseg').textContent = b.segue ? 'Seguindo' : 'Seguir'; $('cseg').setAttribute('aria-pressed', b.segue); });
  if ($('cde')) $('cde').onclick = () => denuncia('brain', b.id);
  if (b.meu) { $('cvi').onclick = falha(async () => { await api('cerebros/' + b.id, { method: 'PATCH', json: { publico: b.visibility !== 'public' } }); criacao(slug); });
    $('cap').onclick = () => { caixa(`<h2>Apagar esta criação?</h2><p translate="no">${esc(b.name)}</p><p>Os remixes de outras pessoas continuam existindo. Isso não dá para desfazer.</p><p class="err" id="ape"></p><div class="bar"><button id="aps" class="btn">Apagar para sempre</button><button data-fecha>Cancelar</button></div>`); $('aps').onclick = async () => { try { await api('cerebros/' + b.id, { method: 'DELETE' }); dlg.close(); quem(); location.hash = 'eu'; } catch (e) { $('ape').textContent = e.message; } }; };
    $('cedt').onclick = () => { caixa(`<form id="fe"><h2>Editar texto</h2><label>Nome<input id="en" required minlength="2" maxlength="60" value="${esc(b.name)}"></label><label>Descrição<textarea id="ed" rows="4" maxlength="600">${esc(b.description)}</textarea></label><label class="ck"><input type="checkbox" id="er" ${b.remixable ? 'checked' : ''}> Outras pessoas podem remixar</label><p id="ee" class="err"></p><div class="bar"><button class="btn">Salvar</button><button type="button" data-fecha>Cancelar</button></div></form>`); $('fe').onsubmit = async e => { e.preventDefault(); try { await api('cerebros/' + b.id, { method: 'PATCH', json: { nome: $('en').value, descricao: $('ed').value, remix: $('er').checked } }); dlg.close(); criacao(slug); } catch (x) { $('ee').textContent = x.message; } }; }; }
}
function abrir(b, editar) {
  try { if (b.kind === 'cerebro') { if (b.world === 'criado' && b.data.mapa) { st.mundo0 = M.limpaMapa(b.data.mapa); st.mundoNome = ''; } A.abre(M.limpa(b.data.g), b.world); location.hash = 'laboratorio'; } else if (b.kind === 'vida') { A.vida = V.limpa(b.data); location.hash = 'vida'; } else { const m = M.limpaMapa(b.data); if (editar) { Mundos.carrega(m, b.name); location.hash = 'mundos'; } else { Mundos.treinar(m, b.name); return; } } if (!b.meu || b.kind !== 'mundo') st.de[b.kind] = { id: b.id, nome: b.name }; A.salvar(); } catch (e) { $('cst').textContent = e.message; }
}
function denuncia(tipo, id) { if (!eu) return pedeConta('Entre para denunciar.'); caixa(`<form id="fd"><h2>Denunciar</h2><label>O que há de errado?<textarea id="dm" rows="3" required minlength="3" maxlength="1000"></textarea></label><p id="de" class="err"></p><div class="bar"><button class="btn">Enviar</button><button type="button" data-fecha>Cancelar</button></div></form>`); $('fd').onsubmit = async e => { e.preventDefault(); try { await api('reports', { method: 'POST', json: { target_type: tipo, target_id: id, reason: $('dm').value } }); caixa('<h2>Obrigado</h2><p>A equipe vai olhar.</p><button data-fecha>Fechar</button>'); } catch (x) { $('de').textContent = x.message; } }; }

// ---------- desafio do dia ----------
let quadroD = ''; const antes = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const linha = (r, i, ver) => `<tr class="${eu && r.handle === eu.handle ? 'eu' : ''}"><td>${i + 1}</td><td>${pessoa(r.handle)}</td><td class="n">${+r.size}</td><td class="n">${+r.neurons}</td><td>${ver || (eu && r.handle === eu.handle) ? `<button class="fino" data-ver="${esc(r.handle)}">Abrir</button>` : ''}</td></tr>`;
async function placar(quadro, alvo, ver) {
  await pronto; if (!no_ar) { alvo.innerHTML = '<p class="hint">O placar aparece no site da Thinking. Aqui você pode jogar e copiar o resultado.</p>'; return; }
  try { const r = await api('cerebros/placar?quadro=' + encodeURIComponent(quadro)); alvo.innerHTML = r.linhas.length ? `${r.eu ? `<p><span>Sua posição:</span> <b>${+r.eu.posicao}</b> <span>de</span> ${+r.total}</p>` : ''}<table><thead><tr><th></th><th>Pessoa</th><th class="n">Tamanho</th><th class="n">Neurônios</th><th></th></tr></thead><tbody>${r.linhas.map((x, i) => linha(x, i, ver)).join('')}</tbody></table>` : '<p>Ninguém no placar ainda. O primeiro lugar está livre.</p>'; alvo.onclick = async e => { const h = e.target.dataset?.ver; if (!h) return; try { const s = await api(`cerebros/placar?quadro=${encodeURIComponent(quadro)}&ver=${encodeURIComponent(h)}`); const dia = quadro.startsWith('dia:') && quadro.slice(4) === M.hojeUTC(); if (dia) A.vai(null, M.hojeUTC()); const q = M.limpa(s.data); if (dia) A.muda(() => { const G = A.g; Object.assign(G, q); }); else A.abre(q, s.mundo); location.hash = 'laboratorio'; } catch (x) { alvo.insertAdjacentHTML('afterbegin', aviso(x)); } }; } catch (e) { alvo.innerHTML = aviso(e); }
}
function desafio() {
  const D = M.desafio(M.hojeUTC()), m = M.MUNDOS[D.w], r = st.rec['dia:' + D.dia]; quadroD = 'dia:' + D.dia;
  $('dcard').innerHTML = `<p class="num"><span>Desafio</span> ${D.n}</p><h2>${m.n}</h2><p>${m.d}</p>${D.regra ? `<p class="regra">${D.regra}</p>` : ''}<p><span>Vence o menor cérebro que passar na prova secreta.</span></p>${eu?.sequencia ? `<p><b>${eu.sequencia}</b> <span>${eu.sequencia === 1 ? 'dia seguido' : 'dias seguidos'}</span></p>` : ''}${r?.t ? `<p><span>Seu menor tamanho hoje:</span> <b>${r.t}</b></p>` : ''}<div class="bar"><button id="djo">Jogar agora</button>${r?.t ? '<button id="den">Enviar para o placar</button>' : ''}</div><p id="dst" role="status"></p><p><span>Acaba em</span> <b id="drel"></b></p>`;
  $('djo').onclick = () => { A.vai(null, D.dia); location.hash = 'laboratorio'; }; if ($('den')) $('den').onclick = () => { A.vai(null, D.dia); recorde('dia:' + D.dia, A.g); }; relogio(); placar(quadroD, $('dplacar'), false);
  $('dant').innerHTML = Array.from({ length: 7 }, (_, i) => { const q = M.desafio(antes(i + 1)); return q.n < 1 ? '' : `<button data-d="${q.dia}"><b>${q.n}</b> <span>${M.MUNDOS[q.w].n}</span></button>`; }).join('') || '<p class="hint">O primeiro desafio é hoje.</p>';
}
$('dant').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; const D = M.desafio(b.dataset.d); caixa(`<h2>${M.MUNDOS[D.w].n}</h2><p>${D.regra}</p><p class="hint">Este já terminou, então as soluções estão abertas.</p><div id="pa"></div><button data-fecha>Fechar</button>`); placar('dia:' + D.dia, $('pa'), true); $('pa').addEventListener('click', q => { if (q.target.dataset?.ver) setTimeout(() => dlg.close(), 300); }); };
$('pmundo').innerHTML = A.opt(Object.fromEntries(Object.entries(M.MUNDOS).filter(([k]) => k !== 'criado').map(([k, v]) => [k, v.n])), 'labirinto'); $('pmundo').onchange = () => placar('mundo:' + $('pmundo').value, $('psempre'), true);
const relogio = () => { const e = $('drel'); if (!e) return; const s = 86400 - Math.floor(Date.now() / 1000) % 86400; e.textContent = [s / 3600, s / 60 % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':'); if (s === 86400) desafio(); }; setInterval(() => { if (A.vista === 'desafio') relogio(); }, 1000);

// ---------- minha página ----------
const SELOS = [['Primeira criação', q => q.criacoes > 0], ['Cinco criações', q => q.criacoes >= 5], ['No placar', q => q.recordes > 0], ['Dez recordes', q => q.recordes >= 10], ['Três dias seguidos', q => q.sequencia >= 3], ['Uma semana inteira', q => q.sequencia >= 7], ['Trinta dias', q => q.sequencia >= 30], ['Querido', q => q.reputacao >= 25]];
async function minha() {
  const C = $('econteudo'); C.innerHTML = '<p class="hint">Carregando...</p>'; await quem(); if (!no_ar) { C.innerHTML = SEM; return; } if (!eu) { C.innerHTML = aviso(new Falha('Entre para ver suas criações e avisos.', 401)); return; }
  try { const [c, a] = await Promise.all([api('cerebros?de=eu'), api('cerebros/avisos')]); const T = { curtiu: 'curtiu', comentou: 'comentou em', remixou: 'fez um remix:', seguiu: 'começou a seguir você' };
    C.innerHTML = `<h2 translate="no">${esc(eu.nome)}</h2><div class="nums"><div><b>${eu.sequencia}</b><span>dias seguidos</span></div><div><b>${eu.recordes}</b><span>recordes</span></div><div><b>${eu.criacoes}</b><span>criações</span></div><div><b>${eu.reputacao}</b><span>reputação</span></div></div><div class="selos">${SELOS.map(([n, f]) => `<span class="${f(eu) ? 'on' : ''}">${n}</span>`).join('')}</div><div class="bar"><a href="/u/${encodeURIComponent(eu.handle)}" class="bt">Minha página pública</a><a href="/app/conta" class="bt">Minha conta</a></div><div class="cr"><div><h3>Minhas criações</h3><div class="grade">${c.items.map(b => carta(b)).join('') || '<p>Você ainda não publicou nada.</p>'}</div></div><div><h3>Avisos</h3>${a.items.map(x => `<p class="cm">${pessoa(x.handle)} <span>${T[x.tipo]}</span> ${x.slug ? `<a href="#criacao-${esc(x.slug)}" translate="no">${esc(x.name)}</a>` : ''} <span class="hint">${quando(x.created_at)}</span></p>`).join('') || '<p>Nenhum aviso novo.</p>'}</div></div>`; } catch (e) { C.innerHTML = aviso(e); }
}
Object.assign(A.aoAbrir, { explorar: () => explorar(), criacao, desafio: () => { pronto.then(desafio); placar('mundo:' + $('pmundo').value, $('psempre'), true); }, eu: minha });
window.Rede = { publicar, recorde, api };
$('vpub').onclick = () => publicar('vida'); $('lpub').onclick = () => publicar('cerebro');
})();
