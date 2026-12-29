// Exportação: Python puro e página autônoma.
(function (G) {
const M = G.Motor;
function python(g, w) {
  const net = M.build(g), P = M.params(g), py = f => f.trim().replace(/(\d),(\d)/g, '$1.$2').replace(/;/g, ',').replace(/\^/g, '**').replace(/[a-zA-Z_]+/g, q => { q = q.toLowerCase(); return Object.hasOwn(M.APEL, q) ? M.APEL[q] : q; }).replace(/(^|[^\w.])0+(?=\d)/g, '$1');
  const nos = net.nodes.map((n, i) => { const o = g.nodes[i], nm = (n.k === 'in' ? M.SENS[n.key] : n.k === 'out' ? M.OUTS[n.key] : o.nome) || ''; return `    dict(nome=${JSON.stringify(nm)}, tipo=${JSON.stringify(n.k)}, chave=${JSON.stringify(n.key || '')}, junta=${JSON.stringify(n.agg)}, vies=${+P[net.nE + i].toFixed(4)}, entradas=[${n.inc.map(([j, k]) => `(${j}, ${+P[k].toFixed(4)})`).join(', ')}],\n         f=${n.k === 'in' ? 'None' : 'lambda x, m, p, t, e: ' + py(o.f || 'tanh(x)')}, regras=${JSON.stringify(n.rules.map(r => [r.w, r.op, r.v, r.a, r.q]))}),`; }).join('\n');
  return `# Cérebro exportado do Thinking. Mundo: ${M.MUNDOS[w].n}
# Entradas: ${M.MUNDOS[w].sens.map(k => k + ' (' + M.SENS[k] + ')').join(', ')}
import math, random
sin, cos, tanh = math.sin, math.cos, math.tanh
exp = lambda v: math.exp(min(v, 20))
log = lambda v: math.log(abs(v) + 1e-9)
raiz = lambda v: math.sqrt(abs(v))
sinal = lambda v: (v > 0) - (v < 0)
arred = lambda v: math.floor(v + 0.5)
piso = math.floor
relu = lambda v: max(0, v)
sig = lambda v: 1 / (1 + math.exp(-max(-30, min(30, v))))
se = lambda c, a, b: a if c > 0 else b
acaso = lambda: random.random() * 2 - 1
pi = math.pi
lim = lambda v, a, b: max(a, min(b, v))

NOS = [
${nos}
]
ORDEM = ${JSON.stringify(net.order)}

class Cerebro:
    def __init__(self):
        n = len(NOS)
        self.v, self.px, self.ganho, self.extra = [0.0]*n, [0.0]*n, [1.0]*n, [0.0]*n
        self.sono, self.energia, self.parado, self.t = [0]*n, [0.0]*n, [0]*n, 0
        self.w = [[w for _, w in q["entradas"]] for q in NOS]
        self.w0 = [l[:] for l in self.w]

    def passo(self, **sensores):
        saida, t = {}, self.t
        self.t += 1
        for i in ORDEM:
            q = NOS[i]
            if q["tipo"] == "in":
                self.v[i] = sensores.get(q["chave"], 0) or 0
                continue
            s = [self.v[j] * self.w[i][k] for k, (j, _) in enumerate(q["entradas"])]
            x, a = 0.0, q["junta"]
            if s:
                x = (sum(s) if a == "soma" else sum(s)/len(s) if a == "media" else max(s) if a == "max"
                     else min(s) if a == "min" else math.prod(s) if a == "prod" else s[0] - sum(s[1:]))
            x = (x + q["vies"] + self.extra[i]) * self.ganho[i]
            if self.sono[i] > 0:
                self.sono[i] -= 1
                y = 0.0
            else:
                try:
                    y = float(q["f"](x, self.v[i], self.px[i], t, self.energia[i]))
                except (ZeroDivisionError, OverflowError, ValueError, TypeError):
                    y = 0.0
                y = 0.0 if y != y else lim(y, -5, 5)
            self.px[i] = x
            self.energia[i] += (min(abs(y), 1) - self.energia[i]) * 0.1
            self.parado[i] = 0 if abs(y) > 0.1 else self.parado[i] + 1
            for que, op, val, faz, n in q["regras"]:
                a = {"saida": y, "entrada": x, "energia": self.energia[i], "parado": self.parado[i], "passo": self.t}[que]
                if not (a > val if op == ">" else a < val):
                    continue
                if faz == "forca": self.ganho[i] = lim(self.ganho[i] * n, 0.05, 5)
                elif faz == "vies": self.extra[i] = lim(self.extra[i] + n, -5, 5)
                elif faz == "valor": y = lim(n, -5, 5)
                elif faz == "inverter": y = -y
                elif faz == "dormir": self.sono[i] = int(lim(n, 0, 999))
                elif faz == "hebb":
                    for k, (j, _) in enumerate(q["entradas"]):
                        self.w[i][k] = self.w0[i][k] + lim(self.w[i][k] - self.w0[i][k] + n * self.v[j] * y, -3, 3)
                elif faz == "esquecer":
                    self.w[i] = [w - w * lim(n, 0, 1) for w in self.w[i]]
            self.v[i] = y
            if q["tipo"] == "out":
                saida[q["chave"]] = y
        return saida

if __name__ == "__main__":
    c = Cerebro()
    for _ in range(5):
        print(c.passo(${M.MUNDOS[w].sens.map(k => k + '=0.5').join(', ')}))
`;
}
async function pagina(g, w, op) {
  const [a, b] = await Promise.all(['motor.js', 'desenho.js'].map(f => fetch((G.BASE || '') + f).then(r => { if (!r.ok) throw Error('não carregou'); return r.text(); }))), J = JSON.stringify(g).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Cérebro: ${M.MUNDOS[w].n}</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;background:#fbf8ef;color:#14161f;font:18px Georgia,serif;text-align:center}canvas{width:min(92vw,80vh);height:min(92vw,80vh)}p{margin:0}</style></head><body><canvas id="c"></canvas><p id="p"></p><script>${a}\n${b}<\/script><script>
const g=${J},w=${JSON.stringify(w)},M=Motor,net=M.build(g),P=M.params(g),c=document.getElementById('c'),S=M.provaFinal(w),op=${JSON.stringify(op || null).replace(/</g, '\\u003c')},ru=M.rng(5);let i=0,e,s,o={},u={},ok=0,n=0,h=0,k=0;
function novo(){e=M.MUNDOS[w].make(S[i++%S.length],op);s=M.state(net,i);e.trail=[];e.tt=0}novo();
(function f(){requestAnimationFrame(f);if(h>0){if(!--h)novo();return}if(e.choice&&k++%6)return;M.olha(e,o,e.tt,op,ru);M.step(net,P,s,o,u);e.act(u);if(++e.tt>=M.MUNDOS[w].T)e.done=true;const W=c.clientWidth;if(c.width!=W*2)c.width=c.height=W*2;const x=c.getContext('2d');x.setTransform(2,0,0,2,0,0);Desenho.mundo(x,W,W,e);if(e.done){n++;ok+=e.score;document.getElementById('p').textContent='${M.MUNDOS[w].n}: '+Math.round(100*ok/n)+'% em '+n+(n>1?' tentativas':' tentativa');h=50}})()<\/script></body></html>`;
}
G.Exporta = { python, pagina };
if (typeof module !== 'undefined') module.exports = G.Exporta;
})(typeof window !== 'undefined' ? window : globalThis);
