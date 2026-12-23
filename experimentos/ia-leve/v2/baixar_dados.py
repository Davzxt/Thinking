"""Baixa e prepara os dados (precisa de internet; roda FORA da sandbox, antes do treino).
Uso: python3 baixar_dados.py pasta_dados
Wikipédia em português (CC BY-SA 4.0) e MKQA da Apple (CC BY-SA 3.0): atribua e mantenha a licença."""
import bz2, collections, gzip, hashlib, html, json, os, re, sys, urllib.request
import xml.etree.ElementTree as ET

DUMP = "https://dumps.wikimedia.org/ptwiki/latest/ptwiki-latest-pages-articles"
PARTES = ["1.xml-p1p105695.bz2", "2.xml-p105696p513712.bz2", "3.xml-p513713p1629224.bz2"]
MKQA = "https://raw.githubusercontent.com/apple/ml-mkqa/main/dataset/mkqa.jsonl.gz"

def baixar(url, destino):
    if os.path.exists(destino): return
    print("baixando", url, flush=True)
    req = urllib.request.Request(url, headers={"User-Agent": "ia-leve/2.0"})
    with urllib.request.urlopen(req) as r, open(destino + ".parte", "wb") as f:
        while bloco := r.read(1 << 20): f.write(bloco)
    os.rename(destino + ".parte", destino)

LINK = re.compile(r"\[\[([^\[\]|#]*)(?:#[^\[\]|]*)?(?:\|([^\[\]]*))?\]\]")
INTERNO = re.compile(r"\{\{([^{}]*)\}\}")

def modelo(m):
    """Troca os poucos modelos {{...}} que carregam informação; apaga o resto."""
    p = [x.strip() for x in m.group(1).split("|")]
    nome, args = p[0].lower(), [x for x in p[1:] if "=" not in x]
    if nome.startswith(("dni", "nascimento", "morte", "data de", "dtlink", "dtext")) and len(args) >= 3:
        return f"{args[0]} de {args[1]} de {args[2]}"
    if nome in ("nowrap", "lang", "fmtn", "formatnum", "unidade", "convert", "converter") and args:
        return " ".join(args[-2:]) if nome in ("unidade", "convert", "converter") else args[-1]
    if nome in ("plainlist", "flatlist", "lista", "ubl", "unbulleted list", "hlist"):
        return ", ".join(args)
    return ""

def limpar(t):
    for _ in range(6):
        t, n = INTERNO.subn(modelo, t)
        if not n: break
    t = re.sub(r"\{\|.*?\|\}", " ", t, flags=re.S)
    t = re.sub(r"\[\[(?:Ficheiro|Imagem|Arquivo|File|Categoria)[^\[\]]*(?:\[\[[^\]]*\]\][^\[\]]*)*\]\]", " ", t, flags=re.I)
    t = LINK.sub(lambda m: m.group(2) if m.group(2) is not None else m.group(1), t)
    t = re.sub(r"<br\s*/?>", ", ", t)
    t = re.sub(r"<[^>]+>", " ", t)
    t = t.replace("'''", "").replace("''", "")
    return re.sub(r"\s+", " ", t).strip(" ,")

def ficha(texto):
    """Devolve (tipo, campos) da primeira infobox e o texto sem ela."""
    m = re.search(r"\{\{\s*(Info(?:box)?[/ _][^|\n{}]*)", texto, re.I)
    if not m: return "", {}
    i, fundo, campos, atual, chaves = m.start(), 0, [], "", 0
    while i < len(texto):
        par = texto[i:i+2]
        if par in ("{{", "[["):
            fundo += 1; atual += par; i += 2; continue
        if par in ("}}", "]]"):
            fundo -= 1
            if fundo == 0: break
            atual += par; i += 2; continue
        if texto[i] == "|" and fundo == 1:
            campos.append(atual); atual = ""
        else: atual += texto[i]
        i += 1
    campos.append(atual)
    d = {}
    for c in campos[1:]:
        if "=" in c:
            k, v = c.split("=", 1)
            v = limpar(re.sub(r"<ref[^>]*?/>|<ref[^>]*>.*?</ref>", "", v, flags=re.S))
            k = k.strip().lower()
            if v and len(v) < 200 and not re.match(r"(imagem|legenda|mapa|bandeira|brasao|largura|tamanho|foto)", k):
                d[k] = v
    return m.group(1).strip(), d

