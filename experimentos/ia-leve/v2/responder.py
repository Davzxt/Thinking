"""Uma pergunta por linha entra, uma resposta por linha sai."""
import json, os, sys
import conhecimento, raciocinio

def main():
    base = pesos = None
    if os.path.exists("modelo.db") and os.path.exists("pesos.json"):
        base, pesos = conhecimento.Base("modelo.db"), json.load(open("pesos.json", encoding="utf-8"))
    for linha in sys.stdin:
        q = linha.strip()
        r = raciocinio.raciocinar(q) if q else ""
        if r is None and base: r = conhecimento.responder_fato(base, pesos, q)
        print(r if r is not None else "não sei", flush=True)

if __name__ == "__main__":
    main()
