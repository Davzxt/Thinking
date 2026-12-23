"""Contas, comparações, quem ficou com quanto e quem fez o quê.
Partiu das funções do DeepSeek; aqui elas valem para mais frases e só respondem quando a estrutura é clara."""
import re

N = r"[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+"
NAO_NOMES = set("Quem Quantos Quantas Qual Quais Onde Quando Como Quanto Que Se E Mas Ele Ela Eles Elas O A Os As Um Uma Com Sem Para Em No Na Do Da De Por Depois Antes Então Some Calcule".split())

PALAVRAS = {"zero":0,"um":1,"uma":1,"dois":2,"duas":2,"três":3,"tres":3,"quatro":4,"cinco":5,"seis":6,"sete":7,"oito":8,"nove":9,
 "dez":10,"onze":11,"doze":12,"treze":13,"catorze":14,"quatorze":14,"quinze":15,"dezesseis":16,"dezessete":17,"dezoito":18,
 "dezenove":19,"vinte":20,"trinta":30,"quarenta":40,"cinquenta":50,"sessenta":60,"setenta":70,"oitenta":80,"noventa":90,"cem":100,"mil":1000}

def numeros_por_extenso(s):
    s = re.sub(r"\b(" + "|".join(PALAVRAS) + r")\b", lambda m: str(PALAVRAS[m.group()]), s)
    for _ in range(2):  # "vinte e três"
        s = re.sub(r"\b([2-9]0) e ([1-9])\b", lambda m: str(int(m.group(1)) + int(m.group(2))), s)
    return s

def fmt(x):
    return str(int(round(x))) if abs(x - round(x)) < 1e-9 else f"{x:.6f}".rstrip("0").rstrip(".").replace(".", ",")

NUM = r"(\d+(?:[.,]\d+)?)"
def val(t): return float(t.replace(",", "."))

def conta(q):
    s = numeros_por_extenso(q.lower()).strip(" ?.!")
    if not re.search(r"\d", s): return None
    casos = [
        (rf"(?:some|somar|soma de|soma entre|adicione|juntar|junte|juntando)\D*?{NUM}\s*(?:e|com|a|mais|\+)\s*{NUM}", lambda a, b: a + b),
        (rf"(?:subtraia|subtrair|tire|tirar|retire)\D*?{NUM}\s*(?:de|do total de)\s*{NUM}", lambda a, b: b - a),
        (rf"diferença entre\s*{NUM}\s*e\s*{NUM}", lambda a, b: abs(a - b)),
        (rf"(?:multiplique|produto de|produto entre)\D*?{NUM}\s*(?:por|e)\s*{NUM}", lambda a, b: a * b),
        (rf"(?:divida|divisão de)\D*?{NUM}\s*(?:por|e)\s*{NUM}", lambda a, b: a / b if b else None),
        (rf"{NUM}\s*(?:por cento|%)\s*de\s*{NUM}", lambda a, b: a * b / 100),
    ]
    for padrao, f in casos:
        m = re.search(padrao, s)
        if m:
            r = f(val(m.group(1)), val(m.group(2)))
            return None if r is None else fmt(r)
    for palavra, f in (("dobro", 2), ("triplo", 3), ("metade", 0.5)):
        m = re.search(rf"{palavra} de\s*{NUM}", s)
        if m: return fmt(val(m.group(1)) * f)
    # expressão escrita: "12 mais 7 vezes 2"
    e = s
    for p, op in ((r"\bmultiplicado por\b|\bvezes\b|×|(?<=\d)\s*x\s*(?=\d)", "*"), (r"\bdividido por\b|÷", "/"), (r"\bmais\b", "+"), (r"\bmenos\b", "-")):
        e = re.sub(p, f" {op} ", e)
    m = re.search(r"\d[\d,.]*(?:\s*[+\-*/]\s*\d[\d,.]*)+", e)
    if m and re.match(r"^(quanto|calcule|qual o resultado|qual e o resultado|qual é o resultado|\d)", s):
        expr = m.group().replace(",", ".")
        if len(expr) < 80 and "**" not in expr:
            try: return fmt(eval(expr, {"__builtins__": {}}))
            except (SyntaxError, ZeroDivisionError): return None
    return None

# adjetivo -> (escala, sentido): "baixo" é o contrário de "alto"
ESCALAS = {}
for pos, neg in (("alto","baixo"),("velho","novo"),("rápido","lento"),("forte","fraco"),("pesado","leve"),("grande","pequeno"),("rico","pobre"),("caro","barato")):
    for adj, sinal in ((pos, 1), (neg, -1)):
        for forma in (adj, adj[:-1] + "a" if adj.endswith("o") else adj):
            ESCALAS[forma] = (pos, sinal)
ESCALAS.update({"jovem": ("velho", -1), "maior": ("grande", 1), "menor": ("grande", -1)})

