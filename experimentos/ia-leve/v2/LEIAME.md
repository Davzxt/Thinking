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

## Comparação com um modelo GPT (2026-12-23)
As mesmas 200 primeiras perguntas de prova, com a mesma correção (resposta exata):

| Modelo | Acertos |
|---|---|
| gpt-6.3-astra (pela API de um revendedor, não o app ChatGPT) | 93/200 (46,5%) |
| Versão 2 | 38/200 (19,0%) |

A correção exata conta como erro respostas certas escritas de outro jeito, nos dois casos.
A versão 2 vai melhor nessas 200 (19%) que no conjunto todo (11,6%): compare só dentro da mesma tabela.
