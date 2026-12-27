# Delivery report: Sprint 2 and Sprint 3

Built and verified locally on top of `main` at `9c1ec7a`. This report records the state before
release.

## Status

All 14 stories meet their Jira acceptance criterion in automated tests, and all 59 subtasks have
their work covered ([traceability.md](traceability.md)). Jira statuses were not changed; they already
showed Done before the work existed, so they were not used as evidence.

| Sprint | Story                                  | Subtasks    | Result |
| ------ | -------------------------------------- | ----------- | ------ |
| 2      | PB-12 Admin access control             | S2-1 to 4   | Met    |
| 2      | PB-16 Duplicate prevention             | S2-5 to 8   | Met    |
| 2      | PB-17 Ingestion monitoring             | S2-9 to 13  | Met    |
| 2      | PB-20 Link review                      | S2-14 to 18 | Met    |
| 2      | PB-21 Validated dataset publishing     | S2-19 to 23 | Met    |
| 2      | PB-23 Name and synonym search          | S2-24 to 28 | Met    |
| 2      | PB-24 Disease profile with evidence    | S2-29 to 31 | Met    |
| 3      | PB-19 Identifiers and source links     | S3-1 to 4   | Met    |
| 3      | PB-25 Filtering                        | S3-5 to 8   | Met    |
| 3      | PB-26 Coverage and missing-data labels | S3-9 to 12  | Met    |
| 3      | PB-27 Publication list                 | S3-13 to 16 | Met    |
| 3      | PB-28 Publication detail               | S3-17 to 20 | Met    |
| 3      | PB-30 Study list                       | S3-21 to 24 | Met    |
| 3      | PB-31 Study detail                     | S3-25 to 28 | Met    |

The test subtasks are covered by automated tests. No person has run the cases by hand.

## Changes

- **Database:** two migrations. `20261227000006` stores created, updated and unchanged counts per
  import run. `20261227000007` adds dataset versions, the published snapshot tables, the eligibility
  views and `publish_dataset()`. Applied migrations were not edited.
- **API:** dataset preview, publish and history; coverage and source-identity reads; strict filters;
  safer link review, run history and import queueing ([api-contracts.md](../api-contracts.md)).
- **Workers:** concurrent imports cannot duplicate a record; the 5,000 cap holds at insert;
  interrupted runs are closed.
- **Web:** admin run history, link review and a new Datasets page; search states; disease profile
  tabs; publication and study lists and details; loading and error screens; phone and tablet layout.
- **Operations:** `publish` command and service, `deploy.sh set-tag` and `publish`, updated database
  checks and CI.

File by file: [commit-plan.md](commit-plan.md).

## Verification

Final results: [sprint-3/evidence/final/](sprint-3/evidence/final/). Test records:
[Sprint 2](sprint-2/test-cases.md), [Sprint 3](sprint-3/test-cases.md).

| Check                                              | Result                                                                                 |
| -------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Lint                                               | 0 errors, 1 warning that predates this work                                            |
| Type check                                         | Passed, all 5 packages                                                                 |
| Production build                                   | Passed                                                                                 |
| Unit tests                                         | 224 passed (shared 12, api 42, workers 143, web 27)                                    |
| AI service tests                                   | 1 passed (service not changed)                                                         |
| API and database integration tests                 | 125 passed                                                                             |
| Database checks (`db-verify`)                      | 13 of 13 passed                                                                        |
| Browser tests, Playwright (includes accessibility) | 53 passed (Sprint 1's 18 among them)                                                   |
| Selenium, Microsoft Edge                           | 8 passed                                                                               |
| Docker health                                      | All services up; those with a check healthy                                            |
| Upgrade of Sprint 1 data, rollback, re-apply       | Passed                                                                                 |
| Formatting                                         | Passes except two untracked files in `docs/diagrams/`, which are not part of this work |

The first full browser run failed one case: the publication export stopped at 2,000 of 2,077 rows,
a limit carried over from Sprint 1. It is fixed and the run repeated.

Screenshots: [Sprint 2](sprint-2/evidence/screenshots/),
[Sprint 3](sprint-3/evidence/screenshots/).

**Security:** every admin route is tested for visitor, researcher and administrator; forged, expired
and signed-out sessions are refused; queries are parameterised and unknown filters refused; the
changed files were scanned for the local secret values and none were found.

## Outstanding

- **Colour contrast** fails the automated accessibility check on every screen, from the Figma colour
  tokens. It needs a design decision.
- **Figma** could not be opened (HTTP 403). Screens were compared with the saved reference images, so
  newer S04 to S06 frames, if any, were not checked.
- **CI** has not run these changes, and the upgrade and `set-tag` command have not run on the server.
- The upgrade was tested on a copy of local Sprint 1 data, not on the server's data.
- Two imports queued at the same instant are still run once, but the second request can be answered
  "accepted" instead of "already queued".
- Ask Resqyn is still sample UI, as in Sprint 1 (not in these sprints).
- No save-topic or save-filter: not in the backlog, buttons stay disabled.
- Local development data changed during testing (extra dataset versions, test accounts, one link left
  rejected, extra import runs).

## Added to this machine and project

- Development dependencies `@axe-core/playwright` and `selenium-webdriver`.
- Selenium downloaded Microsoft's `msedgedriver` (about 25 MB) to `~/.cache/selenium`.
