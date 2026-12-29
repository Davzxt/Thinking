#!/bin/sh
# Roda a Thinking INTEIRA numa VPS só (site, banco, arquivos e HTTPS). Feito para Ubuntu na Oracle Cloud.
#   sh vps/oracle.sh                 usa o endereço IP-COM-TRACOS.sslip.io
#   sh vps/oracle.sh meusite.com     usa o seu domínio (aponte o DNS para a VPS antes)
# Pode rodar de novo para atualizar: segredos e banco são mantidos, e o banco é copiado antes.
# Não mexe em outros sites que já estejam no nginx.
set -eu
DIR="$(cd "$(dirname "$0")/.." && pwd)"; cd "$DIR"
SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO=sudo
EU="$(id -un)"
if [ "$(id -u)" -eq 0 ] && [ -n "${SUDO_USER:-}" ]; then echo "Rode sem sudo:  sh vps/oracle.sh"; exit 1; fi
command -v apt-get >/dev/null || { echo "Este script é para Ubuntu ou Debian."; exit 1; }
[ "$(df -Pm . | awk 'NR==2{print $4}')" -gt 4000 ] || { echo "Preciso de pelo menos 4 GB livres no disco."; exit 1; }
dizer() { printf '\n== %s\n' "$1"; }

dizer "1/8 pacotes"
$SUDO apt-get update -q
$SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -q postgresql nginx certbot python3-certbot-nginx python3-venv openssl curl ca-certificates gnupg git
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | $SUDO gpg --batch --yes --dearmor -o /usr/share/keyrings/nodesource.gpg
  echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" | $SUDO tee /etc/apt/sources.list.d/nodesource.list >/dev/null
  $SUDO apt-get update -q
  $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -q nodejs
fi

IP="$(curl -4fsS -m 10 https://api.ipify.org || hostname -I | awk '{print $1}')"
[ -f .dominio ] && ANTES="$(cat .dominio)" || ANTES=""
DOM="${1:-${ANTES:-$(echo "$IP" | tr . -).sslip.io}}"
case "$DOM" in *[!A-Za-z0-9.-]*|"") echo "Domínio inválido: $DOM"; exit 1;; esac
echo "$DOM" > .dominio
MEM=$(awk '/MemTotal/{print int($2/1024)}' /proc/meminfo)
echo "Endereço: https://$DOM   Memória: ${MEM} MB"

dizer "2/8 memória de reserva"
if [ "$MEM" -lt 3000 ] && [ -z "$(swapon --show --noheadings 2>/dev/null)" ] && [ ! -e /swapfile ]; then
  $SUDO fallocate -l 3G /swapfile && $SUDO chmod 600 /swapfile && $SUDO mkswap /swapfile >/dev/null && $SUDO swapon /swapfile
  echo "/swapfile none swap sw 0 0" | $SUDO tee -a /etc/fstab >/dev/null
fi

dizer "3/8 segredos"
rand() { openssl rand -hex 32; }
if [ ! -f .env ]; then
  ( umask 077
    openssl genpkey -algorithm ed25519 -out ticket.pem 2>/dev/null
    { echo "GATEWAY_SECRET=$(rand)"; echo "STORAGE_SIGNING_SECRET=$(rand)"; echo "DATASET_KEY_SECRET=$(rand)"
      echo "DATABASE_URL=postgres://thinking:$(rand)@127.0.0.1:5432/thinking"; echo "THINKING_WORKER_TOKEN=thw_$(rand)"; echo "PORT=8787"; } > .env )
fi
grep -q '^THINKING_URL=' .env && sed -i "s#^THINKING_URL=.*#THINKING_URL=https://$DOM#" .env || echo "THINKING_URL=https://$DOM" >> .env
grep -q '^GATEWAY_HOST=' .env || echo "GATEWAY_HOST=127.0.0.1" >> .env  # só o nginx fala com ele
set -a; . ./.env; set +a
( umask 077
  { echo "NODE_ENV=production"; echo "HOSTNAME=127.0.0.1"; echo "DB_DIRETO=1"
    echo "NEXT_PUBLIC_SITE_URL=https://$DOM"; echo "GATEWAY_URL=https://$DOM/gw"
    grep -E '^(GATEWAY_SECRET|STORAGE_SIGNING_SECRET|DATASET_KEY_SECRET|DATABASE_URL)=' .env
    printf 'TICKET_PRIVATE_KEY_PEM="%s"\n' "$(awk '{printf "%s\\n", $0}' ticket.pem)"; } > web/.env.production.local )

