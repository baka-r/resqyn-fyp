#!/usr/bin/env bash
# Builds the four Resqyn images on this machine (never on the server) for linux/amd64.
#   deploy/vps/build-images.sh <tag>
# The public host name is baked into the web bundle, so it must match the final address.
set -euo pipefail
tag="${1:?usage: build-images.sh <tag>}"
host="${PUBLIC_HOST:-resqyn-fyp.skyfalltrucking.com}"
cd "$(dirname "$0")/../.."

docker build --platform linux/amd64 -f docker/node-service.Dockerfile \
  --build-arg PACKAGE=@resqyn/api --build-arg ENTRY=dist/main.js -t "resqyn-fyp/api:$tag" .
docker build --platform linux/amd64 -f docker/node-service.Dockerfile \
  --build-arg PACKAGE=@resqyn/workers --build-arg ENTRY=dist/index.js -t "resqyn-fyp/workers:$tag" .
docker build --platform linux/amd64 -f apps/web/Dockerfile \
  --build-arg "NEXT_PUBLIC_API_URL=https://$host" -t "resqyn-fyp/web:$tag" .
docker build --platform linux/amd64 -t "resqyn-fyp/ai:$tag" services/ai
echo "built resqyn-fyp/{api,workers,web,ai}:$tag"
