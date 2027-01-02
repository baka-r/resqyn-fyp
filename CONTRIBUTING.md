# Contributing

## Workflow

1. Pick a Jira task (project SCRUM) and move it to In Progress.
2. Branch from `main`: `feat/SCRUM-74-europe-pmc-client` (type, Jira key, short name).
3. Commit with Conventional Commits: `feat(workers): add Europe PMC client`. Types: feat, fix, docs,
   test, refactor, chore, ci, build. Scopes: web, api, workers, ai, db, shared, infra, docs.
4. Open a pull request using the template and link the Jira key.
5. A teammate reviews. Merge only when the checks below are green, by fast-forwarding `main` to the
   reviewed commit, so each commit keeps its author. Then add the evidence to the Jira task and move
   it to Done.

## What a change must pass

`main` is protected: no force pushes, linear history, one approving review, and these checks:

- Lint, typecheck, test and build (Node)
- Lint and test (AI service)
- Database migrations apply, roll back and re-apply
- Docker images build

The repository administrator can bypass the review rule for a fast-forward. Check that every check is
green on the exact commit first.

Secret scanning with push protection and dependency alerts are on. If a push is refused because it
holds a secret, remove the secret from the commit and replace the key; do not bypass the block.

## Rules

- Write tests with the change. Use recorded sample responses for external APIs, never live calls in tests.
- Database changes are a new file in `db/migrations` with both `-- migrate:up` and `-- migrate:down`.
- Validate every input at the boundary with a zod schema from `@resqyn/shared` where one exists.
- No secrets in Git. Add new variables to the matching `.env.example`.
- Respect the source terms and rate limits of Europe PMC and ClinicalTrials.gov.
- Report text and documentation are written by the team. Disclose any AI assistance as the university requires.
