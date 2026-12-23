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
| 1.976 perguntas reais de prova | 0,8% | 11,6% |
| Placar antigo, média de 10 sorteios | 64,3% | 87,5% |

Treino: 113 s em 4 núcleos. Tamanho: 596 MB. Resposta: 51 ms.
O placar antigo não é imparcial: quem melhorou o código é quem escreveu as frases escondidas.

A rodada 2 do DeepSeek (277 mil tokens) fez só diagnóstico: não mudou o código.
A comparação com um modelo GPT (`chatgpt.py`) ainda não foi feita: a API respondeu 503.
