# Self-hosted Supabase

Follow the official guide: https://supabase.com/docs/guides/self-hosting/docker

Plan:

1. Copy the `docker` folder from the supabase/supabase repository into this directory.
2. Copy `.env.example` to `.env` and replace every secret (never commit `.env`).
3. Apply `../../db/migrations/*.sql` to the `postgres` service after the stack is up.
4. On the Hostinger VPS, expose only the web/API gateway over HTTPS; keep Postgres,
   Redis and the AI service on the private Docker network.

Open decision: auth is either Supabase Auth (GoTrue) or NestJS-issued JWTs. Record the decision as an ADR in docs/adr/.
