# Resqyn

AI-assisted biomedical research and disease discovery platform (UMT Final Year Project).
It connects publications (Europe PMC) and clinical studies (ClinicalTrials.gov) for research use only.
It does not provide diagnosis or treatment advice.

## Repository layout

| Path              | What it is                                                         |
| ----------------- | ------------------------------------------------------------------ |
| `apps/web`        | Next.js + React + TypeScript web interface                         |
| `apps/api`        | NestJS REST API (auth, research data, workspace, administration)   |
| `workers`         | BullMQ workers: ingestion from the approved sources                |
| `services/ai`     | FastAPI service: evidence retrieval and cited answers              |
| `packages/shared` | Types, constants and zod schemas shared by web, api and workers    |
| `packages/config` | Shared TypeScript and ESLint configuration                         |
| `db/migrations`   | Versioned SQL schema (PostgreSQL 17 + pgvector), applied by dbmate |
| `infra`           | Self-hosted Supabase notes and deployment material                 |
| `docker`          | Shared Dockerfile for the Node services                            |
| `docs`            | Architecture, decisions (`adr/`), design and sprint material       |

See [docs/architecture.md](docs/architecture.md) for how the pieces fit together.

## Run the whole stack locally (Docker)

Requirements: Docker with Compose, Node 22 and Corepack (for the helper scripts).

```bash
corepack enable
pnpm install
pnpm stack:up        # creates a git-ignored .env with random secrets, builds and starts everything
pnpm stack:seed      # demo researcher and administrator accounts (credentials are in .env)
pnpm stack:import    # real Europe PMC and ClinicalTrials.gov data, at most 5,000 records
pnpm stack:publish   # make the validated, approved records visible to researchers
```

Open the web app at `http://localhost:3000` (the port is `WEB_PORT` in `.env`; the script picks a free one).
Mailpit, which catches the mail GoTrue would send, is at `http://localhost:8025`.
Imports publish nothing by themselves: researchers see only the current published dataset version
([docs/dataset-publishing.md](docs/dataset-publishing.md)). Disease links that are not an exact name
or synonym match wait for an administrator on the **Link review** screen.

| Command                      | What it does                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `pnpm stack:down`            | Stop the stack (data is kept)                                                   |
| `pnpm stack:reset`           | Delete the data volume and start again with a seeded database                   |
| `pnpm stack:logs`            | Follow all service logs                                                         |
| `pnpm e2e`                   | Playwright tests and 1440x900 screenshots of all 13 screens (`e2e/screenshots`) |
| `node scripts/db-verify.mjs` | Run the database checks in `db/verify.sql` (`--reset` rebuilds first)           |

Tests beyond `pnpm test`: `pnpm test:integration` (API and database tests in throwaway containers,
needs Docker), `pnpm e2e` (browser journeys, accessibility and phone/tablet layouts) and
`pnpm test:selenium` (Selenium WebDriver journeys in Microsoft Edge). The last two need the running,
seeded, published stack and change its local data.

Set `PLAYWRIGHT_CHROMIUM_PATH` if Playwright cannot find its browser build.
Authentication decisions are in [docs/adr/0002-auth-supabase-gotrue.md](docs/adr/0002-auth-supabase-gotrue.md).

## Getting started (development without containers for the apps)

Requirements: Node 22 (`.nvmrc`), pnpm 11 (via Corepack), Docker, Python 3.12 for the AI service.

```bash
corepack enable
pnpm install
cp .env.example .env            # then change the passwords
pnpm infra:up                   # Postgres (pgvector) and Redis
pnpm db:migrate                 # apply db/migrations
pnpm dev                        # web :3000, api :4000, workers
```

AI service (separate Python environment):

```bash
pnpm ai:install
cd services/ai && .venv/Scripts/python -m uvicorn app.main:app --reload --port 8000
```

Each app has its own `.env.example` listing the variables it reads. Never commit a real `.env`.

## Everyday commands

| Command                            | What it does                                       |
| ---------------------------------- | -------------------------------------------------- |
| `pnpm lint` / `typecheck` / `test` | Run the check across all TypeScript workspaces     |
| `pnpm build`                       | Build everything (Turborepo caches unchanged work) |
| `pnpm format`                      | Format all files with Prettier                     |
| `pnpm ai:lint` / `ai:test`         | Ruff and pytest for the AI service                 |
| `pnpm db:rollback`                 | Roll back the latest migration                     |
| `docker compose up -d --build`     | Run the whole stack in containers (see the file)   |

## Quality gates

- Pre-commit hook formats staged files; commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat(api): add sign-in`).
- GitHub Actions (`.github/workflows/ci.yml`) runs format, lint, typecheck, tests and build for Node, ruff and pytest for Python, a migration apply / rollback / re-apply check, and builds every Docker image.
- Database changes are always a new migration; never edit one that has been applied.

## Project tooling

- Jira: <https://umt-team-ysd5ux7j.atlassian.net/jira/software/projects/SCRUM/boards/1>
- Figma: <https://www.figma.com/design/yMA3lBhBZpsg8yU0JWrFt9/resqyn-fyp>
- Slack workspace: `resqyn-fyp`

## Status

Sprint 1 is implemented locally: versioned schema (PB-18), Europe PMC and ClinicalTrials.gov imports
(PB-13, PB-14), validation (PB-15), registration and sign-in (PB-09) and the disease catalogue (PB-22).
Test cases are in [docs/sprints/sprint-1/test-cases.md](docs/sprints/sprint-1/test-cases.md).
Ask Resqyn is a labelled sample interface; it does not generate answers yet.
