import sys, re

NUMWORDS = {
 "zero":0,"um":1,"uma":1,"dois":2,"duas":2,"três":3,"tres":3,"quatro":4,"cinco":5,
 "seis":6,"sete":7,"oito":8,"nove":9,"dez":10,"onze":11,"doze":12,"treze":13,
 "catorze":14,"quatorze":14,"quinze":15,"dezesseis":16,"dezessete":17,"dezoito":18,"dezenove":19,"vinte":20
}

SW = set("""Quem Quantos Quantas Qual Quais Onde Quando Como Quanto Que Se E Mas Ele Ela Eles Elas O A Os As Um Uma Dois Duas Para Com Em No Na Do Da Dos Das Ao Aos De Por Entao Então Depois Antes
Aquele Aquela Isso Isto Este Esta Esse Essa Cada Todo Toda Outro Outra Qualquer Nada Tudo Alguém Alguem Ninguém Ninguem""".split())

def names_in(text):
    out = []
    for m in re.finditer(r"\b([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+)\b", text):
        w = m.group(1)
        if w in SW: continue
        if w not in out: out.append(w)
    return out

def fmt_num(x):
    if isinstance(x, float):
        if abs(x - round(x)) < 1e-9: return str(int(round(x)))
        s = f"{x:.6f}".rstrip("0").rstrip(".")
        return s
    return str(x)

def safe_eval(expr):
    expr = expr.replace("×","*").replace("x","*").replace("÷","/").replace("^","**")
    expr = re.sub(r"[^0-9+\-*/().% ]", "", expr)
    try:
        # handle percent "20%" -> (20/100)
        expr2 = re.sub(r"(\d+(?:\.\d+)?)\s*%", r"(\1/100)", expr)
        return eval(expr2, {"__builtins__":{}}, {})
    except Exception:
        return None

def handle_arith(q):
    ql = q.lower()
    # words to operators
    def repl(m):
        return str(NUMWORDS[m.group(0)])
    s = re.sub(r"\b(" + "|".join(NUMWORDS) + r")\b", repl, ql)
    s = s.replace("mais","+").replace("menos","-")
    s = re.sub(r"\bvezes\b|\bmultiplicado por\b", "*", s)
    s = re.sub(r"\bdividido por\b|\bdivisão por\b", "/", s)
    if re.search(r"\bsome\b|\bsoma\b|\badicione\b", s):
        ns=[float(x.replace(",",".")) for x in re.findall(r"\d+(?:[.,]\d+)?", s)]
        if len(ns)>=2: return fmt_num(sum(ns))
    if re.search(r"\bsubtraia\b|\bmenos\b", s):
        ns=[float(x.replace(",",".")) for x in re.findall(r"\d+(?:[.,]\d+)?", s)]
        if len(ns)>=2: return fmt_num(ns[0]-ns[1])
    if re.search(r"\bmultiplique\b", s) or re.search(r"\bvezes\b", s):
        ns=[float(x.replace(",",".")) for x in re.findall(r"\d+(?:[.,]\d+)?", s)]
        if len(ns)>=2: return fmt_num(ns[0]*ns[1])
    if re.search(r"\bdivida\b", s):
        ns=[float(x.replace(",",".")) for x in re.findall(r"\d+(?:[.,]\d+)?", s)]
        if len(ns)>=2 and ns[1]!=0: return fmt_num(ns[0]/ns[1])
    nums = re.findall(r"\d+(?:[.,]\d+)?", s)
    if not nums: return None
    # extract arithmetic expression
    m = re.search(r"(\d[0-9\.,\s+\-*/()×÷%x]*\d|\d)", s)
    if not m: return None
    expr = m.group(1).replace(",",".")
    if not re.search(r"\d\s*[\+\-\*/×÷%x]\s*\d", expr): return None
    v = safe_eval(expr)
    if v is None: return None
    return fmt_num(v)

