"""Monta o índice com a Wikipédia e aprende os pesos com perguntas respondidas. Meta: menos de 5 minutos."""
import gzip, json, math, os, random, re, sqlite3, sys, time
import conhecimento as C

INICIO = time.time()
PRAZO = 285

def indexar(arq, destino):
    if os.path.exists(destino): os.remove(destino)
    db = sqlite3.connect(destino)
    db.executescript("""pragma journal_mode=off; pragma synchronous=off;
      create table doc(id integer primary key, titulo, tipo, campos, resumo, pop, pessoa, lugar);
      create table nome(n text, id integer);
      create virtual table busca using fts5(titulo, resumo, content='', tokenize='unicode61 remove_diacritics 2');
      create virtual table termos using fts5vocab(busca, 'row');""")
    n = 0
    with gzip.open(arq, "rt", encoding="utf-8") as f:
        for linha in f:
            titulo, tipo, campos, resumo, pop, apelidos = json.loads(linha)
            n += 1
            tn = C.norm(tipo)
            pessoa = int(bool(re.search(r"biografia|musico|futebol|ator|politico|cientista|escritor|atleta|artista|militar|nobre|santo|pessoa", tn))
                         or any(k in campos for k in ("nascimento_data", "data_nascimento", "nascimento", "data_de_nascimento")))
            lugar = int(bool(re.search(r"pais|municipio|cidade|localidade|estado|geografia|rio|ilha|divisao|bairro|regiao", tn)))
            campos = dict(list(campos.items())[:30])
            resumo = resumo[:2000]
            db.execute("insert into doc values(?,?,?,?,?,?,?,?)",
                       (n, titulo, tipo, json.dumps(campos, ensure_ascii=False), resumo, pop, pessoa, lugar))
            db.execute("insert into busca(rowid,titulo,resumo) values(?,?,?)", (n, titulo, resumo))
            nomes = {C.norm(x) for x in [titulo, re.sub(r"\s*\(.*?\)", "", titulo), *apelidos]}
            db.executemany("insert into nome values(?,?)", [(x, n) for x in nomes if len(x) > 1 and x not in C.STOP])
    db.execute("create index nome_n on nome(n)")
    db.commit(); db.close()
    return n

def aprender(base, perguntas):
    exemplos = []
    for p in perguntas:
        if time.time() - INICIO > PRAZO * 0.75: break
        cands = base.candidatos(p["p"])
        certos = [i for i, (c, (t, s)) in enumerate(cands.items()) if C.certo(t, p["g"])]
        if certos:
            exemplos.append(([s for _, s in cands.values()], certos))
        aprender.vistas += 1
    print(f"candidatos prontos: {aprender.vistas} perguntas, {len(exemplos)} com a resposta entre os candidatos "
          f"({time.time()-INICIO:.0f}s)", flush=True)
    pesos, soma = {}, {}
    ordem, epocas, acertos = random.Random(0), 0, 0
    while epocas < 8 and time.time() - INICIO < PRAZO - 30:
        ordem.shuffle(exemplos)
        passo, acertos = 0.25 / (1 + 0.4 * epocas), 0
        for sinais, certos in exemplos:
            if time.time() - INICIO > PRAZO - 15: break
            notas = [C.nota(pesos, s) for s in sinais]
            topo = max(notas)
            acertos += notas.index(topo) in certos
            e = [math.exp(x - topo) for x in notas]
            z = sum(e); zc = sum(e[i] for i in certos)
            certos_s = set(certos)
            for i, s in enumerate(sinais):
                g = (e[i] / zc if i in certos_s else 0) - e[i] / z
                if abs(g) < 1e-4: continue
                for k, v in s.items():
                    pesos[k] = pesos.get(k, 0) + passo * g * v
        epocas += 1
        for k, v in pesos.items(): soma[k] = soma.get(k, 0) + v
        print(f"volta {epocas}: acerto durante o treino {100*acertos/max(1,aprender.vistas):.1f}% ({time.time()-INICIO:.0f}s)", flush=True)
    media = {k: v / max(1, epocas) for k, v in soma.items()}
    return {k: round(v, 3) for k, v in media.items() if abs(v) > 0.02}

if __name__ == "__main__":
    wiki, perguntas = "dados/wiki.jsonl.gz", "dados/perguntas_treino.jsonl"
    if not os.path.exists(wiki):
        print("sem dados: fica só o raciocínio"); sys.exit(0)
    print(indexar(wiki, "modelo.db"), f"artigos indexados ({time.time()-INICIO:.0f}s)", flush=True)
    aprender.vistas = 0
    lista = [json.loads(l) for l in open(perguntas, encoding="utf-8")]
    base = C.Base("modelo.db")
    ajuste = []
    if os.environ.get("AJUSTE"):
        ajuste, lista = lista[::10], [p for i, p in enumerate(lista) if i % 10]
    pesos = aprender(base, lista)
    if ajuste:
        ok = tem = 0
        for p in ajuste:
            cands = base.candidatos(p["p"])
            tem += any(C.certo(t, p["g"]) for t, _ in cands.values())
            r = C.responder_fato(base, pesos, p["p"])
            ok += bool(r) and C.certo(r, p["g"])
        print(f"AJUSTE: acerto {100*ok/len(ajuste):.1f}% · resposta entre candidatos {100*tem/len(ajuste):.1f}% de {len(ajuste)}")
    json.dump(pesos, open("pesos.json", "w"), ensure_ascii=False)
