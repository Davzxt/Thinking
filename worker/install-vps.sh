#!/bin/sh
# Instala o worker da Thinking numa VPS Linux (Debian/Ubuntu).
# Uso, dentro da pasta descompactada:  sh worker/install-vps.sh https://seu-site
# O token é pedido na hora e fica só no arquivo .env da VPS (permissão 600).
set -eu
SITE="${1:?Uso: sh worker/install-vps.sh https://seu-site}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$DIR"

command -v python3 >/dev/null || { echo "Instale o Python 3.10 ou mais novo"; exit 1; }
if ! python3 -m venv .venv 2>/dev/null; then
  SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO=sudo
  $SUDO apt-get update && $SUDO apt-get install -y python3-venv
  python3 -m venv .venv
fi
.venv/bin/pip install --upgrade pip
.venv/bin/pip install torch --index-url https://download.pytorch.org/whl/cpu
.venv/bin/pip install -r worker/requirements.txt

printf 'Cole o token do worker (não aparece na tela): '
stty -echo; read -r TOKEN; stty echo; echo
umask 077
printf 'THINKING_WORKER_TOKEN=%s\nTHINKING_URL=%s\n' "$TOKEN" "$SITE" > .env

cat > iniciar.sh <<'RUN'
#!/bin/sh
cd "$(dirname "$0")"
set -a; . ./.env; set +a
exec .venv/bin/python -u worker/worker.py
RUN
chmod 700 iniciar.sh

if command -v systemctl >/dev/null && [ -d /run/systemd/system ] && [ "$(id -u)" -eq 0 ]; then
  cat > /etc/systemd/system/thinking-worker.service <<UNIT
[Unit]
Description=Thinking worker
After=network-online.target
[Service]
ExecStart=$DIR/iniciar.sh
Restart=always
RestartSec=30
Nice=10
[Install]
WantedBy=multi-user.target
UNIT
  systemctl daemon-reload
  systemctl enable --now thinking-worker
  echo "Pronto. Acompanhe com: journalctl -u thinking-worker -f"
else
  nohup ./iniciar.sh > worker.log 2>&1 &
  echo "Pronto. Acompanhe com: tail -f $DIR/worker.log"
  echo "Sem systemd: depois de reiniciar a VPS, rode $DIR/iniciar.sh de novo."
fi
