#!/usr/bin/env bash
# One-time setup of an Ubuntu VM (Google Cloud or Oracle Cloud) for NIPPON AI.
# Installs Node.js 24 and Caddy (automatic https), opens ports 80/443,
# and creates the nippon-ai service. Run as: sudo bash setup-server.sh <domain>
set -euo pipefail
DOMAIN="${1:?usage: setup-server.sh <domain>}"
APP_DIR=/opt/nippon-ai

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https iptables-persistent

# Small VMs (1 GB) need swap for npm install.
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# Node.js 24 (NodeSource)
if ! node --version 2>/dev/null | grep -q '^v24'; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi

# Caddy (official repository)
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y && apt-get install -y caddy
fi

# Some images (Oracle) block everything but SSH in iptables: allow http and https.
for port in 80 443; do
  iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null || { iptables -I INPUT 5 -p tcp --dport "$port" -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport "$port" -j ACCEPT; }
done
netfilter-persistent save

# App user and folders
id nippon >/dev/null 2>&1 || useradd --system --home "$APP_DIR" --shell /usr/sbin/nologin nippon
mkdir -p "$APP_DIR/app" "$APP_DIR/data"
chown -R nippon:nippon "$APP_DIR"

cat > /etc/systemd/system/nippon-ai.service <<UNIT
[Unit]
Description=NIPPON AI
After=network-online.target
Wants=network-online.target

[Service]
User=nippon
WorkingDirectory=$APP_DIR/app
Environment=NODE_ENV=production
ExecStart=$APP_DIR/app/node_modules/.bin/tsx --env-file-if-exists=.env server/index.ts
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=$APP_DIR/data
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/caddy/Caddyfile <<CADDY
$DOMAIN {
  encode zstd gzip
  reverse_proxy 127.0.0.1:8787
}
CADDY

systemctl daemon-reload
systemctl enable nippon-ai caddy
systemctl restart caddy
echo "setup ok: $(node --version), $(caddy version | cut -d' ' -f1)"
