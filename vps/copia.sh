#!/bin/sh
# Cópia do banco, todo dia. Guarda as 14 mais novas em data/copias.
set -eu
cd "$(dirname "$0")/.."
umask 077
mkdir -p data/copias
pg_dump "$DATABASE_URL" | gzip > data/copias/.nova
mv data/copias/.nova "data/copias/dia-$(date +%Y%m%d-%H%M%S).sql.gz"
ls -1t data/copias/dia-*.sql.gz | tail -n +15 | while read -r f; do rm -f -- "$f"; done
