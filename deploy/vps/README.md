# Deploying Resqyn to the shared VPS

Target: `https://resqyn-fyp.skyfalltrucking.com` on the Skyfall VPS, which already runs other stacks
(Skyfall production, KB Weighbridge, the older `resqn` stack and Mailu). The deployment is built so
it cannot disturb them.

## How it stays out of the way

| Concern             | What this deployment does                                                                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ports               | Publishes **no host ports**. Ports 80 and 443 stay with Skyfall's Caddy.                                                                                         |
| Entry point         | One `edge` container joins the existing `skyfall-edge` network as `resqyn-fyp-edge:8080`. Skyfall's Caddy proxies the host name to it.                           |
| Names               | Compose project `resqyn-fyp`: own containers, volumes and private network. Not `resqn`, which is a different project.                                            |
| Memory and CPU      | Every container has a ceiling (about 3 GB at most; the AI service holds the search model in memory). `deploy.sh up` refuses to start with less than 1.5 GB free. |
| Building            | Images are built on the developer machine and loaded with `docker load`. The server compiles nothing.                                                            |
| The one shared edit | A marked block in Skyfall's Caddyfile. It is backed up, validated, applied with a graceful reload, and restored automatically on failure.                        |
| Undo                | `deploy.sh unroute` then `deploy.sh down`. Volumes are kept until removed by hand.                                                                               |

## Order of operations

1. DNS: an `A` record `resqyn-fyp` pointing at the VPS IP.
2. `deploy/vps/deploy.sh preflight` (read-only checks).
3. `deploy/vps/deploy.sh ship <tag>` builds the images and copies them and the config to `/opt/resqyn-fyp`.
4. `ADMIN_EMAIL=you@example.com deploy/vps/deploy.sh init-env <tag>` creates the server `.env` with secrets
   generated on the server.
5. `deploy/vps/deploy.sh up`, then `seed` (first administrator), `import` (publications and studies) and
   `publish` (make the validated records visible to researchers).
6. `deploy/vps/deploy.sh verify` runs the schema checks and the data-quality gate (caps, duplicates, date and NCT
   formats, stored validation errors, no demo accounts). Do not continue if it reports a failure.
7. `deploy/vps/deploy.sh route` adds the Caddy block. It aborts unless the host name already resolves to the VPS.
8. `deploy/vps/deploy.sh backup-cron` installs the nightly backup.

Read the generated administrator password on the server with `grep ADMIN_PASSWORD /opt/resqyn-fyp/.env`,
sign in, then change it on the Account page.

## Upgrading a running deployment

1. `deploy/vps/backup.sh` on the server, and note the current `RESQYN_TAG`.
2. `deploy/vps/deploy.sh preflight`, then `ship <tag>`.
3. `deploy/vps/deploy.sh set-tag <tag>` (changes only the tag line in the server `.env`), then `up`.
   Migrations run as part of `up`; records already visible become dataset version v1.
4. `deploy/vps/deploy.sh verify`, then check the site over HTTPS.

To go back: `set-tag <previous tag>` and `up`. The Sprint 2 and 3 schema changes must be rolled back
with them (`dbmate rollback` twice), or restore the backup.

## Backups and restore

`deploy/vps/backup.sh` runs nightly (`deploy.sh backup-cron`) and keeps 7 days in
`/opt/resqyn-fyp/backups`: a dump and the row count of every table, read from the same snapshot.

- Recovery point: up to 24 hours of changes can be lost.
- Recovery time: the rehearsal restores the pilot dataset in under a minute; a new server also
  needs the images shipped first.

Rehearse a restore (the running database is not touched):

```sh
deploy/vps/restore-drill.sh                     # newest dump in backups/
deploy/vps/restore-drill.sh backups/<file>.dump
```

Keep a copy off the server. It is encrypted on this machine with a passphrase you type, saved in
`~/resqyn-backups`; without the passphrase it cannot be opened.

```sh
deploy/vps/deploy.sh fetch-backup
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in <file>.tar.enc | tar -xf - -C backups
```

### Restore on a new server

1. `deploy.sh ship <tag>` and `init-env <tag>`, then copy the dump to `/opt/resqyn-fyp/backups`.
2. In `/opt/resqyn-fyp`, set `c='docker compose -f deploy/vps/docker-compose.yml --env-file .env'`.
3. `$c up -d --wait postgres` creates the sign-in roles.
4. Roles are not part of a dump. Create the remaining one and start from an empty database:

```sh
$c exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres \
  -c "create role resqyn_ai_reader nologin" -c "drop database $POSTGRES_DB" -c "create database $POSTGRES_DB"'
$c exec -T postgres sh -c 'pg_restore --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < backups/<file>.dump
```

5. `deploy.sh up`, then `deploy.sh verify` and sign in.

## Known limits

- GoTrue confirms sign-ups immediately because no mail server is wired in yet. Add `GOTRUE_SMTP_*` and set
  `GOTRUE_MAILER_AUTOCONFIRM` to `false` to require e-mail verification.
- The seeded administrator's display name is "Demo Admin"; change it on the Account page.
- Ask Resqyn answers from the published dataset. After each publish run `deploy.sh embed`. Written
  answers need `GROQ_API_KEY` in the server's `.env` (type it there yourself); without it the
  matching records are still listed. The question and up to eight retrieved records are sent to
  Groq; no account details are. Get supervisor approval and enable Zero Data Retention in the Groq
  console first.
