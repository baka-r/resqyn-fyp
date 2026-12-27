# Architecture overview

This describes what exists in the repository today and the intended data flow from the project
proposal. Items marked _planned_ are not implemented yet.

## Services

```
Browser ──> web (Next.js, :3000) ──> api (NestJS, :4000) ──> PostgreSQL (+ pgvector)
                                        │   │
                                        │   └──> Redis ──> workers (ingestion) ──> Europe PMC, ClinicalTrials.gov
                                        └──> ai (FastAPI, :8000, private) ──> read-only evidence retrieval
```

- **web** renders the interface from the Figma designs. It only talks to the API.
- **api** owns authentication, authorization and every read or write of research and user data.
- **workers** pull records from the two approved sources through their official APIs, validate and
  normalise them, and store them with source identifiers and retrieval dates. Each source is one
  `SourceConnector` (`workers/src/connectors/types.ts`).
- **ai** receives selected evidence from the API and returns cited answers. It is not reachable from
  the internet and has no write access to the database (_planned_).
- **PostgreSQL** holds research evidence, provenance and private user workspaces.
- **Redis** carries the ingestion queue.

## Data rules (from the proposal)

- Browsing reads only the current published dataset version; imports are staged first
  ([dataset-publishing.md](dataset-publishing.md)).
- Every record keeps its source identifier and retrieval time; unknown values are never invented.
- Publications and studies are separate record types; disease links are reviewed before publishing.
- Private notes are never indexed for AI retrieval.

## Database

Schema `resqyn`, defined in `db/migrations`. Every table has a UUID primary key (join tables use
composite keys), `created_at` and `updated_at` as `timestamptz`, and an automatic `updated_at`
trigger. Fixed value sets (record status, study phase, identifier type ...) are lookup tables seeded
by migration, mirrored by constants in `packages/shared` and checked against each other by a test.

Dbmate applies migrations. The dev database user is `resqyn_owner` on purpose: a user named like the
schema would silently become the default schema through Postgres' `$user` search path.

## Shared contracts

`packages/shared` holds zod schemas used on both sides of every boundary (health response,
pagination, ingestion job payload). The API validates incoming data with `ZodValidationPipe`.

## Open decisions

- Authentication: Supabase Auth or tokens issued by the NestJS API (affects story PB-09).
- UI component library: see `docs/adr/0001-ui-library.md`.
- Self-hosted Supabase: whether to use it for auth/storage or keep plain PostgreSQL (`infra/supabase`).