def handle_compare(q):
    ql = q.lower()
    # want reverse? question about min/max
    sents = re.split(r"[.\n]", q)
    edges = []  # (a, b, sign)  sign=1 means a > b
    for s in sents:
        sl = s.lower()
        ms = re.findall(r"([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)\s+tem\s+mais\s+(\w+)\s+que\s+([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)", s)
        for a,attr,b in ms:
            if a in SW or b in SW: continue
            edges.append((a,b,1))
        ms = re.findall(r"([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)\s+tem\s+menos\s+(\w+)\s+que\s+([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)", s)
        for a,attr,b in ms:
            if a in SW or b in SW: continue
            edges.append((a,b,-1))
        # "A é mais alto que B"
        ms = re.findall(r"([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)\s+[ée]\s+mais\s+\w+\s+que\s+([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)", s)
        for a,b in ms:
            if a in SW or b in SW: continue
            edges.append((a,b,1))
        ms = re.findall(r"([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)\s+[ée]\s+menos\s+\w+\s+que\s+([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)", s)
        for a,b in ms:
            if a in SW or b in SW: continue
            edges.append((a,b,-1))
    if not edges: return None
    # question
    ql_last = sents[-1].lower() if sents else ql
    ask_more = ("quem tem mais" in ql_last) or ("quem é mais" in ql_last) or ("quem tem maior" in ql_last)
    ask_less = ("quem tem menos" in ql_last) or ("quem é menos" in ql_last) or ("quem tem menor" in ql_last) or ("menos" in ql_last and "quem" in ql_last)
    if not (ask_more or ask_less):
        # maybe question is earlier
        if "quem tem menos" in ql or "quem tem menor" in ql: ask_less=True
        elif "quem tem mais" in ql or "quem tem maior" in ql: ask_more=True
        else: return None
    nodes = set()
    for a,b,s in edges:
        nodes.add(a); nodes.add(b)
    # build directed graph: a > b
    gt = {n: set() for n in nodes}  # n greater than these
    lt = {n: set() for n in nodes}
    for a,b,s in edges:
        if s == 1:
            gt[a].add(b); lt[b].add(a)
        else:
            gt[b].add(a); lt[a].add(b)
    def topo_min():
        cands = [n for n in nodes if not lt[n]]
        return cands[0] if cands else None
    if ask_less:
        r = [n for n in nodes if not gt[n]]
        if len(r) == 1: return r[0]
    if ask_more:
        r = [n for n in nodes if not lt[n]]
        if len(r) == 1: return r[0]
    # compute sum
    def score(n, memo={}):
        if n in memo: return memo[n]
        memo[n] = 0
        if not lt[n]: return 0
        v = max(score(x)+1 for x in lt[n])
        memo[n] = v
        return v
    sc = {n: score(n) for n in nodes}
    if ask_less: return min(sc, key=lambda n: sc[n])
    if ask_more: return max(sc, key=lambda n: sc[n])
    return None

def handle_transfer(q):
    sents = re.split(r"[.\n]", q)
    # pattern: Name tinha N coisa e (deu|ganhou|perdeu|recebeu) M (para|de) Name2
    for s in sents:
        m = re.search(r"([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)\s+tinha\s+(\d+)\s+(\w+)\s+e\s+(deu|ganhou|perdeu|recebeu|vendeu|comprou)\s+(\d+)\s+(?:para\s+|de\s+)?([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)?", s)
        if m:
            name, n, thing, verb, k, other = m.groups()
            n=int(n); k=int(k)
            # find who is asked
            ql = q.lower()
            # default: subject
            subject_val = None
            recipient_val = None
            if verb in ("deu","perdeu","vendeu"):
                subject_val = n - k
                recipient_val = k
            else: # ganhou, recebeu, comprou
                subject_val = n + k
                recipient_val = None
            # who is asked? look at question sentence for name
            qtext = q[len(s):] if len(q)>len(s) else q
            names_q = names_in(qtext)
            if other and other in names_q:
                if recipient_val is not None: return str(recipient_val)
                # other's own amount unknown -> try find other's initial
                for s2 in sents:
                    m2 = re.search(re.escape(other)+r"\s+tinha\s+(\d+)", s2)
                    if m2: return str(int(m2.group(1)) + (k if verb in ("deu","vendeu") else (-k if verb in ("ganhou","recebeu") else 0)))
                return str(k)
            return str(subject_val)
    # fallback: simple "N e deu M"
    return None

