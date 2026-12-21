#!/bin/sh
# Instala a Thinking numa VPS Debian/Ubuntu: banco, arquivos, dataset e worker.
#   sh vps/instalar.sh https://seu-site.vercel.app
# Pode rodar de novo: os segredos e o banco já criados são mantidos.
set -eu
SITE="${1:?Uso: sh vps/instalar.sh https://seu-site.vercel.app}"
SITE="${SITE%/}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$DIR"
SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO=sudo

# Rodar o instalador inteiro com sudo deixaria os arquivos presos no root.
if [ "$(id -u)" -eq 0 ] && [ -n "${SUDO_USER:-}" ] && [ "$(stat -c %U .)" != "root" ]; then
  echo "Rode sem sudo:  sh vps/instalar.sh $SITE"; exit 1
fi
# Se isso já aconteceu: para os programas que ficaram como root e devolve os arquivos ao seu usuário.
if [ -n "$SUDO" ] && [ -n "$(find . ! -user "$(id -un)" -print 2>/dev/null | head -1)" ]; then
  echo "== consertando uma execução anterior com sudo"
  for f in logs/*.pid; do
    if [ -f "$f" ]; then $SUDO kill "$($SUDO cat "$f")" 2>/dev/null || true; fi
  done
  $SUDO chown -R "$(id -u):$(id -g)" .
  rm -f logs/*.pid
fi

echo "== 1/6 pacotes"
$SUDO apt-get update -q
$SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -q postgresql python3-venv openssl curl

echo "== 2/6 Python e PyTorch (CPU)"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q torch --index-url https://download.pytorch.org/whl/cpu
.venv/bin/pip install -q -r worker/requirements.txt aiohttp pyarrow

echo "== 3/6 segredos"
rand() { openssl rand -hex 32; }
if [ ! -f .env ]; then
  umask 077
  PGPASS=$(rand)
  openssl genpkey -algorithm ed25519 -out ticket.pem
  {
    echo "THINKING_URL=$SITE"
    echo "GATEWAY_SECRET=$(rand)"
    echo "STORAGE_SIGNING_SECRET=$(rand)"
    echo "DATASET_KEY_SECRET=$(rand)"
    echo "DATABASE_URL=postgres://thinking:$PGPASS@127.0.0.1:5432/thinking"
    echo "THINKING_WORKER_TOKEN=thw_$(rand)"
  } > .env
  chmod 600 .env ticket.pem
fi
sed -i "s#^THINKING_URL=.*#THINKING_URL=$SITE#" .env
# Porta de entrada: a 8787, ou a próxima livre se outro programa já estiver nela.
if ! grep -q '^PORT=' .env; then
  if [ -f logs/gateway.pid ]; then kill "$(cat logs/gateway.pid)" 2>/dev/null || true; sleep 2; fi
  PORT=$(.venv/bin/python - <<'PY'
import socket
for port in range(8787, 8900):
    with socket.socket() as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            s.bind(("0.0.0.0", port))
        except OSError:
            continue
    print(port)
    break
PY
)
  echo "PORT=${PORT:?nenhuma porta livre entre 8787 e 8899}" >> .env
  [ "$PORT" = "8787" ] || echo "A porta 8787 já está em uso por outro programa. Vou usar a $PORT."
fi
set -a; . ./.env; set +a

echo "== 4/6 banco"
PGV=$(ls /usr/lib/postgresql | sort -V | tail -1)
$SUDO pg_ctlcluster "$PGV" main start 2>/dev/null || true
sleep 2
PGPASS=${DATABASE_URL#postgres://thinking:}; PGPASS=${PGPASS%@*}
pg() { $SUDO su postgres -c "psql -v ON_ERROR_STOP=1 -qAt $1"; }
echo "do \$\$ begin if not exists (select 1 from pg_roles where rolname='thinking') then create role thinking login; end if; end \$\$; alter role thinking password '$PGPASS';" | pg ""
[ "$(echo "select 1 from pg_database where datname='thinking'" | pg "")" = "1" ] || echo "create database thinking owner thinking;" | pg ""
echo "create extension if not exists pgcrypto;" | pg "-d thinking"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f web/db/schema.sql 2>/dev/null
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f vps/seed.sql >/dev/null
WORKER_HASH=$(printf %s "$THINKING_WORKER_TOKEN" | sha256sum | cut -d' ' -f1)
echo "insert into workers (name, token_hash) values ('vps-1', '$WORKER_HASH') on conflict (name) do update set token_hash = excluded.token_hash, enabled = true;" | psql "$DATABASE_URL" -q

echo "== 5/6 dataset (Wikipedia em português)"
if [ ! -f data/storage/datasets/wikipedia-pt/bytes/manifest.json ]; then
  mkdir -p data
  .venv/bin/python worker/baixar_wikipedia.py --lang pt --mb "${WIKI_MB:-100}" --saida data/wiki-pt.txt
  for t in bpe4096 bytes; do
    DATASET_KEY_SECRET="$DATASET_KEY_SECRET" .venv/bin/python worker/prepare_dataset.py --slug wikipedia-pt --tokenizer $t --modality text --input data/wiki-pt.txt --out data/storage
  done
  rm data/wiki-pt.txt
fi

echo "== 6/6 ligando"
sh vps/iniciar.sh

{
  echo "NEXT_PUBLIC_SITE_URL=$SITE"
  echo "GATEWAY_URL=COLE_AQUI_O_ENDERECO_DA_PORTA_$PORT"
  grep -E '^(GATEWAY_SECRET|STORAGE_SIGNING_SECRET|DATASET_KEY_SECRET|DATABASE_URL)=' .env
  printf 'TICKET_PRIVATE_KEY_PEM="%s"\n' "$(awk '{printf "%s\\n", $0}' ticket.pem)"
} > vercel.env
chmod 600 vercel.env

cat <<FIM

PRONTO. Faltam 3 passos:
 1) No SEU computador (ou no painel da instabox), publique a porta $PORT:
      instabox port publish NOME-DA-VPS $PORT
    Copie o endereço https que aparecer.
 2) Mostre as variáveis:   cat $DIR/vercel.env
    Cole tudo em Vercel > projeto > Settings > Environment Variables,
    trocando o valor de GATEWAY_URL pelo endereço do passo 1. NÃO mande esse texto para ninguém.
 3) Na Vercel, clique em Redeploy.
Depois crie sua conta no site e rode:  sh $DIR/vps/admin.sh promover SEU_EMAIL
FIM
