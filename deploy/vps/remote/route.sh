#!/usr/bin/env bash
# Runs on the server. Adds the Resqyn site block to Skyfall's Caddy safely.
set -e
if grep -q 'BEGIN RESQYN-FYP' "$CF"; then echo "route already installed"; exit 0; fi
resolved=$(getent hosts "$HOST" | awk '{print $1; exit}')
if [ "$resolved" != "$VPS_IP" ]; then
  echo "ABORT: $HOST resolves to '${resolved:-nothing}', not $VPS_IP. Add the DNS record first."; exit 1
fi
if ! docker ps --format '{{.Names}}' | grep -q '^resqyn-fyp-edge-1$'; then
  echo "ABORT: the Resqyn edge container is not running"; exit 1
fi
backup="$CF.bak-resqyn-fyp-$(date +%Y%m%d-%H%M%S)"
cp -p "$CF" "$backup"
# Append in place (same inode) because the file is bind-mounted into the running Caddy.
{ echo; sed "s/__PUBLIC_HOST__/$HOST/" "$REMOTE_DIR/deploy/vps/skyfall-route.caddy"; } >> "$CF"
if docker exec "$CC" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
  docker exec "$CC" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
  echo "route installed and Caddy reloaded gracefully, backup: $backup"
else
  cat "$backup" > "$CF"
  echo "ABORT: Caddy rejected the new config; the original was restored. Nothing was reloaded."; exit 1
fi