def handle_guardou(q):
    sents = re.split(r"[.\n]", q)
    mapping = {}
    for s in sents:
        for m in re.finditer(r"([A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]+)\s+guardou\s+(?:as|os|a|o)?\s*([^.,]+)", s):
            who, item = m.group(1), m.group(2).strip().lower()
            if who in SW: continue
            mapping[item] = who
    if not mapping: return None
    ql = q.lower()
    m = re.search(r"quem\s+guardou\s+(?:as|os|a|o)?\s*([^?\n.,]+)", ql)
    if m:
        item = m.group(1).strip()
        if item in mapping: return mapping[item]
        # fuzzy
        for k,v in mapping.items():
            if item in k or k in item: return v
    # maybe "onde está X" etc
    return None

CAP = {"brasil":"Brasília","frança":"Paris","paris":"Paris","portugal":"Lisboa","espanha":"Madri",
 "itália":"Roma","roma":"Roma","alemanha":"Berlim","japão":"Tóquio","china":"Pequim","rússia":"Moscou",
 "estados unidos":"Washington","eua":"Washington","inglaterra":"Londres","argentina":"Buenos Aires",
 "méxico":"Cidade do México","canadá":"Ottawa","egito":"Cairo","índia":"Nova Délhi","coreia do sul":"Seul",
 "australia":"Camberra","austrália":"Camberra","grecia":"Atenas","grécia":"Atenas","suíça":"Berna",
 "holanda":"Amsterdã","bélgica":"Bruxelas","suécia":"Estocolmo","noruega":"Oslo","dinamarca":"Copenhague",
 "finlândia":"Helsinque","polônia":"Varsóvia","turquia":"Ancara","marrocos":"Rabat","chile":"Santiago",
 "peru":"Lima","colômbia":"Bogotá","venezuela":"Caracas","cuba":"Havana","são paulo":"São Paulo",
 "rio de janeiro":"Rio de Janeiro","minas gerais":"Belo Horizonte","bahia":"Salvador"}
FACTS = {
 "quantos dias tem uma semana":"7","quantos dias tem um ano":"365","quantos meses tem um ano":"12",
 "quantas horas tem um dia":"24","quantos minutos tem uma hora":"60","quantos segundos tem um minuto":"60",
 "quantos dedos tem uma mão":"5","quantas patas tem um cachorro":"4","quantas pernas tem uma aranha":"8",
 "quantos continentes existem":"7","quantos planetas tem o sistema solar":"8","qual é a cor do céu":"azul",
 "qual a cor do céu":"azul","quantos estados tem o brasil":"26","qual é a moeda do brasil":"Real",
 "qual a moeda do brasil":"Real","qual é o maior planeta":"Júpiter","qual o maior planeta":"Júpiter",
}

