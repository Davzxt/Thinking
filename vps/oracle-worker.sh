#!/bin/sh
# Opcional: liga o conferidor de treinos longos (PyTorch) numa VPS instalada com vps/oracle.sh.
# Os Cérebros não precisam dele.
set -eu
cd "$(dirname "$0")/.."; DIR="$(pwd)"
[ -f .dominio ] || { echo "Rode antes:  sh vps/oracle.sh"; exit 1; }
[ "$(awk '/MemTotal/{print int($2/1024)}' /proc/meminfo)" -ge 3500 ] || { echo "Esta VPS tem pouca memória para o PyTorch. Os Cérebros funcionam sem isso."; exit 1; }
SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO=sudo
set -a; . ./.env; set +a
.venv/bin/pip install -q torch --index-url https://download.pytorch.org/whl/cpu
.venv/bin/pip install -q -r worker/requirements.txt aiohttp pyarrow
if [ ! -f data/storage/datasets/wikipedia-pt/bytes/manifest.json ]; then
  mkdir -p data
  .venv/bin/python worker/baixar_wikipedia.py --lang pt --mb "${WIKI_MB:-100}" --saida data/wiki-pt.txt
  for t in bpe4096 bytes; do .venv/bin/python worker/prepare_dataset.py --slug wikipedia-pt --tokenizer $t --modality text --input data/wiki-pt.txt --out data/storage; done
  rm data/wiki-pt.txt
fi
$SUDO sed -e 's/Thinking: arquivos/Thinking: conferidor/' -e 's#vps/gateway.py#worker/worker.py#' /etc/systemd/system/thinking-arquivos.service | $SUDO tee /etc/systemd/system/thinking-conferidor.service >/dev/null
$SUDO systemctl daemon-reload
$SUDO systemctl enable --now thinking-conferidor
echo "Conferidor ligado."
