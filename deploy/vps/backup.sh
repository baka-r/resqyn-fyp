#!/usr/bin/env bash
# Nightly dump of the Resqyn database, run on the server by cron. Keeps the last 7 days.
# Beside each dump it writes the row count of every table, read from the same snapshot, which
# restore-drill.sh compares after a restore.
set -euo pipefail
export MSYS_NO_PATHCONV=1 # only matters when run from Git Bash on Windows
umask 077
dir="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$dir"
mkdir -p backups
compose_file="${RESQYN_COMPOSE_FILE:-deploy/vps/docker-compose.yml}"
stamp="$(date +%Y%m%d-%H%M%S)"
file="backups/resqyn-$stamp.dump"
counts="backups/resqyn-$stamp.counts"
work="/tmp/resqyn-backup-$stamp"

compose() { docker compose -f "$compose_file" --env-file .env "$@"; }
cleanup() {
  compose exec -T postgres rm -rf "$work" >/dev/null 2>&1 || true
  rm -f "$file.partial" "$counts.partial"
}
trap cleanup EXIT

# One transaction exports its snapshot, so the dump and the counts describe the same rows.
{
  cat <<'SQL'
begin isolation level repeatable read;
select pg_export_snapshot() as snapshot \gset
\setenv SNAPSHOT :snapshot
\! pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --snapshot="$SNAPSHOT" -Fc -f "$WORK/db.dump" && touch "$WORK/ok"
\o :work/counts
SQL
  cat deploy/vps/row-counts.sql
  printf '\\o\ncommit;\n'
} | compose exec -T -e WORK="$work" postgres sh -c \
  'mkdir -p "$WORK" && psql -X -q -At -v ON_ERROR_STOP=1 -v work="$WORK" -U "$POSTGRES_USER" -d "$POSTGRES_DB" && test -f "$WORK/ok"'

compose cp "postgres:$work/db.dump" "$file.partial" >/dev/null
compose cp "postgres:$work/counts" "$counts.partial" >/dev/null
mv "$counts.partial" "$counts"
mv "$file.partial" "$file"
chmod 600 "$file" "$counts"
find backups \( -name 'resqyn-*.dump' -o -name 'resqyn-*.counts' \) -mtime +7 -delete
echo "$(date -Is) wrote $file ($(du -h "$file" | cut -f1))"
