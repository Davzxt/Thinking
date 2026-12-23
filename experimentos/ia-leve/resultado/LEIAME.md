# Resultado da primeira rodada

Escrito pelo DeepSeek V4.1 Flash (12/14) na sandbox. São regras em Python, sem rede neural e sem treino.

- Placar: 91,7% nas frases que ele podia ver, **55,6% no conjunto guardado** (meta: 80%, não atingida).
- Parou porque os créditos acabaram (cerca de 298 mil tokens).
- Boa parte dos tokens se perdeu por falhas do laço, já consertadas. O número não mede do que o DeepSeek é capaz.

```bash
printf 'Quanto é 2 + 3?\n' | python3 responder.py
```
