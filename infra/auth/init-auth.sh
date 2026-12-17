#!/bin/sh
# Runs once, when the Postgres data directory is first created (docker-entrypoint-initdb.d).
# Creates what self-hosted Supabase Auth (GoTrue) needs on this database: its own schema and a
# login role that owns it. GoTrue then creates its tables itself on first start.
set -eu

: "${AUTH_DB_PASSWORD:?AUTH_DB_PASSWORD must be set}"

psql -v ON_ERROR_STOP=1 -v auth_password="$AUTH_DB_PASSWORD" \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
-- GoTrue's own migrations grant privileges to the standard Supabase roles, so they must exist.
-- They cannot log in; they only carry privileges.
do $$
declare r text;
begin
  foreach r in array array['postgres', 'anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = r) then
      execute format('create role %I nologin', r);
    end if;
  end loop;
end $$;

create schema if not exists auth;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    create role supabase_auth_admin login noinherit createrole;
  end if;
end $$;

alter role supabase_auth_admin with password :'auth_password';
alter role supabase_auth_admin set search_path = auth, public;
grant all on schema auth to supabase_auth_admin;
alter schema auth owner to supabase_auth_admin;
grant create on schema public to supabase_auth_admin;
SQL