dizer "4/8 banco"
$SUDO systemctl enable --now postgresql
i=0; until $SUDO su postgres -c "psql -qAt -c 'select 1'" >/dev/null 2>&1; do i=$((i+1)); [ $i -lt 30 ] || { echo "O Postgres não subiu."; exit 1; }; sleep 1; done
SENHA=${DATABASE_URL#postgres://thinking:}; SENHA=${SENHA%@*}
pg() { $SUDO su postgres -c "psql -v ON_ERROR_STOP=1 -qAt $1"; }
echo "do \$\$ begin if not exists (select 1 from pg_roles where rolname='thinking') then create role thinking login; end if; end \$\$; alter role thinking password '$SENHA';" | pg ""
if [ "$(echo "select 1 from pg_database where datname='thinking'" | pg "")" = "1" ]; then
  mkdir -p data/copias; chmod 700 data/copias
  ( umask 077; pg_dump "$DATABASE_URL" | gzip > "data/copias/antes-$(date +%Y%m%d-%H%M%S).sql.gz" )
else echo "create database thinking owner thinking;" | pg ""; fi
echo "create extension if not exists pgcrypto;" | pg "-d thinking"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f web/db/schema.sql 2>/dev/null
# Dados iniciais só em banco novo.
[ "$(psql "$DATABASE_URL" -qAt -c "select count(*) from datasets")" != "0" ] || psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -1 -f vps/seed.sql >/dev/null
echo "insert into workers (name, token_hash) values ('vps-1', '$(printf %s "$THINKING_WORKER_TOKEN" | sha256sum | cut -d' ' -f1)') on conflict (name) do update set token_hash = excluded.token_hash, enabled = true;" | psql "$DATABASE_URL" -q

dizer "5/8 site (demora alguns minutos)"
( cd web && npm ci --no-audit --no-fund && NODE_OPTIONS=--max-old-space-size=2048 npm run build )

dizer "6/8 programas que ficam ligados"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q aiohttp
servico() { # nome, pasta, comando
  $SUDO tee "/etc/systemd/system/thinking-$1.service" >/dev/null <<UNIT
[Unit]
Description=Thinking: $1
After=network-online.target postgresql.service
Wants=network-online.target
[Service]
User=$EU
WorkingDirectory=$2
EnvironmentFile=-$4
ExecStart=$3
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
[Install]
WantedBy=multi-user.target
UNIT
}
servico site "$DIR/web" "$(command -v node) node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000" /dev/null
servico arquivos "$DIR" "$DIR/.venv/bin/python -u vps/gateway.py" "$DIR/.env"
servico copia "$DIR" "/bin/sh vps/copia.sh" "$DIR/.env"
$SUDO sed -i 's/^Restart=always/Type=oneshot/; /^RestartSec/d; /^\[Install\]/,$d' /etc/systemd/system/thinking-copia.service
printf '[Unit]\nDescription=Thinking: copia diaria do banco\n[Timer]\nOnCalendar=*-*-* 04:20:00\nPersistent=true\n[Install]\nWantedBy=timers.target\n' | $SUDO tee /etc/systemd/system/thinking-copia.timer >/dev/null
$SUDO systemctl daemon-reload
$SUDO systemctl enable -q thinking-site thinking-arquivos thinking-copia.timer
$SUDO systemctl restart thinking-site thinking-arquivos thinking-copia.timer

dizer "7/8 nginx, portas e HTTPS"
$SUDO tee /etc/nginx/conf.d/thinking-limites.conf >/dev/null <<'NG'
limit_req_zone $binary_remote_addr zone=thinking_api:10m rate=20r/s;
map $http_upgrade $thinking_conexao { default upgrade; '' close; }
NG
IP6=""; [ -s /proc/net/if_inet6 ] && IP6="listen [::]:80;"
if [ ! -f /etc/nginx/sites-available/thinking ] || [ "$ANTES" != "$DOM" ]; then
$SUDO tee /etc/nginx/sites-available/thinking >/dev/null <<NG
server {
  listen 80;
  $IP6
  server_name $DOM;
  client_max_body_size 2g;
  gzip on;
  gzip_types text/plain text/css application/javascript text/javascript application/json image/svg+xml application/wasm;
  location /gw/ {
    proxy_pass http://127.0.0.1:$PORT/;
    proxy_http_version 1.1;
    proxy_set_header Upgrade \$http_upgrade;
    proxy_set_header Connection \$thinking_conexao;
    proxy_request_buffering off;
    proxy_read_timeout 300s;
  }
  location /gw/db { return 404; }
  location /api/ { limit_req zone=thinking_api burst=60 nodelay; proxy_pass http://127.0.0.1:3000; include /etc/nginx/thinking-proxy.conf; }
  location / { proxy_pass http://127.0.0.1:3000; include /etc/nginx/thinking-proxy.conf; }
}
NG
fi
# Quem digita só o IP cai no site, e não na página padrão do nginx
printf 'server {\n  listen 80;\n  server_name %s;\n  return 301 https://%s$request_uri;\n}\n' "$IP" "$DOM" | $SUDO tee /etc/nginx/sites-available/thinking-ip >/dev/null
$SUDO ln -sf /etc/nginx/sites-available/thinking-ip /etc/nginx/sites-enabled/thinking-ip
$SUDO tee /etc/nginx/thinking-proxy.conf >/dev/null <<'NG'
proxy_http_version 1.1;
proxy_set_header Host $host;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-For $remote_addr;
proxy_read_timeout 120s;
NG
$SUDO ln -sf /etc/nginx/sites-available/thinking /etc/nginx/sites-enabled/thinking
$SUDO nginx -t || { echo "O nginx recusou a configuração (veja a linha acima). Os outros sites seguem como estavam."; $SUDO rm -f /etc/nginx/sites-enabled/thinking /etc/nginx/sites-enabled/thinking-ip; exit 1; }
$SUDO systemctl enable -q nginx
$SUDO systemctl reload-or-restart nginx
# As imagens da Oracle vêm com um firewall próprio que só deixa passar o SSH.
for P in 80 443; do
  $SUDO iptables -C INPUT -p tcp --dport $P -j ACCEPT 2>/dev/null || $SUDO iptables -I INPUT 1 -p tcp --dport $P -j ACCEPT 2>/dev/null || true
done
command -v netfilter-persistent >/dev/null && $SUDO netfilter-persistent save >/dev/null 2>&1 || true
HTTPS=sim
$SUDO certbot --nginx -d "$DOM" --non-interactive --agree-tos --register-unsafely-without-email --redirect --keep-until-expiring || HTTPS=nao

dizer "8/8 conferindo"
i=0; until curl -fsS -m 5 -o /dev/null http://127.0.0.1:3000/api/cerebros/eu; do i=$((i+1)); [ $i -lt 40 ] || { echo "O site não subiu. Veja:  sudo journalctl -u thinking-site -n 50"; exit 1; }; sleep 2; done
echo "Site e banco respondendo."
if [ $HTTPS = nao ]; then
  cat <<FIM

FALTA O HTTPS. Sem ele, o login não funciona.
Na Oracle, abra as portas 80 e 443: Networking > Virtual Cloud Networks > sua rede > Security Lists >
Add Ingress Rules > Source 0.0.0.0/0, TCP, portas 80 e 443. Depois rode de novo:  sh vps/oracle.sh
FIM
  exit 1
fi
curl -fsS -m 15 -o /dev/null "https://$DOM/cerebros" && echo "HTTPS funcionando por fora." || echo "O HTTPS está pronto, mas a porta 443 parece fechada na Security List da Oracle. Abra a 443 e teste no navegador."
cat <<FIM

PRONTO:  https://$DOM/cerebros
Crie sua conta no site e vire admin:  sh vps/admin.sh promover SEU_EMAIL
Atualizar no futuro:                  git pull && sh vps/oracle.sh
Conferir treinos longos de arquiteturas (precisa de uns 4 GB de memória):  sh vps/oracle-worker.sh
FIM