def texto_corrido(t, limite):
    """Introdução e começo das seções, sem referências nem listas."""
    t = re.sub(r"<ref[^>]*?/>|<ref[^>]*>.*?</ref>", "", t[:limite * 5], flags=re.S)
    t = re.split(r"\n==+ *(?:Referências|Ver também|Ligações externas|Bibliografia|Notas)", t)[0]
    t = re.sub(r"^\s*(?:==.*==|[*#:;|!].*)\s*$", "", t, flags=re.M)
    return limpar(t)[:limite]

def artigo(titulo, t, limite):
    t = re.sub(r"<!--.*?-->", "", t[:60000], flags=re.S)
    tipo, campos = ficha(t)
    resumo = texto_corrido(t, limite)
    return [titulo, tipo, campos, resumo] if len(resumo) > 60 else None

def extrair(partes, saida):
    links, apelidos, total = collections.Counter(), collections.defaultdict(list), 0
    tmp = saida + ".tmp"
    with open(tmp, "w", encoding="utf-8") as out:
        for n, arq in enumerate(partes):
            limite = 2400 if n == 0 else 1100  # a primeira parte tem os artigos mais centrais
            with bz2.open(arq, "rb") as f:
                titulo, ns, destino = "", "", ""
                for _, el in ET.iterparse(f):
                    tag = el.tag.rsplit("}", 1)[-1]
                    if tag == "title": titulo = el.text or ""
                    elif tag == "ns": ns = el.text
                    elif tag == "redirect": destino = el.get("title", "")
                    elif tag == "text" and ns == "0":
                        t = el.text or ""
                        if destino: apelidos[destino].append(titulo)
                        else:
                            for m in LINK.finditer(t): links[m.group(1).strip()] += 1
                            a = artigo(titulo, t, limite)
                            if a:
                                out.write(json.dumps(a, ensure_ascii=False) + "\n")
                                total += 1
                    elif tag == "page": destino = ""; el.clear()
            print(arq, "pronta:", total, "artigos", flush=True)
    with open(tmp, encoding="utf-8") as f, gzip.open(saida, "wt", encoding="utf-8", compresslevel=5) as out:
        for l in f:
            titulo, tipo, campos, resumo = json.loads(l)
            out.write(json.dumps([titulo, tipo, campos, resumo, links[titulo], apelidos.get(titulo, [])[:12]],
                                 ensure_ascii=False) + "\n")
    os.remove(tmp)
    print(total, "artigos em", saida)

def separar_mkqa(arq, pasta):
    """70% para aprender, 30% para prova (a prova não vai para a pasta do treino)."""
    treino, prova = [], []
    for l in gzip.open(arq, "rt", encoding="utf-8"):
        d = json.loads(l)
        ans = d["answers"]["pt"]
        if {a["type"] for a in ans} & {"unanswerable", "long_answer", "binary"}: continue
        gab = []
        for a in ans:
            for t in [a.get("text")] + a.get("aliases", []):
                if t and t not in gab: gab.append(t)
        if not gab: continue
        h = int(hashlib.md5(str(d["example_id"]).encode()).hexdigest(), 16) % 10
        (prova if h < 3 else treino).append(json.dumps({"p": d["queries"]["pt"], "g": gab}, ensure_ascii=False) + "\n")
    open(os.path.join(pasta, "perguntas_treino.jsonl"), "w", encoding="utf-8").writelines(treino)
    open(os.path.join(os.path.dirname(os.path.abspath(pasta)), "prova_mkqa.jsonl"), "w", encoding="utf-8").writelines(prova)
    print(len(treino), "perguntas para aprender,", len(prova), "de prova")

if __name__ == "__main__":
    pasta = sys.argv[1] if len(sys.argv) > 1 else "dados"
    os.makedirs(pasta, exist_ok=True)
    bruto = os.path.join(os.path.dirname(os.path.abspath(pasta)), "bruto"); os.makedirs(bruto, exist_ok=True)
    partes = [os.path.join(bruto, f"wiki{i + 1}.xml.bz2") for i in range(len(PARTES))]
    for nome, destino in zip(PARTES, partes): baixar(DUMP + nome, destino)
    baixar(MKQA, os.path.join(bruto, "mkqa.jsonl.gz"))
    separar_mkqa(os.path.join(bruto, "mkqa.jsonl.gz"), pasta)
    extrair(partes, os.path.join(pasta, "wiki.jsonl.gz"))
