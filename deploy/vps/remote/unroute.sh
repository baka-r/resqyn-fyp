#!/usr/bin/env bash
# Runs on the server. Removes the Resqyn site block from Skyfall's Caddy.
set -e
if ! grep -q 'BEGIN RESQYN-FYP' "$CF"; then echo "no route installed"; exit 0; fi
backup="$CF.bak-resqyn-fyp-remove-$(date +%Y%m%d-%H%M%S)"
cp -p "$CF" "$backup"
sed '/BEGIN RESQYN-FYP/,/END RESQYN-FYP/d' "$backup" > /tmp/caddyfile.resqyn-fyp
cat /tmp/caddyfile.resqyn-fyp > "$CF"
rm -f /tmp/caddyfile.resqyn-fyp
if docker exec "$CC" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
  docker exec "$CC" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
  echo "route removed and Caddy reloaded, backup: $backup"
else
  cat "$backup" > "$CF"; echo "ABORT: validation failed, original restored"; exit 1
fi
