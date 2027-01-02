#!/usr/bin/env bash
# Deploys Resqyn to the shared VPS without touching the other stacks. Run from any directory.
#
#   deploy/vps/deploy.sh preflight        read-only checks (network, memory, name clashes)
#   deploy/vps/deploy.sh ship <tag>       build images here, copy images + config to the server
#   deploy/vps/deploy.sh init-env <tag>   create the server's .env with random secrets (once)
#   deploy/vps/deploy.sh set-tag <tag>    point an existing .env at newly shipped images
#   deploy/vps/deploy.sh up               start or update the Resqyn stack
#   deploy/vps/deploy.sh seed             create the first administrator
#   deploy/vps/deploy.sh import           load publications and studies (one time)
#   deploy/vps/deploy.sh publish          publish imported records as the next dataset version
#   deploy/vps/deploy.sh embed            index published abstracts for Ask Resqyn (after publish)
#   deploy/vps/deploy.sh route            add the site block to Skyfall's Caddy (needs DNS first)
#   deploy/vps/deploy.sh unroute          remove that block again
#   deploy/vps/deploy.sh verify           data-quality checks on the server database (read-only)
#   deploy/vps/deploy.sh status           health of the stack
#   deploy/vps/deploy.sh backup-cron      install the nightly database backup
#   deploy/vps/deploy.sh fetch-backup     keep an encrypted copy of the newest backup on this machine
#   deploy/vps/deploy.sh down             stop only the Resqyn stack
#
# Settings (environment): VPS_HOST, VPS_KEY, VPS_IP, REMOTE_DIR, PUBLIC_HOST, ADMIN_EMAIL.
set -euo pipefail

VPS_HOST="${VPS_HOST:-root@2.25.19.73}"
VPS_KEY="${VPS_KEY:-$HOME/.ssh/hostinger_client_ed25519}"
VPS_IP="${VPS_IP:-2.25.19.73}"
REMOTE_DIR="${REMOTE_DIR:-/opt/resqyn-fyp}"
PUBLIC_HOST="${PUBLIC_HOST:-resqyn-fyp.skyfalltrucking.com}"
SKYFALL_CADDYFILE="${SKYFALL_CADDYFILE:-/opt/skyfall/infra/caddy/Caddyfile}"
SKYFALL_CADDY="${SKYFALL_CADDY:-skyfall-prod-caddy-1}"
MIN_FREE_MB="${MIN_FREE_MB:-1500}"

here="$(cd "$(dirname "$0")" && pwd)"
cd "$here/../.."

remote() { ssh -i "$VPS_KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=20 "$VPS_HOST" "$@"; }
# Runs deploy/vps/remote/<name>.sh on the server with the given VAR=value settings.
run_remote() { local name="$1"; shift; remote "$* bash -s" < "$here/remote/$name.sh"; }
compose() { remote "cd $REMOTE_DIR && docker compose -f deploy/vps/docker-compose.yml --env-file .env $*"; }
preflight() { run_remote preflight "MIN_FREE_MB=$MIN_FREE_MB"; }

case "${1:-}" in
  preflight) preflight ;;

  ship)
    tag="${2:?usage: deploy.sh ship <tag>}"
    preflight
    "$here/build-images.sh" "$tag"
    echo "sending images (this is the slow part)..."
    docker save "resqyn-fyp/api:$tag" "resqyn-fyp/workers:$tag" "resqyn-fyp/web:$tag" "resqyn-fyp/ai:$tag" \
      | gzip | remote "gunzip | docker load"
    remote "mkdir -p $REMOTE_DIR"
    tar -cf - deploy/vps db/migrations db/verify.sql infra/auth | remote "tar -xf - -C $REMOTE_DIR"
    echo "shipped tag $tag to $REMOTE_DIR"
    ;;

  init-env)
    tag="${2:?usage: deploy.sh init-env <tag>}"
    : "${ADMIN_EMAIL:?set ADMIN_EMAIL to the first administrator e-mail}"
    # Secrets are generated on the server and never pass through this machine or any chat.
    run_remote init-env "REMOTE_DIR=$REMOTE_DIR TAG=$tag HOST=$PUBLIC_HOST ADMIN_EMAIL=$ADMIN_EMAIL"
    ;;

  set-tag)
    tag="${2:?usage: deploy.sh set-tag <tag>}"
    [[ "$tag" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] || { echo "invalid tag: $tag" >&2; exit 1; }
    # init-env never overwrites .env, so an upgrade changes this one line; secrets are not read.
    remote "cd $REMOTE_DIR && docker image inspect resqyn-fyp/api:$tag resqyn-fyp/workers:$tag resqyn-fyp/web:$tag resqyn-fyp/ai:$tag >/dev/null && grep -q '^RESQYN_TAG=' .env && sed -i 's/^RESQYN_TAG=.*/RESQYN_TAG=$tag/' .env && grep '^RESQYN_TAG=' .env"
    ;;

  up)
    preflight
    # Adds settings a newer release needs to the server's .env; existing values are kept.
    run_remote init-env "REMOTE_DIR=$REMOTE_DIR"
    echo "running containers before: $(remote 'docker ps -q | wc -l')"
    compose up -d --wait --remove-orphans
    echo "running containers after: $(remote 'docker ps -q | wc -l')"
    ;;

  seed)   compose --profile tools run --rm seed ;;
  import) compose --profile tools run --rm import ;;
  publish) compose --profile tools run --rm publish ;;
  embed) compose --profile tools run --rm embed ;;
  status) compose ps ;;
  verify) run_remote verify "REMOTE_DIR=$REMOTE_DIR" ;;
  down)   compose down ;;

  route)
    run_remote route "HOST=$PUBLIC_HOST VPS_IP=$VPS_IP CF=$SKYFALL_CADDYFILE CC=$SKYFALL_CADDY REMOTE_DIR=$REMOTE_DIR"
    ;;
  unroute)
    run_remote unroute "CF=$SKYFALL_CADDYFILE CC=$SKYFALL_CADDY"
    ;;
  backup-cron)
    run_remote backup-cron "REMOTE_DIR=$REMOTE_DIR"
    ;;

  fetch-backup)
    # The copy is encrypted before it touches this disk. openssl asks for the passphrase, or reads
    # the first line of BACKUP_PASS_FILE.
    out="${BACKUP_DIR:-$HOME/resqyn-backups}"
    mkdir -p "$out"
    latest="$(remote "cd $REMOTE_DIR/backups && ls -1t resqyn-*.dump | head -n 1")"
    [[ "$latest" =~ ^resqyn-[0-9-]+\.dump$ ]] || { echo "no backup found on the server" >&2; exit 1; }
    base="${latest%.dump}"
    trap 'rm -f "$out/$base.tar.enc.partial"' EXIT
    remote "cd $REMOTE_DIR/backups && tar -cf - $base.dump $base.counts" \
      | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt \
          ${BACKUP_PASS_FILE:+-pass "file:$BACKUP_PASS_FILE"} -out "$out/$base.tar.enc.partial"
    mv "$out/$base.tar.enc.partial" "$out/$base.tar.enc"
    echo "saved $out/$base.tar.enc"
    ;;

  *) sed -n '2,20p' "$0"; exit 1 ;;
esac
