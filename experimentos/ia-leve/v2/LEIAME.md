# Versão 2: aprende com dados, sem rede neural

Partiu do código do DeepSeek. O índice vem da Wikipédia em português (299 mil artigos, CC BY-SA 4.0) e os pesos são
aprendidos com perguntas respondidas do MKQA (Apple, CC BY-SA 3.0). Contas e leitura continuam sendo regras escritas à mão.

```bash
python3 baixar_dados.py dados
```
```bash
bash treino.sh
```

| Medida | Antes | Versão 2 |
|---|---|---|
| 1.976 perguntas reais de prova | 0,8% | 11,0% |
| Placar antigo, média de 10 sorteios | 64,3% | 90,3% |

Treino: 171 s em 4 núcleos. Tamanho: 595 MB. Resposta: 27 ms.
O placar antigo não é imparcial: quem melhorou o código é quem escreveu as frases escondidas.
