"""Mede um modelo GPT (pela PawsAPI) nas primeiras 200 perguntas de prova, com a mesma correção.
Uso: python3 chatgpt.py prova_mkqa.jsonl"""
import json, os, re, sys, time, urllib.request, urllib.error
import conhecimento

MODELO = "gpt-6.3-astra"

def chamar(texto):
    corpo = json.dumps({"model": MODELO, "max_tokens": 4000, "messages": [{"role": "user", "content": texto}]}).encode()
    for i in range(5):
        req = urllib.request.Request("https://api.paws.best/v1/chat/completions", corpo, {"content-type": "application/json",
              "user-agent": "ia-leve", "authorization": "Bearer " + os.environ.get("PAWSAPI_KEY", "proxy-injected")})
        try:
            with urllib.request.urlopen(req, timeout=300) as r: d = json.load(r)
            return d["choices"][0]["message"]["content"] or "", (d.get("usage") or {}).get("total_tokens", 0)
        except (urllib.error.URLError, TimeoutError) as e:
            print("erro", e, flush=True); time.sleep(20 * 2 ** i)
    sys.exit("API indisponível")

qs = [json.loads(l) for l in open(sys.argv[1], encoding="utf-8")][:200]
respostas, gasto = [], 0
for i in range(0, len(qs), 20):
    lote = qs[i:i + 20]
    pedido = ("Responda cada pergunta com a resposta mais curta possível (só o nome, número, ano ou data; datas como "
              "'12 de março de 2001'). Uma linha por pergunta, no formato 'número) resposta'. Sem explicações.\n\n"
              + "\n".join(f"{j + 1}) {x['p']}" for j, x in enumerate(lote)))
    texto, g = chamar(pedido); gasto += g
    achadas = {int(m.group(1)): m.group(2).strip(" .*") for m in re.finditer(r"^\s*(\d+)\s*[).:]\s*(.+)$", texto, re.M)}
    respostas += [achadas.get(j + 1, "") for j in range(len(lote))]
    print(f"{len(respostas)}/200, {gasto} tokens", flush=True)
ok = sum(conhecimento.certo(r, x["g"]) for r, x in zip(respostas, qs))
json.dump(respostas, open("respostas_chatgpt.json", "w"), ensure_ascii=False)
print(json.dumps({"modelo": MODELO, "acertos": ok, "total": len(qs), "%": round(100 * ok / len(qs), 1),
                  "sem_resposta": respostas.count(""), "tokens": gasto}, ensure_ascii=False))
