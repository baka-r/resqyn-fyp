#!/usr/bin/env bash
# Runs on the server. Creates .env with secrets generated here; never overwrites an existing one.
set -e
cd "$REMOTE_DIR"
if [ -f .env ]; then echo ".env already exists, leaving it unchanged"; exit 0; fi
rnd() { openssl rand -base64 "$1" | tr -d '=+/\n' | cut -c1-"$2"; }
umask 177
{
  echo "PUBLIC_HOST=$HOST"
  echo "RESQYN_TAG=$TAG"
  echo "POSTGRES_USER=resqyn_owner"
  echo "POSTGRES_PASSWORD=$(rnd 36 40)"
  echo "POSTGRES_DB=resqyn"
  echo "AUTH_DB_PASSWORD=$(rnd 36 40)"
  echo "GOTRUE_JWT_SECRET=$(rnd 66 64)"
  echo "GOTRUE_JWT_EXP=900"
  echo "ADMIN_EMAIL=$ADMIN_EMAIL"
  echo "ADMIN_PASSWORD=$(rnd 24 24)Aa1"
} > .env
echo ".env created (mode 600). Read the admin password with: grep ADMIN_PASSWORD $REMOTE_DIR/.env"
