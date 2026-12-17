#!/usr/bin/env bash
# Nightly dump of the Resqyn database, run on the server by cron. Keeps the last 7 days.
set -euo pipefail
dir="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$dir"
mkdir -p backups
file="backups/resqyn-$(date +%Y%m%d-%H%M%S).dump"
docker compose -f deploy/vps/docker-compose.yml --env-file .env exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$file"
chmod 600 "$file"
find backups -name 'resqyn-*.dump' -mtime +7 -delete
echo "$(date -Is) wrote $file ($(du -h "$file" | cut -f1))"
