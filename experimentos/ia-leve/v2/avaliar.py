"""Compara modelos nas mesmas perguntas, dentro da sandbox. Precisa de Linux e root.
Uso: sudo python3 avaliar.py pasta_dados prova_mkqa.jsonl"""
import json, os, shutil, sys, tempfile, time
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI))
import placar, sandbox, conhecimento

def medir(candidato, dados, prova):
    tmp = tempfile.mkdtemp(prefix="placar-", dir=AQUI)
    try:
        shutil.copytree(candidato, tmp, dirs_exist_ok=True, ignore=shutil.ignore_patterns("__pycache__", "dados", "modelo.db", "pesos.json", "placar-*"))
        if os.path.exists(os.path.join(tmp, "treino.sh")) and dados:
            shutil.copytree(dados, os.path.join(tmp, "dados"))
        sandbox.entregar(tmp)
        t = time.time(); cod, saida = sandbox.rodar("bash treino.sh", tmp, 300); treino = time.time() - t
        print(saida.strip()[-900:])
        if cod != 0: return {"erro": f"treino falhou ({cod})"}
        tam = sum(os.path.getsize(os.path.join(a, x)) for a, _, fs in os.walk(tmp) for x in fs
                  if not os.path.relpath(a, tmp).startswith("dados"))
        res = {"treino_s": round(treino), "MB": round(tam / 1e6, 1)}
        qs = [json.loads(l) for l in open(prova, encoding="utf-8")]
        t = time.time()
        cod, saida = sandbox.rodar("python3 responder.py", tmp, 900, "".join(x["p"].replace("\n", " ") + "\n" for x in qs))
        linhas = saida.split("\n")
        res["ms_por_pergunta"] = round(1000 * (time.time() - t) / len(qs), 1)
        res["mkqa_acertos"] = sum(i < len(linhas) and conhecimento.certo(linhas[i], x["g"]) for i, x in enumerate(qs))
        res["mkqa_total"] = len(qs)
        res["mkqa_%"] = round(100 * res["mkqa_acertos"] / len(qs), 1)
        # placar antigo: média de 10 sorteios, com o mesmo modelo já treinado
        conjuntos = [placar.gerar(1, False) + placar.fatos(False)] + [placar.gerar(s, True) + placar.fatos(True) for s in range(100, 110)]
        cod, saida = sandbox.rodar("python3 responder.py", tmp, 600, "".join(p + "\n" for c in conjuntos for _, p, _ in c))
        linhas, notas, i = saida.split("\n"), [], 0
        for c in conjuntos:
            notas.append(100 * sum(placar.certo(linhas[i + j] if i + j < len(linhas) else "", g) for j, (_, _, g) in enumerate(c)) / len(c))
            i += len(c)
        res["placar_visivel_%"] = round(notas[0], 1)
        res["placar_guardado_media_%"] = round(sum(notas[1:]) / 10, 1)
        res["placar_guardado_de_a"] = [round(min(notas[1:]), 1), round(max(notas[1:]), 1)]
        return res
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

if __name__ == "__main__":
    dados, prova = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
    for nome, pasta in (("DeepSeek (antes)", os.path.join(os.path.dirname(AQUI), "resultado")), ("versão 2", AQUI)):
        print("==", nome)
        print(json.dumps(medir(pasta, dados, prova), ensure_ascii=False))
