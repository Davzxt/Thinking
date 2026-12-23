"""Placar da rodada 2: perguntas reais (MKQA) que o agente não vê, mais as de raciocínio.
Usa a cópia original dos dados (IA_DADOS), não a que o agente pode alterar."""
import json, os, random, shutil, sys, tempfile
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI)); sys.path.insert(0, AQUI)
import placar, sandbox, conhecimento

DADOS = os.environ["IA_DADOS"]      # pasta com wiki.jsonl.gz e perguntas_treino.jsonl
AJUSTE = os.environ["IA_AJUSTE"]    # perguntas com resposta, fora da sandbox
FORA = shutil.ignore_patterns("dados", "modelo.db", "pesos.json", "__pycache__", "NOTAS.md", ".cache", "amostra*")

def avaliar(candidato, _dados=None):
    for n in ("treino.sh", "responder.py"):
        if not os.path.isfile(os.path.join(candidato, n)): return {"erro": f"falta o arquivo {n}"}
    tmp = tempfile.mkdtemp(prefix="placar-", dir=AQUI)
    antes = os.stat(candidato)
    try:
        pasta = os.path.join(tmp, "m")
        shutil.copytree(candidato, pasta, symlinks=True, ignore=FORA)
        shutil.copytree(DADOS, os.path.join(pasta, "dados"))
        sandbox.entregar(pasta)
        os.chown(candidato, 0, 0); os.chmod(candidato, 0o700)
        cod, saida = sandbox.rodar("bash treino.sh", pasta, 300)
        if cod != 0: return {"erro": f"treino falhou ({cod}): {saida[-1200:]}"}
        tam = sum(os.lstat(os.path.join(a, x)).st_size for a, _, fs in os.walk(pasta) for x in fs
                  if not os.path.relpath(a, pasta).startswith("dados"))
        if tam > placar.LIMITE_BYTES: return {"erro": f"modelo com {tam} bytes, acima de 1 GB"}
        reais = [json.loads(l) for l in open(AJUSTE, encoding="utf-8")]
        regras = placar.gerar(random.SystemRandom().randrange(10**9), True) + placar.fatos(True)
        qs = [x["p"].replace("\n", " ") for x in reais] + [p for _, p, _ in regras]
        cod, saida = sandbox.rodar("python3 responder.py", pasta, 300, "".join(q + "\n" for q in qs))
        linhas = saida.split("\n") + [""] * len(qs)
        ok = [conhecimento.certo(linhas[i], x["g"]) for i, x in enumerate(reais)]
        r = sum(placar.certo(linhas[len(reais) + i], g) for i, (_, _, g) in enumerate(regras))
        erros = [[x["p"], x["g"][:2], linhas[i][:60]] for i, x in enumerate(reais[:60]) if not ok[i]][:5]
        return {"guardado": round(100 * sum(ok) / len(reais), 1), "raciocinio": round(100 * r / len(regras), 1),
                "MB": round(tam / 1e6), "erros_exemplo": erros}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        os.chown(candidato, antes.st_uid, antes.st_gid); os.chmod(candidato, antes.st_mode & 0o777)

if __name__ == "__main__":
    print(json.dumps(avaliar(sys.argv[1]), ensure_ascii=False, indent=1))
