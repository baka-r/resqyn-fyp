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

## Getting started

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

Project scaffold. The structure, tooling, database schema and health endpoints exist and are tested;
product features are built story by story from the Jira backlog.