def comparacao(frases, pergunta):
    pares = []  # (maior, menor) na escala
    for s in (p for f in frases for p in re.split(r";|,? e (?=(?:o |a )?[A-ZÁÉÍÓÚÂÊÔÃÕÇ])", f)):
        m = re.search(rf"\b({N})\b[^.]*?\b(mais|menos|maior|menor)\b\s*([a-záéíóúâêôãõç]*)\s*[^.]*?\bque (?:o |a )?({N})\b", s)
        if not m: continue
        a, grau, adj, b = m.groups()
        sinal = -1 if grau in ("menos", "menor") else 1
        sinal *= ESCALAS.get(adj, ("", 1))[1]
        pares.append((a, b) if sinal > 0 else (b, a))
    if not pares: return None
    m = re.search(r"\b(mais|menos|maior|menor)\b\s*([a-záéíóúâêôãõç]*)", pergunta.lower())
    if not m: return None
    quer = -1 if m.group(1) in ("menos", "menor") else 1
    quer *= ESCALAS.get(m.group(2), ("", 1))[1]
    nomes = {x for p in pares for x in p}
    perdedores = {b for _, b in pares}
    ganhadores = {a for a, _ in pares}
    r = [x for x in nomes if x not in (perdedores if quer > 0 else ganhadores)]
    return r[0] if len(r) == 1 else None

PERDE = r"perdeu|comeu|gastou|vendeu|usou|quebrou|doou|jogou fora"
GANHA = r"ganhou|recebeu|comprou|achou|encontrou|juntou"
DA = r"deu|entregou|emprestou|passou|mandou"
TIRA = r"pegou|tirou|levou|tomou"

def posses(frases, pergunta):
    saldo, atual, dono = {}, None, None
    partes = [p for f in frases for p in re.split(r",| e (?=(?:%s|%s|%s|%s)\b)| depois " % (PERDE, GANHA, DA, TIRA), f)]
    for s in partes:
        s = numeros_por_extenso(s)
        nomes = [x for x in re.findall(rf"\b{N}\b", s) if x not in NAO_NOMES]
        v = re.search(rf"\b(tinha|tem|possui|{DA}|{TIRA}|{PERDE}|{GANHA})\b\D*?(\d+)", s)
        if not v:
            continue
        verbo, k = v.group(1), int(v.group(2))
        antes = [x for x in re.findall(rf"\b{N}\b", s[:v.start()]) if x not in NAO_NOMES]
        sujeito = antes[-1] if antes else atual
        if not sujeito: continue
        atual = sujeito
        outros = [x for x in nomes if x != sujeito]
        outro = outros[0] if outros else None
        if re.fullmatch(r"tinha|tem|possui", verbo):
            saldo[sujeito], dono = k, sujeito
        elif re.fullmatch(DA, verbo):
            if sujeito in saldo: saldo[sujeito] -= k
            if outro: saldo[outro] = saldo.get(outro, 0) + k
        elif re.fullmatch(TIRA, verbo):
            origem = outro or (dono if re.search(r"\bdel[ae]s?\b|\bdel[ae]\b", s) else None)
            saldo[sujeito] = saldo.get(sujeito, 0) + k
            if origem and origem != sujeito and origem in saldo: saldo[origem] -= k
        elif re.fullmatch(PERDE, verbo):
            if sujeito in saldo: saldo[sujeito] -= k
        else:
            saldo[sujeito] = saldo.get(sujeito, 0) + k
    if not saldo or not re.search(r"\bquant[oa]s\b", pergunta.lower()): return None
    if re.search(r"ao todo|juntos|no total", pergunta.lower()): return str(sum(saldo.values()))
    for nome in re.findall(rf"\b{N}\b", pergunta):
        if nome in saldo: return str(saldo[nome])
    return None

def quem_fez(frases, pergunta):
    fatos = []
    for s in frases:
        m = re.search(rf"^\s*(?:(?:o|a) )?({N})\s+([a-záéíóúâêôãõç]+)\s+(?:(?:o|a|os|as|um|uma) )?(.+?)\s*$", s.strip(" ."))
        if m and m.group(1) not in NAO_NOMES:
            fatos.append((m.group(1), m.group(2), m.group(3).lower()))
    m = re.search(r"^\s*quem\s+([a-záéíóúâêôãõç]+)\s+(?:(?:o|a|os|as|um|uma) )?([^?]+)", pergunta.lower())
    if not m or not fatos: return None
    verbo, coisa = m.group(1), m.group(2).strip()
    achados = [q for q, v, c in fatos if c == coisa and v[:4] == verbo[:4]] or [q for q, _, c in fatos if c == coisa]
    return achados[0] if len(set(achados)) == 1 else None

def raciocinar(q):
    frases = [f for f in re.split(r"(?<=[.!?])\s+", q.strip()) if f]
    if len(frases) > 1:
        contexto, pergunta = frases[:-1], frases[-1]
        for f in (posses, comparacao, quem_fez):
            r = f([x.strip(" .!") for x in contexto], pergunta)
            if r is not None: return r
    return conta(q)
