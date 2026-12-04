#!/usr/bin/env bash
# Publishes NIPPON AI to the Oracle VM. Run from Git Bash in the project folder:
#   bash deploy/deploy.sh <ip> [--first]
# --first also sends the server .env (API keys) and the local database.
set -euo pipefail
IP="${1:?usage: deploy.sh <ip> [--first]}"
FIRST="${2:-}"
KEY="$HOME/.ssh/nippon_oracle"
SSH=(ssh -i "$KEY" -o StrictHostKeyChecking=accept-new "ubuntu@$IP")
DOMAIN="${IP//./-}.sslip.io"
cd "$(dirname "$0")/.."

echo "› build"
npm run build --silent
tar --exclude=node_modules --exclude=data --exclude=.env --exclude=tests -czf /tmp/nippon-app.tgz \
  package.json package-lock.json tsconfig.json server content dist scripts

echo "› upload"
scp -i "$KEY" -q /tmp/nippon-app.tgz "ubuntu@$IP:/tmp/nippon-app.tgz"

if [ "$FIRST" = "--first" ]; then
  scp -i "$KEY" -q deploy/setup-server.sh "ubuntu@$IP:/tmp/setup-server.sh"
  "${SSH[@]}" "sudo bash /tmp/setup-server.sh $DOMAIN"
  # Server .env: the local one, plus GROQ_API_KEY from this PC's environment, with server paths.
  umask 077
  { grep -vE '^(PORT|API_PORT|HOST|DATABASE_PATH|APP_ORIGIN|NODE_ENV|GROQ_API_KEY)=' .env
    if [ -n "${GROQ_API_KEY:-}" ] && ! grep -qE '^GROQ_API_KEY=.+' .env; then echo "GROQ_API_KEY=$GROQ_API_KEY"; else grep -E '^GROQ_API_KEY=' .env || true; fi
    echo "PORT=8787"; echo "HOST=127.0.0.1"; echo "DATABASE_PATH=/opt/nippon-ai/data/nippon.db"; echo "APP_ORIGIN=https://$DOMAIN"
  } > /tmp/nippon-server.env
  scp -i "$KEY" -q /tmp/nippon-server.env "ubuntu@$IP:/tmp/nippon.env"
  rm -f /tmp/nippon-server.env
  if [ -f data/nippon.db ]; then
    echo "› copying the database and voice cache"
    tar -czf /tmp/nippon-data.tgz -C data .
    scp -i "$KEY" -q /tmp/nippon-data.tgz "ubuntu@$IP:/tmp/nippon-data.tgz"
  fi
fi

echo "› install and restart"
"${SSH[@]}" 'set -e
  sudo systemctl stop nippon-ai || true
  if [ -f /tmp/nippon.env ]; then sudo install -o nippon -g nippon -m 600 /tmp/nippon.env /opt/nippon-ai/app/.env; rm -f /tmp/nippon.env; fi
  if [ -f /tmp/nippon-data.tgz ]; then sudo tar -xzf /tmp/nippon-data.tgz -C /opt/nippon-ai/data; sudo rm -f /opt/nippon-ai/data/*-wal /opt/nippon-ai/data/*-shm; rm -f /tmp/nippon-data.tgz; fi
  sudo find /opt/nippon-ai/app -mindepth 1 -maxdepth 1 ! -name .env ! -name node_modules -exec rm -rf {} +
  sudo tar -xzf /tmp/nippon-app.tgz -C /opt/nippon-ai/app && rm -f /tmp/nippon-app.tgz
  sudo chown -R nippon:nippon /opt/nippon-ai
  cd /opt/nippon-ai/app && sudo -u nippon npm ci --omit=dev --no-audit --no-fund --loglevel=error
  sudo systemctl start nippon-ai
  sleep 3 && systemctl is-active nippon-ai'
rm -f /tmp/nippon-app.tgz /tmp/nippon-data.tgz
echo "✓ publicado em https://$DOMAIN"
