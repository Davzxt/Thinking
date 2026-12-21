#!/bin/sh
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
exec .venv/bin/python vps/admin.py "$@"
