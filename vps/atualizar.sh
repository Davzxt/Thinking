#!/bin/sh
# Atualiza uma VPS já instalada: baixa o código novo, ajusta o banco e religa tudo.
#   sh vps/atualizar.sh
# Não apaga nada: o esquema só cria o que falta.
set -eu
cd "$(dirname "$0")/.."
[ -f .env ] || { echo "Esta VPS ainda não foi instalada. Use:  sh vps/instalar.sh https://seu-site.vercel.app"; exit 1; }
echo "== 1/3 código"
git pull --ff-only
set -a; . ./.env; set +a
echo "== 2/3 banco (com cópia de segurança antes)"
SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO=sudo
$SUDO pg_ctlcluster "$(ls /usr/lib/postgresql | sort -V | tail -1)" main start 2>/dev/null || true
sleep 1
mkdir -p data/copias; chmod 700 data/copias
umask 077
pg_dump "$DATABASE_URL" | gzip > "data/copias/antes-$(date +%Y%m%d-%H%M%S).sql.gz"
ls -1t data/copias/*.sql.gz | tail -n +8 | while read -r f; do rm -f "$f"; done
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f web/db/schema.sql 2>/dev/null
echo "== 3/3 ligando"
sh vps/iniciar.sh
echo "Atualizado."
