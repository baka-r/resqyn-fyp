#!/usr/bin/env bash
# Restores a backup into a throwaway Postgres and checks the row count of every table.
#
#   deploy/vps/restore-drill.sh [dump-file]     (default: the newest dump in backups/)
#
# The running database is not touched. The container has no network and is removed at the end.
set -euo pipefail
export MSYS_NO_PATHCONV=1 # only matters when run from Git Bash on Windows
dir="$(cd "$(dirname "$0")/../.." && pwd)"

dump="${1:-}"
if [ -z "$dump" ]; then
  dump="$(ls -1t "$dir"/backups/resqyn-*.dump 2>/dev/null | head -n 1 || true)"
fi
[ -f "$dump" ] || { echo "no backup found: run deploy/vps/backup.sh first" >&2; exit 1; }
counts="${dump%.dump}.counts"
[ -f "$counts" ] || { echo "missing $counts (written by backup.sh beside the dump)" >&2; exit 1; }

setting() { sed -n "s/^$1=//p" "$dir/.env" 2>/dev/null | tr -d '\r' | head -n 1; }
host_path() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else echo "$1"; fi; }
owner="$(setting POSTGRES_USER)"
owner="${owner:-resqyn_owner}"

name="resqyn-restore-drill-$$"
restored="$(mktemp)"
trap 'docker rm -f -v "$name" >/dev/null 2>&1 || true; rm -f "$restored"' EXIT
started="$(date +%s)"

# A new server as the deployment creates it: same image, same first-start script.
docker run -d --name "$name" --network none --memory 512m \
  -e POSTGRES_USER="$owner" -e POSTGRES_DB=resqyn \
  -e POSTGRES_PASSWORD="drill-$RANDOM$RANDOM" -e AUTH_DB_PASSWORD="drill-$RANDOM$RANDOM" \
  -v "$(host_path "$dir/infra/auth/init-auth.sh"):/docker-entrypoint-initdb.d/10-init-auth.sh:ro" \
  pgvector/pgvector:pg17 >/dev/null

# The first start listens on no TCP port until the init scripts have finished.
for _ in $(seq 1 90); do
  docker exec "$name" pg_isready -q -h 127.0.0.1 -U "$owner" -d resqyn && break
  sleep 1
done

psql_in() { docker exec -i "$name" psql -X -q -At -v ON_ERROR_STOP=1 -U "$owner" "$@"; }
# Roles are not part of a dump. The dump grants rights to this one, so it must exist first.
psql_in -d resqyn -c 'create role resqyn_ai_reader nologin' -c 'create database restored'
docker exec -i "$name" pg_restore --exit-on-error -U "$owner" -d restored <"$dump"
psql_in -d restored <"$dir/deploy/vps/row-counts.sql" >"$restored"

if ! diff <(tr -d '\r' <"$counts") <(tr -d '\r' <"$restored"); then
  echo "FAILED: row counts differ (< backup, > restored)" >&2
  exit 1
fi
tables="$(wc -l <"$restored" | tr -d ' ')"
echo "OK: restored $(basename "$dump"), $tables tables match, in $(($(date +%s) - started)) s"
