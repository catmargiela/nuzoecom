#!/usr/bin/env bash
# Nightly backup on the VPS (cron, installed by deploy.sh): database, uploaded images and settings.
# Keeps 30 days in /opt/nuzo/backups. Restore: see deploy/README.md.
set -euo pipefail
umask 077
cd /opt/nuzo
out=/opt/nuzo/backups
stamp=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p "$out"
trap 'rm -f "$out"/*.tmp' EXIT

docker compose exec -T postgres pg_dump -U nuzo -Fc nuzo > "$out/db-$stamp.dump.tmp"
# Reads the whole archive: a truncated dump must not count as a backup.
docker compose exec -T postgres pg_restore -f /dev/null < "$out/db-$stamp.dump.tmp"
# nocopy: Docker would otherwise fill an empty volume with the files (and owner) of the image.
docker run --rm -v nuzo_media:/backup-media:ro,nocopy postgres:18-alpine tar -cz -C /backup-media . > "$out/media-$stamp.tar.gz.tmp"
cp .env "$out/env-$stamp.tmp"

mv "$out/db-$stamp.dump.tmp" "$out/db-$stamp.dump"
mv "$out/media-$stamp.tar.gz.tmp" "$out/media-$stamp.tar.gz"
mv "$out/env-$stamp.tmp" "$out/env-$stamp"
# Only reached when tonight's backup is complete.
find "$out" -type f -mtime +30 -delete
echo "backup $stamp done"
