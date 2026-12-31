#!/usr/bin/env bash
# Runs on the server. Creates .env with secrets generated here; never overwrites an existing one.
set -e
cd "$REMOTE_DIR"
rnd() { openssl rand -base64 "$1" | tr -d '=+/\n' | cut -c1-"$2"; }
if [ -f .env ]; then
  # Settings added by later releases are appended; nothing already there is changed or printed.
  grep -q '^AI_DB_PASSWORD=' .env || { printf '\nAI_DB_PASSWORD=%s\n' "$(rnd 36 40)" >> .env; echo "added AI_DB_PASSWORD"; }
  grep -q '^GROQ_API_KEY=' .env || { printf 'GROQ_API_KEY=\n' >> .env; echo "added GROQ_API_KEY (empty: set it on the server)"; }
  echo ".env already exists, existing values unchanged"
  exit 0
fi
: "${HOST:?no .env on the server yet: run deploy.sh init-env first}"
umask 177
{
  echo "PUBLIC_HOST=$HOST"
  echo "RESQYN_TAG=$TAG"
  echo "POSTGRES_USER=resqyn_owner"
  echo "POSTGRES_PASSWORD=$(rnd 36 40)"
  echo "POSTGRES_DB=resqyn"
  echo "AUTH_DB_PASSWORD=$(rnd 36 40)"
  echo "AI_DB_PASSWORD=$(rnd 36 40)"
  echo "GROQ_API_KEY="
  echo "GOTRUE_JWT_SECRET=$(rnd 66 64)"
  echo "GOTRUE_JWT_EXP=900"
  echo "ADMIN_EMAIL=$ADMIN_EMAIL"
  echo "ADMIN_PASSWORD=$(rnd 24 24)Aa1"
} > .env
echo ".env created (mode 600). Read the admin password with: grep ADMIN_PASSWORD $REMOTE_DIR/.env"
