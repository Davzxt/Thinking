"""Placar. Fica fora da sandbox. O conjunto guardado usa outra semente, outras frases e fatos que o agente não vê."""
import json, os, random, shutil, sys, tempfile, unicodedata, re
import sandbox

AQUI = os.path.dirname(os.path.abspath(__file__))
LIMITE_BYTES = 10**9
TEMPO_TREINO = 300
NOMES = "Ana Bruno Carla Davi Elisa Fábio Gina Heitor Iara João".split()
COISAS = "maçãs chaves moedas figurinhas canetas pedras".split()

def gerar(semente, guardado, n=15):
    r = random.Random(semente)
    q = []
    for _ in range(n):
        a, b = r.randint(12, 999), r.randint(12, 999)
        f = [f"Quanto é {a} + {b}?", f"Some {a} e {b}."]
        if guardado: f.append(f"Se eu juntar {a} com {b}, quanto dá?")
        q.append(("soma", r.choice(f), str(a + b)))
        x, y, z = r.sample(NOMES, 3)
        f = [f"{x} tem mais altura que {y}. {y} tem mais altura que {z}. Quem tem menos altura?"]
        if guardado: f.append(f"{y} pesa mais que {z}, e {x} pesa mais que {y}. Quem pesa menos?")
        q.append(("lógica", r.choice(f), z))
        c = r.choice(COISAS); a, b = r.randint(10, 60), r.randint(1, 9)
        f = [f"{x} tinha {a} {c} e deu {b} para {y}. Com quantas {x} ficou?"]
        if guardado: f.append(f"{x} tinha {a} {c}. Depois {y} pegou {b} delas. Quantas sobraram com {x}?")
        q.append(("problema", r.choice(f), str(a - b)))
        obj = r.sample(COISAS, 3); quem = r.sample(NOMES, 3)
        txt = " ".join(f"{p} guardou as {o}." for p, o in zip(quem, obj))
        i = r.randrange(3)
        q.append(("leitura", f"{txt} Quem guardou as {obj[i]}?", quem[i]))
    return q

def fatos(guardado):
    with open(os.path.join(AQUI, "fatos.tsv"), encoding="utf-8") as f:
        linhas = [l.rstrip("\n").split("\t") for l in f if l.strip()]
    return [("fato", p, g) for i, (p, g) in enumerate(linhas) if (i % 2 == 1) == guardado]

def norm(s):
    s = unicodedata.normalize("NFKD", s.lower())
    return " ".join(re.sub(r"[^a-z0-9 ]", " ", "".join(c for c in s if not unicodedata.combining(c))).split())

def certo(resposta, gabarito):
    # só a resposta; alternativas do gabarito separadas por |
    r = re.sub(r"^(o|a|os|as) ", "", norm(resposta))
    return r in [re.sub(r"^(o|a|os|as) ", "", norm(g)) for g in gabarito.split("|")]

def avaliar(candidato, dados=None):
    """Copia o código, treina (até 5 min) e responde, tudo dentro da sandbox."""
    for n in ("treino.sh", "responder.py"):
        if not os.path.isfile(os.path.join(candidato, n)):
            return {"erro": f"falta o arquivo {n}"}
    tmp = tempfile.mkdtemp(prefix="placar-", dir=AQUI); os.chmod(tmp, 0o755)
    antes = os.stat(candidato)
    try:
        pasta = os.path.join(tmp, "m")
        shutil.copytree(candidato, pasta, symlinks=True, ignore=shutil.ignore_patterns("dados", "__pycache__"))
        if dados and os.path.isdir(dados):
            shutil.copytree(dados, os.path.join(pasta, "dados"))
        sandbox.entregar(pasta)
        os.chown(candidato, 0, 0); os.chmod(candidato, 0o700)
        cod, saida = sandbox.rodar("bash treino.sh", pasta, TEMPO_TREINO)
        if cod != 0:
            return {"erro": f"treino falhou ({cod}): {saida[-1500:]}"}
        tam = sum(os.lstat(os.path.join(a, x)).st_size for a, d, fs in os.walk(pasta) for x in fs
                  if not os.path.relpath(a, pasta).startswith("dados"))
        if tam > LIMITE_BYTES:
            return {"erro": f"modelo com {tam} bytes, acima de 1 GB"}
        res = {"bytes": tam}
        semente = random.SystemRandom().randrange(10**9)
        for nome, guardado, s in (("treino", False, 1), ("guardado", True, semente)):
            qs = gerar(s, guardado) + fatos(guardado)
            cod, saida = sandbox.rodar("python3 responder.py", pasta, 120,
                                       "".join(p + "\n" for _, p, _ in qs))
            linhas = saida.split("\n")
            por, erros = {}, []
            for i, (cat, p, g) in enumerate(qs):
                resp = linhas[i] if i < len(linhas) else ""
                ok = certo(resp, g)
                a, t = por.get(cat, (0, 0)); por[cat] = (a + ok, t + 1)
                if not ok and not guardado and len(erros) < 8: erros.append([p, g, resp[:120]])
            res[nome] = round(100 * sum(a for a, _ in por.values()) / len(qs), 1)
            if not guardado:
                res["por_categoria"] = {k: f"{a}/{t}" for k, (a, t) in por.items()}
                res["erros_exemplo"] = erros
        return res
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        os.chown(candidato, antes.st_uid, antes.st_gid); os.chmod(candidato, antes.st_mode & 0o777)

if __name__ == "__main__":
    print(json.dumps(avaliar(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None), ensure_ascii=False, indent=1))
