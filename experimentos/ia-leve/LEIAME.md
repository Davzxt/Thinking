# IA leve com o DeepSeek preso na sandbox

O DeepSeek V4.1 Flash (12/14), pela PawsAPI, trabalha num terminal isolado até criar um modelo que bata a meta ou até os créditos acabarem.

Precisa de Linux e root (não roda no macOS).

```bash
sudo PAWSAPI_KEY=sua_chave python3 laco.py --meta 80 --orcamento 300000
```

- `prompt.txt`: o que o agente lê. Pode editar.
- `--dados pasta`: textos para o treino (use só licença que permita uso comercial).
- `melhor/`: o modelo com a melhor nota no conjunto guardado. É ele que sai; o agente não.
- `diario.jsonl`: cada comando e resultado, para você conferir.
- Créditos: o laço para antes de passar de `--orcamento` tokens (estimativa na entrada, contagem da API depois).

## O que o modelo precisa entregar
`treino.sh` (até 5 min) e `responder.py` (uma pergunta por linha entra, uma resposta por linha sai), menos de 1 GB.

## Placar
Soma, lógica, problema, leitura e 12 fatos. O conjunto guardado é sorteado a cada avaliação e tem frases que o agente não vê.
É um placar pequeno e simples: nota alta nele não quer dizer "perto do ChatGPT", e dá para escrever regras sob medida para esses formatos.
Para comparar com um modelo de referência, embrulhe-o em `treino.sh` + `responder.py` e rode:

```bash
sudo python3 placar.py pasta-da-referencia
```

## Limites da sandbox
Sem rede, usuário sem privilégio, `/tmp` próprio; o agente só vê a própria pasta (o projeto, `/home` e `/root` ficam escondidos). É isolamento de processo, não uma máquina virtual: rode numa máquina sem coisas importantes.
