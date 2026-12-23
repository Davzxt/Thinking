"""Laço: o DeepSeek trabalha na sandbox até bater a meta ou acabarem os créditos.
Uso: sudo python3 laco.py --meta 80 --orcamento 300000"""
import argparse, importlib.util, json, os, re, shutil, sys, time, urllib.request, urllib.error
import sandbox, placar

AQUI = os.path.dirname(os.path.abspath(__file__))
URL = "https://api.paws.best/v1/chat/completions"
MODELO = "deepseek-v4-1-flash-1214"

def chamar(msgs, max_tokens):
    corpo = json.dumps({"model": MODELO, "messages": msgs, "max_tokens": max_tokens}).encode()
    for i in range(6):
        req = urllib.request.Request(URL, corpo, {"content-type": "application/json", "user-agent": "ia-leve",
              "authorization": "Bearer " + os.environ.get("PAWSAPI_KEY", "proxy-injected")})
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                d = json.load(r)
            texto = d["choices"][0]["message"].get("content") or ""
            u = d.get("usage") or {}
            gasto = u.get("total_tokens") or (len(corpo) + len(texto)) // 3
            return texto, gasto
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504): raise
            erro = f"HTTP {e.code}"
        except (urllib.error.URLError, TimeoutError) as e:
            erro = str(e)
        espera = 30 * 2 ** i
        print(f"API: {erro}; tento de novo em {espera}s", flush=True)
        time.sleep(espera)
    sys.exit("API indisponível. Nada foi perdido: rode de novo depois, a pasta de trabalho continua.")

def apagar(caminho):
    """Apaga sem seguir atalhos criados pelo agente."""
    if os.path.islink(caminho) or os.path.isfile(caminho): os.unlink(caminho)
    elif os.path.isdir(caminho): shutil.rmtree(caminho)

def comando(texto):
    """Acha o comando. O DeepSeek às vezes fecha o bloco com marcas de chamada de ferramenta."""
    for padrao in (r"```(?:bash|sh)\n(.*?)(?:```|</｜｜DSML｜｜)",
                   r'DSML｜｜ parameter name="[^"]*"[^>]*>(.*?)</｜｜DSML｜｜'):
        m = re.search(padrao, texto, re.S)
        if m and m.group(1).strip(): return m.group(1)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--meta", type=float, default=80)
    ap.add_argument("--orcamento", type=int, default=300000, help="tokens no total")
    ap.add_argument("--passos", type=int, default=200)
    ap.add_argument("--dados")
    ap.add_argument("--saida", default=AQUI, help="pasta com trabalho/, melhor/ e diario.jsonl")
    ap.add_argument("--prompt", default=os.path.join(AQUI, "prompt.txt"))
    ap.add_argument("--placar", help="arquivo .py com avaliar(candidato, dados)")
    ap.add_argument("--simulado", help="JSON com respostas prontas, para testar sem API")
    a = ap.parse_args()
    if os.geteuid() != 0: sys.exit("Precisa de root (sudo) para isolar a sandbox.")
    saida_dir = os.path.abspath(a.saida)
    trab = os.path.join(saida_dir, "trabalho"); os.makedirs(trab, exist_ok=True)
    juiz = placar
    if a.placar:
        spec = importlib.util.spec_from_file_location("juiz", a.placar)
        juiz = importlib.util.module_from_spec(spec); spec.loader.exec_module(juiz)
    if a.dados:
        destino = os.path.join(trab, "dados")
        apagar(destino)
        shutil.copytree(a.dados, destino)
    sandbox.entregar(trab)
    # o agente não pode ler o gabarito nem o placar
    for n in ("fatos.tsv", "placar.py"): os.chmod(os.path.join(AQUI, n), 0o600)
    cod, _ = sandbox.rodar(f"cat '{AQUI}/fatos.tsv'", trab, 15)
    if cod == 0: sys.exit("A sandbox consegue ler o gabarito; não vou rodar.")

    falsas = json.load(open(a.simulado)) if a.simulado else None
    sistema = open(a.prompt, encoding="utf-8").read().replace("{meta}", str(a.meta))
    hist, gasto, melhor, obs = [], 0, -1.0, "Comece."
    # ao reiniciar, o teto de tokens e o melhor placar continuam de onde pararam
    registro = os.path.join(saida_dir, "diario.jsonl")
    if os.path.isfile(registro):
        with open(registro, encoding="utf-8") as f:
            for linha in f:
                d = json.loads(linha)
                gasto, melhor = d["gasto"], d.get("melhor", melhor)
        obs = "Você foi reiniciado. Leia NOTAS.md e continue."
    with open(registro, "a", encoding="utf-8") as diario:
        for passo in range(1, a.passos + 1):
            notas = ""
            cam = os.path.join(trab, "NOTAS.md")
            if os.path.isfile(cam) and not os.path.islink(cam):
                notas = open(cam, encoding="utf-8", errors="replace").read()[-3000:]
            hist.append({"role": "user", "content": obs})
            estado = f"\n\nCréditos restantes: {a.orcamento - gasto} tokens. Melhor placar: {melhor}.\nNOTAS.md:\n{notas}"
            msgs = [{"role": "system", "content": sistema + estado}] + hist[-9:]
            # reserva o pior caso antes de chamar, para nunca estourar o orçamento
            entrada = sum(len(m["content"]) for m in msgs) // 3
            folga = a.orcamento - gasto - entrada
            if folga < 500: print("Créditos acabaram."); break
            if falsas is not None:
                if not falsas: break
                texto, g = falsas.pop(0), 100
            else:
                texto, g = chamar(msgs, min(8000, folga))
            gasto += g
            hist.append({"role": "assistant", "content": texto or "(vazio)"})
            bloco = comando(texto)
            if bloco:
                cod, saida = sandbox.rodar(bloco, trab, 330)
                obs = f"[saída, código {cod}]\n{saida[-3000:]}"
            elif re.search(r"^\s*AVALIAR\b", texto, re.M):
                try:
                    res = juiz.avaliar(trab, os.path.join(trab, "dados"))
                except (OSError, shutil.Error) as e:
                    res = {"erro": str(e)[:500]}
                obs = "[placar]\n" + json.dumps(res, ensure_ascii=False)
                nota = res.get("guardado", -1)
                if nota > melhor:
                    melhor = nota
                    guarda = os.path.join(saida_dir, "melhor")
                    apagar(guarda)
                    shutil.copytree(trab, guarda, symlinks=True,
                                    ignore=shutil.ignore_patterns("dados", "modelo.db", "pesos.json", "__pycache__"))
                    os.chmod(guarda, 0o700)
            else:
                obs = "Responda com um bloco ```bash ou com AVALIAR."
                if not texto.strip():
                    obs = "Você pensou demais e não entregou nada: créditos perdidos. Aja já, com um bloco ```bash curto."
            diario.write(json.dumps({"passo": passo, "gasto": gasto, "melhor": melhor, "resposta": texto, "resultado": obs}, ensure_ascii=False) + "\n")
            diario.flush()
            print(f"passo {passo} · tokens {gasto}/{a.orcamento} · melhor {melhor}", flush=True)
            if melhor >= a.meta: print("Meta batida. O modelo está em ./melhor (o agente continua preso)."); break

if __name__ == "__main__":
    main()
