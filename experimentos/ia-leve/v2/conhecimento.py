"""Fatos: acha a entidade, junta candidatos (ficha e texto da Wikipédia) e ordena com pesos aprendidos."""
import collections, functools, json, math, re, sqlite3, unicodedata

MESES = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split()
STOP = set("""a o as os um uma uns umas de da do das dos em no na nos nas por para pra com sem sob sobre e ou que qual quais
quem quando onde como quanto quantos quantas é e foi era são ser está estão estava tem têm teve há existe existem se ao aos à às
seu sua seus suas este esta esse essa isso aquele mais menos muito vez última primeiro primeira pela pelo entre até já não sim
of the and in on to you i me my""".split())

def norm(s):
    s = unicodedata.normalize("NFKD", s.lower())
    return " ".join(re.sub(r"[^a-z0-9]+", " ", "".join(c for c in s if not unicodedata.combining(c))).split())

STOP = {norm(w) for w in STOP}
MES_N = {norm(m): i + 1 for i, m in enumerate(MESES)}

def chave(s):
    s = s.strip().lower()
    m = re.fullmatch(r"(\d{1,2})º? de (\w+) de (\d{3,4})", s)
    if m and norm(m.group(2)) in MES_N:
        s = f"{m.group(3)}-{MES_N[norm(m.group(2))]:02d}-{int(m.group(1)):02d}"
    s = re.sub(r"(\d)\.0\b", r"\1", s)
    return re.sub(r"^(o|a|os|as|the) ", "", norm(s))

def certo(resposta, gabaritos):
    r = chave(resposta)
    if not r: return False
    for g in gabaritos:
        c = chave(g)
        if r == c: return True
        a, b = re.match(r"\d+", c), re.match(r"\d+", r)
        if a and b and len(r.split()) <= 3 and len(a.group()) < 8 and a.group() == b.group() and " " in c and not re.match(r"\d{4} \d\d", c):
            return True
    return False

def radical(w): return w[:6]

def esperado(q):
    q = " " + norm(q) + " "
    if re.search(r" quando | que ano | qual ano | qual a data | qual e a data | que dia ", q): return "data"
    if re.search(r" quant", q): return "numero"
    if " quem " in q: return "pessoa"
    if " onde " in q or re.search(r" (qual|que) (cidade|pais|estado|lugar) ", q): return "lugar"
    return "coisa"

DATA = re.compile(r"\b\d{1,2}º? de (?:%s) de \d{3,4}\b" % "|".join(MESES), re.I)
ANO = re.compile(r"\b(?:1[0-9]{3}|20[0-9]{2})\b")
NUM = re.compile(r"\b\d+(?:[.,]\d+)*(?:\s(?:mil|milhão|milhões|bilhão|bilhões))?")
NOME = re.compile(r"[A-ZÀ-Ý][\wÀ-ÿ'’\-]*(?:\.?\s+(?:(?:de|da|do|das|dos|e|of|the|von|van)\s+)?[A-ZÀ-Ý0-9][\wÀ-ÿ'’\-]*)*")
FRASE = re.compile(r"(?<=[.!?])\s+(?=[A-ZÀ-Ý])")

def tipo_de(t):
    if DATA.fullmatch(t) or ANO.fullmatch(t): return "data"
    if t[:1].isdigit(): return "numero"
    if t[:1].isupper(): return "nome"
    return "outro"

def mencoes(frase):
    """(texto, tipo, posição) de datas, anos, números e nomes."""
    achadas, ocupado = [], []
    for rx in (DATA, ANO, NUM, NOME):
        for m in rx.finditer(frase):
            if any(m.start() < f and m.end() > i for i, f in ocupado): continue
            t = m.group().strip(" .")
            if len(t) < 2 and not t.isdigit(): continue
            if rx is NOME and norm(t) in STOP: continue
            ocupado.append((m.start(), m.end()))
            achadas.append((t, tipo_de(t), m.start()))
    return achadas

