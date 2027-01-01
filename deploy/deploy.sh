#!/usr/bin/env bash
# Sends the working tree to the VPS, builds the images there and restarts the stack.
# usage: deploy/deploy.sh [ssh-host]
set -euo pipefail
cd "$(dirname "$0")/.."
host=${1:-danilov}
tag=$(date -u +%Y%m%d-%H%M%S)

ssh "$host" "mkdir -p /opt/nuzo/releases/$tag && chmod 700 /opt/nuzo"
tar -cz --exclude=node_modules --exclude=.next --exclude='.env*' --exclude=.vscode --exclude='*.tsbuildinfo' \
  --exclude=backend/bin --exclude=backend/var --exclude='__debug_bin*' --exclude=admin/dist .dockerignore admin nuzo backend deploy |
  ssh "$host" "tar -xz --no-same-owner -C /opt/nuzo/releases/$tag"

ssh "$host" bash -s -- "$tag" <<'REMOTE'
set -euo pipefail
tag=$1
cd /opt/nuzo
if [ ! -f .env ]; then
  echo "/opt/nuzo/.env is missing: see deploy/README.md" >&2
  exit 1
fi
# One after the other: the server's memory is shared with other services.
docker build -q -t "nuzo-api:$tag" -f "releases/$tag/backend/Dockerfile" "releases/$tag"
docker build -q -t "nuzo-web:$tag" "releases/$tag/nuzo"
cp "releases/$tag/deploy/compose.yaml" compose.yaml
install -m 700 "releases/$tag/deploy/backup.sh" backup.sh
install -m 644 "releases/$tag/deploy/nuzo-backup.cron" /etc/cron.d/nuzo-backup
sed -i "s/^NUZO_TAG=.*/NUZO_TAG=$tag/" .env
docker compose up -d --wait --wait-timeout 90 postgres
docker compose up -d
# Pages were built without the database: a first visit makes each one read the real catalog.
warm() { curl -fsS -o /dev/null --retry 30 --retry-connrefused --retry-all-errors --retry-delay 1 "http://127.0.0.1:4880$1" || echo "not warmed: $1" >&2; }
for round in 1 2; do
  warm /
  warm /boutique
  for page in /a-propos /cgv /confidentialite /livraison /mentions-legales /retours; do warm "$page"; done
  for page in $(curl -fsS http://127.0.0.1:4880/boutique | grep -oE 'href="/(produits|boutique|collections)/[a-z0-9-]+"' | cut -d'"' -f2 | sort -u); do warm "$page"; done
  sleep 3
done
docker compose ps -a --format '{{.Service}} {{.Status}}'
REMOTE
echo "deployed $tag"