FACTS.update({
 "quem escreveu dom casmurro":"Machado de Assis","quem escreveu dom casmurro?":"Machado de Assis",
 "quem escreveu o cortiço":"Aluísio Azevedo","quem escreveu senhou":"",
 "quem escreveu senhora":"José de Alencar","quem escreveu romeu e julieta":"William Shakespeare",
 "quem escreveu a divina comédia":"Dante Alighieri","quem escreveu dom quixote":"Miguel de Cervantes",
 "qual é a fórmula química da água":"H2O","qual a fórmula química da água":"H2O",
 "qual é a fórmula da água":"H2O","qual a fórmula da água":"H2O",
 "qual é a fórmula química do sal":"NaCl","qual a fórmula do sal":"NaCl",
 "qual é a fórmula química do gás carbônico":"CO2",
 "quantos estados tem o brasil":"26","quantos estados o brasil tem":"26",
 "qual é a capital do brasil":"Brasília","qual a capital do brasil":"Brasília",
 "quem descobriu o brasil":"Pedro Álvares Cabral","quem descobriu a américa":"Cristóvão Colombo",
 "qual é o símbolo químico do ouro":"Au","qual é o símbolo químico da prata":"Ag",
 "qual é o símbolo químico do ferro":"Fe","qual é o símbolo químico do oxigênio":"O",
 "quem pintou a mona lisa":"Leonardo da Vinci","quem pintou a última ceia":"Leonardo da Vinci",
 "qual é o rio mais extenso do mundo":"Amazonas","qual o maior oceano":"Pacífico",
 "qual é o maior oceano do mundo":"Pacífico","qual é o planeta mais próximo do sol":"Mercúrio",
 "qual o planeta mais próximo do sol":"Mercúrio","quem foi o primeiro homem na lua":"Neil Armstrong",
 "quem foi o primeiro presidente do brasil":"Deodoro da Fonseca",
 "qual é a língua falada no brasil":"Português","qual a língua do brasil":"Português",
 "quantos anos tem um século":"100","quantos anos tem uma década":"10",
 "quantos dias tem um ano bissexto":"366","quantos segundos tem um dia":"86400",
 "qual é o animal mais rápido do mundo":"Guepardo","qual é o maior mamífero":"Baleia-azul",
 "qual é o maior animal do mundo":"Baleia-azul","qual é a capital da frança":"Paris",
 "qual é a capital da alemanha":"Berlim","qual é a capital da itália":"Roma",
 "qual é a capital do japão":"Tóquio","qual é a capital da china":"Pequim",
 "qual é a capital dos estados unidos":"Washington","qual é a capital de portugal":"Lisboa",
 "qual é a capital da espanha":"Madri","qual é a capital da argentina":"Buenos Aires",
 "qual é a capital da inglaterra":"Londres","qual é a capital da rússia":"Moscou",
})

def handle_fact(q):
    ql = re.sub(r"[?!.]","",q.lower()).strip()
    if ql in FACTS: return FACTS[ql]
    for k,v in FACTS.items():
        if k in ql: return v
    # capital
    m = re.search(r"capital\s+(?:de|da|do)\s+([a-záéíóúâêôãõç ]+)", ql)
    if m:
        c = m.group(1).strip().rstrip("?")
        for key,val in CAP.items():
            if key == c: return val
        # try partial
        for key,val in CAP.items():
            if key in c or c in key: return val
    return None

def handle_leitura(q):
    # simple passage + question: find sentence/keywords
    # If a passage exists (multiple sentences), answer by keyword overlap
    sents = re.split(r"(?<=[.!?])\s+", q.strip())
    if len(sents) < 2: return None
    question = sents[-1]
    passage = " ".join(sents[:-1])
    ql = question.lower()
    # pick type
    pl = passage.lower()
    # who
    def find_entity(pattern):
        m = re.search(pattern, pl)
        if not m: return None
        # return entity with capital from passage
        return m.group(1)
    for kw,pat in [
        ("quem", r"(?:quem\s+\w+\s+)?([a-záéíóúâêôãõç]+)"),
    ]:
        pass
    # keyword overlap: take nouns from question not in stopwords
    qwords = [w for w in re.findall(r"[a-záéíóúâêôãõç]+", ql) if w not in SW and len(w)>2]
    if not qwords: return None
    best = None; bestscore=0
    for s in sents[:-1]:
        sl = s.lower()
        sc = sum(1 for w in qwords if w in sl)
        if sc > bestscore:
            bestscore = sc; best = s
    if best and bestscore > 0:
        # find capitalized entity in best sentence not in question
        qnames = set(names_in(question))
        cands = [n for n in names_in(best) if n not in qnames]
        if cands: return cands[0]
        # try number
        nums = re.findall(r"\d+", best)
        if nums: return nums[0]
        # try after 'é'
        m = re.search(r"é\s+([^,.;!?]+)", best)
        if m: return m.group(1).strip()
    return None

def answer(q):
    q = q.strip()
    if not q: return ""
    for h in (handle_arith, handle_compare, handle_guardou, handle_transfer):
        r = h(q)
        if r is not None: return r
    r = handle_fact(q)
    if r is not None: return r
    r = handle_leitura(q)
    if r is not None: return r
    # last resort: return first number
    nums = re.findall(r"\d+", q)
    if nums: return nums[0]
    ns = names_in(q)
    if ns: return ns[0]
    return "não sei"

def main():
    for line in sys.stdin:
        print(answer(line))

if __name__ == "__main__":
    main()
