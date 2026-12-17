# ADR 0002: Authentication with self-hosted Supabase Auth (GoTrue)

Status: accepted (decided with the team for Sprint 1, PB-09)

## Context

PB-09 needs registration, sign-in and a secure way to end a session, with password hashes,
login validation and session expiry that can be tested. `infra/supabase/README.md` left one
decision open: Supabase Auth (GoTrue) or JWTs issued by the NestJS API. The schema already has
`app_user.auth_user_id` for the first option and a `user_session` table that fits the second.

## Decision

Use **GoTrue** (the `supabase/gotrue` image) on the existing Postgres, not the full ~12-container
Supabase stack.

- `infra/auth/init-auth.sh` creates the `auth` schema and the `supabase_auth_admin` login role on
  first start, plus the NOLOGIN roles (`postgres`, `anon`, `authenticated`, `service_role`) that
  GoTrue's own migrations grant privileges to. GoTrue creates its tables itself.
- Passwords are hashed by GoTrue (bcrypt). The API never sees or stores a password hash.
- The NestJS API talks to GoTrue's HTTP API server-side (`/signup`, `/token`, `/logout`, `/user`),
  creates the `app_user` and `user_role(researcher)` rows on first registration, and verifies
  access tokens locally (HS256, shared `GOTRUE_JWT_SECRET`, `aud = authenticated`).
- The web app keeps the access and refresh tokens in **httpOnly, SameSite=Lax** cookies set by
  Next.js route handlers. The browser never reads a token; `proxy.ts` redirects unauthenticated
  visitors to `/sign-in`.
- Settings: password minimum 12 characters (matches the S02 form), access token lifetime 900 s
  (short, so expiry is observable), refresh-token rotation on, sign-up open,
  `GOTRUE_MAILER_AUTOCONFIRM=true` for local use only (no mail round trip; Mailpit catches the mail
  GoTrue would send, such as password recovery). Production needs real SMTP and confirmation on.
- Roles live in our own tables (`role`, `user_role`), read by the API's `RolesGuard`. The admin
  area is hidden from researchers and the admin API refuses them.

## Consequences

- `user_session` stays unused (GoTrue owns sessions, refresh tokens and revocation). It can be
  dropped in a later migration if the team agrees.
- There is no database foreign key from `app_user.auth_user_id` to `auth.users(id)` because the two
  schemas have different owners and GoTrue creates its tables after our migrations run.
- Logout revokes the session in GoTrue (`/logout`), so the refresh token stops working. A bare JWT
  would stay valid until it expires (at most 15 minutes), so the API also checks that the token's
  `session_id` still has a row in `auth.sessions`. After sign-out the old access token is rejected
  at once (`401 session_ended`). The cost is one indexed lookup per request.
- If GoTrue on plain Postgres becomes a maintenance burden, the fallback is the official
  `supabase/docker` compose files described in `infra/supabase/README.md`.

## Alternatives considered

| Option                      | Why not                                                                       |
| --------------------------- | ----------------------------------------------------------------------------- |
| NestJS-issued JWTs + argon2 | We would own password hashing, rotation, revocation and reset flows ourselves |
| Full self-hosted Supabase   | Many more containers than a laptop demo needs; we only use the auth service   |