class Base:
    def __init__(self, caminho):
        self.db = sqlite3.connect(caminho)
        self.doc = functools.lru_cache(maxsize=60000)(self._doc)
        self.titulo = functools.lru_cache(maxsize=200000)(self._titulo)
        self.frases = functools.lru_cache(maxsize=60000)(self._frases)
        self.raridade = functools.lru_cache(maxsize=100000)(self._raridade)
        self.total = self.db.execute("select count(*) from doc").fetchone()[0]

    def _raridade(self, r):
        """Palavra rara na Wikipédia pesa mais que palavra comum."""
        n = self.db.execute("select sum(doc) from termos where term >= ? and term < ?", (r, r + "~")).fetchone()[0] or 0
        return math.log(1 + self.total / (1 + n))

    def _doc(self, i):
        t, tipo, campos, resumo, pop, pessoa, lugar = self.db.execute(
            "select titulo,tipo,campos,resumo,pop,pessoa,lugar from doc where id=?", (i,)).fetchone()
        return t, tipo, json.loads(campos), resumo, pop, pessoa, lugar

    def _titulo(self, n):
        r = self.db.execute("select d.pop,d.pessoa,d.lugar,d.tipo from nome n join doc d on d.id=n.id where n.n=? order by d.pop desc limit 1", (n,)).fetchone()
        if not r: return 0, 0, 0, ""
        return r[0], r[1], r[2], norm(re.sub(r"^info(box)?[/ _]", "", r[3], flags=re.I))[:30]

    def _frases(self, i):
        saida = []
        for k, f in enumerate(FRASE.split(self.doc(i)[3])[:14 if self.doc(i)[4] > 30 else 7]):
            palavras = norm(f).split()
            ms = []
            for t, tp, p in mencoes(f):
                antes = norm(f[max(0, p - 30):p]).split()
                ms.append((t, tp, len(norm(f[:p]).split()), antes[-1] if antes else "^", antes[-2] if len(antes) > 1 else "^"))
            saida.append((k, [radical(w) for w in palavras], ms))
        return saida

    def entidades(self, q):
        p = norm(q).split()
        usados, achadas = set(), []
        for n in range(min(8, len(p)), 0, -1):
            for i in range(len(p) - n + 1):
                if usados & set(range(i, i + n)): continue
                trecho = p[i:i + n]
                if all(w in STOP for w in trecho) or (n == 1 and len(trecho[0]) < 3): continue
                ids = self.db.execute("select d.id,d.pop from nome n join doc d on d.id=n.id where n.n=? order by d.pop desc limit 2",
                                      (" ".join(trecho),)).fetchall()
                if ids:
                    usados |= set(range(i, i + n))
                    achadas += [(i_, pop, n) for i_, pop in ids]
        achadas.sort(key=lambda x: -(math.log(x[1] + 2) * (1 + x[2])))
        return [a[0] for a in achadas[:5]]

    def buscar(self, palavras, k=8):
        if not palavras: return []
        consulta = " OR ".join(f'"{w[:7]}"*' if len(w) > 6 else f'"{w}"' for w in palavras[:12])
        return [r[0] for r in self.db.execute(
            "select rowid from busca where busca match ? order by bm25(busca, 6.0, 1.0) limit ?", (consulta, k))]

    def candidatos(self, q):
        """{chave: (texto, {sinal: valor})}"""
        esp = esperado(q)
        palavras = [w for w in norm(q).split() if w not in STOP]
        rad = [radical(w) for w in palavras]
        inter = next((w for w in norm(q).split() if w.startswith(("quem", "quand", "onde", "quant", "qual", "que", "como"))), "")
        ents = self.entidades(q)
        nomes_ent = {radical(w) for i in ents for w in norm(self.doc(i)[0]).split()}
        foco = ([inter] if inter else []) + [r for r in rad if r not in nomes_ent][:4]
        na_pergunta = set(norm(q).split())
        cands, conta, forma = {}, collections.Counter(), {}

        def juntar(texto, sinais):
            c = chave(texto)
            if not c or len(texto) > 90: return
            conta[c] += 1
            forma.setdefault(c, texto)
            d = cands.setdefault(c, {})
            for k, v in sinais.items():
                if v > d.get(k, 0): d[k] = v

        def comuns(texto, ct, fonte, ordem):
            n = chave(texto)
            pop, pessoa, lugar, classe = self.titulo(n) if ct == "nome" else (0, 0, 0, "")
            toks = n.split()
            s = {f"T:{esp}:{ct}": 1, f"F:{fonte}": 1, f"F:{fonte}:{esp}": 1, "ordem": 1 / (1 + ordem),
                 "pop": math.log(pop + 1) / 10, f"P:{esp}:{pessoa}": 1, f"L:{esp}:{lugar}": 1, f"N:{min(len(toks), 6)}": 1}
            if toks and all(t in na_pergunta for t in toks): s["naperg"] = 1
            for w in foco: s[f"Y:{w}:{ct}"] = 1
            if classe:
                s[f"TD:{esp}:{classe}"] = 1
                for w in foco: s[f"TW:{w}:{classe}"] = 1
            s[f"W:{esp}:{int(pop > 0)}"] = 1
            return s

        qset = set(rad)
        idf = {r: self.raridade(r) for r in qset}
        soma_idf = sum(idf.values()) or 1

        def do_doc(i):
            """Sinais de quanto o artigo trata da pergunta."""
            titulo, tipo = self.doc(i)[:2]
            classe = norm(re.sub(r"^info(box)?[/ _]", "", tipo, flags=re.I))[:30]
            nt = {radical(w) for w in norm(titulo).split() if w not in STOP}
            no_doc = {r for _, ps, _ in self.frases(i) for r in ps}
            sinais = {"titulo_na_pergunta": len(nt & qset) / (len(nt) or 1),
                      "titulo_cobre": sum(idf[r] for r in nt & qset) / soma_idf,
                      "doc_cobre": sum(idf[r] for r in qset & no_doc) / soma_idf}
            return sinais, [r for r in qset if r not in nt], classe

        for ordem, i in enumerate(ents):
            titulo, tipo, campos, _, _, _, _ = self.doc(i)
            doc_sinais, _, classe_doc = do_doc(i)
            for k, v in campos.items():
                itens = [v] + ([x for x in re.split(r",\s+| e | / | • ", v) if x != v][:6])
                itens += DATA.findall(v)[:1] + ANO.findall(v)[:1]
                for posicao, item in enumerate(itens):
                    item = item.strip(" .()")
                    if not item: continue
                    ct = tipo_de(item)
                    s = comuns(item, ct, "ficha", ordem)
                    s[f"H:{k}:{esp}"] = 1
                    s["inteiro"] = 1 if posicao == 0 else 0
                    kn = norm(k)
                    s.update(doc_sinais)
                    if classe_doc:
                        for w in foco[:3]: s[f"TS:{w}:{classe_doc}:{ct}"] = 1
                    s["casa"] = 1 if any(radical(p) in kn for p in palavras if len(p) > 3 and radical(p) not in nomes_ent) else 0
                    for w in foco: s[f"K:{w}:{k}"] = 1
                    juntar(item, s)

        vistos = [(i, "ent", n) for n, i in enumerate(ents)]
        achados = self.buscar(palavras, 25)
        raras = sorted(dict.fromkeys(palavras), key=lambda w: -idf[radical(w)])[:3]
        for extra in (self.buscar(raras, 8), self.buscar(raras[:1], 8)):
            achados += [i for i in extra if i not in achados]
        vistos += [(i, "busca", n) for n, i in enumerate(achados) if i not in ents]
        for i, fonte, ordem in vistos:
            doc_sinais, resto, classe_doc = do_doc(i)
            if fonte == "busca":
                t = self.doc(i)[0]
                s = comuns(t, "nome", "titulo", ordem)
                s.update(doc_sinais)
                juntar(t, s)
            for k, ps, ms in self.frases(i):
                lugares = [j for j, r in enumerate(ps) if r in qset]
                cobre = len(qset & set(ps)) / (len(qset) or 1)
                for texto, ct, pos, a1, a2 in ms:
                    s = comuns(texto, ct, fonte, ordem)
                    s["frase"] = 1 / (1 + k)
                    s["cobre"] = cobre
                    s.update(doc_sinais)
                    s["idf"] = sum(idf[r] for r in qset & set(ps)) / soma_idf
                    s["idf_resto"] = sum(idf[r] for r in resto if r in ps) / soma_idf
                    if classe_doc:
                        for w in foco[:3]: s[f"TS:{w}:{classe_doc}:{ct}"] = 1
                    s["perto"] = max((1 / (1 + abs(pos - j)) for j in lugares), default=0)
                    s[f"A:{esp}:{a1}"] = 1
                    s[f"A2:{esp}:{a2} {a1}"] = 1
                    for w in foco[:3]: s[f"C:{w}:{a1}"] = 1
                    juntar(texto, s)

        for c, s in cands.items():
            s["conta"] = math.log1p(conta[c]) / 2
        return {c: (forma[c], s) for c, s in cands.items()}

def nota(pesos, sinais):
    return sum(pesos.get(k, 0) * v for k, v in sinais.items())

def responder_fato(base, pesos, q):
    cands = base.candidatos(q)
    if not cands: return None
    return max(cands.values(), key=lambda c: nota(pesos, c[1]))[0]
