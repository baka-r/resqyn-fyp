#!/usr/bin/env bash
# Runs on the server. Read-only checks; exits non-zero when it is not safe to deploy.
fail=0
[ "$(uname -m)" = x86_64 ] || { echo "FAIL: server is not amd64"; fail=1; }
docker network inspect skyfall-edge >/dev/null 2>&1 || { echo "FAIL: network skyfall-edge is missing"; fail=1; }
free_mb=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
echo "available memory: ${free_mb} MB (need ${MIN_FREE_MB})"
[ "$free_mb" -ge "$MIN_FREE_MB" ] || { echo "FAIL: not enough free memory"; fail=1; }
disk_gb=$(df -BG --output=avail / | tail -1 | tr -dc 0-9)
echo "free disk: ${disk_gb} GB"
[ "$disk_gb" -ge 10 ] || { echo "FAIL: less than 10 GB of disk left"; fail=1; }
if docker ps -a --format '{{.Names}}' | grep -q '^resqyn-fyp-'; then echo "note: resqyn-fyp containers already exist (update, not first install)"; fi
echo "containers running now: $(docker ps -q | wc -l)"
exit $fail
