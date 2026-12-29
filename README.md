# Thinking

Site e app (PWA) onde pessoas criam arquiteturas de IA leves, treinam no próprio PC (1 h por dia) e disputam um placar.

```
web/            site, app PWA e API (Next.js, vai para a Vercel)
core/           rede, treino e prova de treino (Python, usado pelos dois abaixo)
local-trainer/  app que a pessoa roda no PC dela
vps/            instalador, banco e porta de entrada da sua VPS
worker/         o que roda nas suas VPS: confere treinos e gera respostas
scripts/pack.py gera os .zip que o site oferece para baixar
```

As VPS **não treinam para ninguém**. Elas conferem os treinos, calculam a nota e geram as respostas do playground.

## Tudo em uma VPS só (Oracle Cloud)
Site, banco, arquivos, HTTPS e cópia diária do banco na mesma máquina, sem Vercel. Em um Ubuntu, com o seu usuário normal:
```
git clone https://github.com/Davzxt/Thinking.git && cd Thinking && sh vps/oracle.sh
```
Sem domínio, o endereço fica `https://IP-COM-TRACOS.sslip.io`. Com domínio: `sh vps/oracle.sh meusite.com`.
As portas 80 e 443 precisam estar abertas na Security List da Oracle. Para atualizar: `git pull && sh vps/oracle.sh`.

## Publicar com a Vercel

O site roda na Vercel (**Root Directory = `web`**). O banco, os arquivos e o worker rodam na sua VPS.
Não precisa de Neon, R2 nem Resend. O login é com e-mail e senha.

### 1. Instalar a VPS
Entre na VPS pelo `ssh` e cole (se você já é `root`, tire os `sudo`; não rode o `instalar.sh` com `sudo`):
```
sudo apt-get update && sudo apt-get install -y git && git clone https://github.com/Davzxt/Thinking.git && cd Thinking && sh vps/instalar.sh https://SEU-SITE.vercel.app
```
Ele instala o Postgres e o PyTorch, gera os segredos, baixa a Wikipedia em português e liga tudo. Demora alguns minutos.

### 2. Publicar a porta
No seu computador (ou no painel da instabox), com a porta que o instalador mostrar (normalmente 8787):
```
instabox port publish NOME-DA-VPS 8787
```
Deixe a porta **pública**. A proteção é a própria senha do sistema. Copie o endereço `https` que aparecer.

### 3. Ligar o site na VPS
Na VPS, rode `cat vercel.env`. Cole o conteúdo em Vercel › projeto › Settings › Environment Variables, troque o valor de
`GATEWAY_URL` pelo endereço do passo 2 e clique em Redeploy. **Não mande esse texto para ninguém.**

### 4. Virar admin
Crie sua conta no site e, na VPS:
```
sh vps/admin.sh promover SEU_EMAIL
```
Outros comandos: `sh vps/admin.sh senha EMAIL` (senha nova) e `sh vps/iniciar.sh` (religa tudo depois de reiniciar a VPS).

### Segunda VPS (opcional)
Ela só ajuda a conferir e gerar. Na primeira: `sh vps/admin.sh worker vps-2` (mostra o token). Na segunda:
```
git clone https://github.com/Davzxt/Thinking.git && cd Thinking && sh worker/install-vps.sh https://SEU-SITE.vercel.app
```

### Cuidados com a instabox
- No plano grátis a máquina pausa depois de 30 minutos parada e tem tempo máximo ligada. O site pode demorar a acordar ou
  ficar fora do ar por alguns minutos. No plano pago, desligue a pausa.
- Tudo (contas, modelos) fica no disco **dessa VPS**. Faça cópias: `pg_dump "$DATABASE_URL" > copia.sql` e copie a pasta `data/`.

### Outros datasets
Use `worker/prepare_dataset.py ... --out data/storage` na VPS e aprove em `/app/admin`. Só dados com licença de uso comercial.

## Cérebros (`/cerebros`)
Laboratório para quem nunca mexeu com IA: a pessoa monta uma rede de neurônios em grafo, treina no navegador e solta a
criatura em 12 mundos (ou em um mundo que alguém desenhou). Tem desafio diário, galeria, remix, comentários, placar,
mapa mental que vira rede, vida por regras e uma área de dados (pontos, desenhos e texto). Português e inglês.

```
web/public/cerebros/     a página inteira: JavaScript puro, sem etapa de build
  motor.js               fórmulas, rede, mundos, treino, tamanho e desafio do dia (roda no navegador, no worker e no servidor)
  cena.js                cenas 3D (three.js, em lib/, licença MIT): capa, página inicial e mundo do laboratório
  treina.js              treino em segundo plano, um worker por núcleo (até 3)
  dados.js               vizinhos, árvore, floresta e rede com retropropagação
  exporta.js             exporta em Python e em página que roda sozinha
  comunidade.js          conta, galeria, desafio e placar
  ingles.js              tradução
web/lib/cerebros.ts      validação e prova no servidor
web/app/api/cerebros/    rotas
```

- **Nada treina no servidor.** Ele só repete a prova do cérebro enviado, com casos secretos e limite de peças e de tempo.
- **Fórmulas e blocos são dados, não código.** São lidos por um analisador próprio, nunca por `eval`.
- **O placar é pelo tamanho:** ligações + 3 por neurônio + 3 por bloco + operações a mais nas fórmulas. No empate, vence quem chegou antes.
- **O desafio vira à meia-noite UTC.** As soluções abrem quando o dia termina.
- A página funciona mesmo com a VPS fora do ar. Só contas, galeria e placar dependem dela.

### Atualizar uma VPS já instalada
As tabelas novas precisam ser criadas uma vez. Na VPS, dentro da pasta `Thinking`:
```
git pull && sh vps/atualizar.sh
```
O script faz uma cópia do banco em `data/copias` antes de mexer.

## Idiomas
O site abre em inglês; o botão "PT-BR" troca para português e fica guardado no cookie `lingua`. O código é escrito em
português e traduzido ao montar a tela (`web/lib/jsx`). Para uma frase nova, acrescente `português|inglês` em
`web/lib/ingles.ts` (site) ou em `web/public/cerebros/ingles.js` (Cérebros). Texto escrito por pessoas leva `translate="no"`.

## Limite de 1 hora por dia
- O servidor conta o tempo com o relógio dele. Mudar a hora do PC não dá tempo extra.
- O app recebe um ticket assinado a cada 5 minutos.
- O modelo só entra no placar depois que uma VPS confere o treino e calcula a nota num teste que ninguém baixa.

**O que isso não garante:** nada que roda no PC de outra pessoa é à prova de hacker. Alguém pode copiar os pesos e continuar
treinando por fora, sem colocar no placar. Treinos grandes são conferidos **em parte** nas VPS de CPU (`verify_steps` em
`worker/worker.config.json`), então um hacker experiente poderia enganar essa conferência. Aumente `verify_steps` para
conferir mais (fica mais lento).

Para recusar versões modificadas do app (barreira fraca, mas útil), rode `python scripts/pack.py` e coloque o hash em
`ALLOWED_TRAINER_HASHES`.

## Contas
O e-mail não é confirmado (não há serviço de e-mail). Há um limite de 3 contas novas por IP por dia, mas uma pessoa
com vários IPs consegue criar várias contas e somar horas de treino.

## Desenvolver
Precisa de um Postgres local (`thinking:thinking@127.0.0.1:5432/thinking`) e da porta de entrada rodando.
```
python vps/gateway.py                      # arquivos em data/storage
cd web && npm install && npm run db:migrate && npm run db:seed && npm run dev
python worker/prepare_dataset.py ... --out data/storage
```
