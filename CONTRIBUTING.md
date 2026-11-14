# Contributing

## Workflow

1. Pick a Jira task (project SCRUM) and move it to In Progress.
2. Branch from `main`: `feat/SCRUM-74-europe-pmc-client` (type, Jira key, short name).
3. Commit with Conventional Commits: `feat(workers): add Europe PMC client`. Types: feat, fix, docs,
   test, refactor, chore, ci, build. Scopes: web, api, workers, ai, db, shared, infra, docs.
4. Open a pull request using the template and link the Jira key. CI must pass and a teammate must review.
5. Squash-merge to `main`, then move the Jira task to Done.

`main` is protected: no direct pushes, no merging with failing checks.

## Rules

- Write tests with the change. Use recorded sample responses for external APIs, never live calls in tests.
- Database changes are a new file in `db/migrations` with both `-- migrate:up` and `-- migrate:down`.
- Validate every input at the boundary with a zod schema from `@resqyn/shared` where one exists.
- No secrets in Git. Add new variables to the matching `.env.example`.
- Respect the source terms and rate limits of Europe PMC and ClinicalTrials.gov.
- Report text and documentation are written by the team. Disclose any AI assistance as the university requires.
