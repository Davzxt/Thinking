#!/bin/sh
# Liga (ou religa) o banco, a porta de entrada e o worker. Rode depois de reiniciar a VPS.
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO=sudo
PGV=$(ls /usr/lib/postgresql | sort -V | tail -1)
$SUDO pg_ctlcluster "$PGV" main start 2>/dev/null || true
mkdir -p logs
for s in gateway:vps/gateway.py worker:worker/worker.py; do
  name=${s%%:*}; script=${s#*:}
  if [ -f "logs/$name.pid" ] && kill -0 "$(cat "logs/$name.pid")" 2>/dev/null; then kill "$(cat "logs/$name.pid")"; sleep 1; fi
  # Se o programa cair, sobe de novo sozinho.
  nohup sh -c "trap 'kill \$p 2>/dev/null; exit' TERM; while true; do .venv/bin/python -u $script & p=\$!; wait \$p; sleep 10; done" >> "logs/$name.log" 2>&1 &
  echo $! > "logs/$name.pid"
done
sleep 3
if curl -fsS "http://127.0.0.1:${PORT:-8787}/healthz"; then
  echo " <- porta de entrada no ar (porta ${PORT:-8787})"
else
  echo "A porta de entrada não subiu. Últimas linhas de logs/gateway.log:"; tail -15 logs/gateway.log; exit 1
fi
