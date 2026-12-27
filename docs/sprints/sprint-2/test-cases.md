# Sprint 2 test cases

No Sprint 2 design document or decision tables were supplied. These cases are derived from the Jira
acceptance criteria and the implementation specification.

- **API** cases: `apps/api/test/`, run with `pnpm test:integration` (real HTTP API, real PostgreSQL
  and Redis in throwaway containers).
- **E2E** cases: `e2e/tests/sprint2.spec.ts`, run with `pnpm e2e` against the Docker stack.
- **SEL** cases: `e2e/selenium/journeys.test.mjs`, run with `pnpm test:selenium` (Microsoft Edge).

Results of the final run are in [../sprint-3/evidence/final/](../sprint-3/evidence/final/) and cover
both sprints. Sprint 1 baseline before any change: [evidence/baseline/](evidence/baseline/).

## Decision tables

### Access (PB-12)

| Condition              | R1           | R2           | R3      | R4                        |
| ---------------------- | ------------ | ------------ | ------- | ------------------------- |
| Valid session          | No           | Yes          | Yes     | Yes                       |
| Has admin role now     | -            | No           | Yes     | No, removed since sign-in |
| Outcome on admin route | 401          | 403          | Allowed | 403                       |
| Cases                  | TC-02, TC-05 | TC-02, TC-04 | TC-03   | TC-06                     |

### Link review (PB-20)

| Condition                      | R1    | R2                   | R3                   | R4           |
| ------------------------------ | ----- | -------------------- | -------------------- | ------------ |
| Link exists                    | No    | Yes                  | Yes                  | Yes          |
| Stored state equals `expected` | -     | Yes                  | No, same decision    | No           |
| Outcome                        | 404   | Recorded and audited | 204, nothing changes | 409          |
| Cases                          | TC-35 | TC-31                | TC-32                | TC-33, TC-34 |

### Publication eligibility (PB-21)

| Condition                    | R1    | R2           | R3           | R4           |
| ---------------------------- | ----- | ------------ | ------------ | ------------ |
| Record passed validation     | No    | Yes          | Yes          | Yes          |
| Has an approved disease link | -     | No           | Yes          | Yes          |
| Next version published       | -     | -            | No           | Yes          |
| Visible to researchers       | No    | No           | No           | Yes          |
| Cases                        | TC-41 | TC-30, TC-41 | TC-40, TC-31 | TC-42, TC-31 |

## Cases

| ID        | Story        | Case                                             | Expected                                            |
| --------- | ------------ | ------------------------------------------------ | --------------------------------------------------- |
| S2-TC-01  | PB-12        | Every admin handler is in the access matrix      | No unlisted route                                   |
| S2-TC-02  | PB-12        | Visitor and researcher call each admin route     | 401 and 403                                         |
| S2-TC-03  | PB-12        | Administrator calls each admin route             | Success status                                      |
| S2-TC-04  | PB-12        | Refused requests                                 | No data or audit change                             |
| S2-TC-05  | PB-12        | Forged, expired, signed-out, deactivated session | 401                                                 |
| S2-TC-06  | PB-12        | Admin role removed                               | Next request 403                                    |
| S2-TC-10  | PB-16        | Same import twice                                | No new records; counted unchanged                   |
| S2-TC-11  | PB-16        | Source content changed                           | Record updated, history kept                        |
| S2-TC-12  | PB-16        | Same work under a new source id                  | Matched by identifier                               |
| S2-TC-13  | PB-16        | Two imports of the same records at once          | One record each                                     |
| S2-TC-14  | PB-16        | One identifier on two records                    | Refused by the database                             |
| S2-TC-20  | PB-17        | Invalid record in a run                          | Counted, explained, not stored as valid             |
| S2-TC-21  | PB-17        | Run details                                      | Source, disease, times, window, counts, source date |
| S2-TC-22  | PB-17        | History pages                                    | Newest first, no overlap                            |
| S2-TC-23  | PB-17        | Run errors; unknown or bad id                    | Paged; 404; 400                                     |
| S2-TC-24  | PB-17        | Queue the same import twice                      | 409; another disease accepted                       |
| S2-TC-25  | PB-17        | Queue unreachable                                | 503, no hang                                        |
| S2-TC-26  | PB-17        | Run left "running" by a stopped process          | Closed as failed                                    |
| S2-TC-27  | PB-16        | Record cap (boundary at 5,000)                   | Never exceeded                                      |
| S2-TC-30  | PB-20        | Questionable link                                | Listed with basis and source link; withheld         |
| S2-TC-31  | PB-20        | Approved link                                    | Visible only after the next version                 |
| S2-TC-32  | PB-20        | Repeat a decision                                | No change, no audit entry                           |
| S2-TC-33  | PB-20        | Stale decision; reversal                         | Refused; needs the current state                    |
| S2-TC-34  | PB-20        | Two administrators decide at once                | One wins, one refused                               |
| S2-TC-35  | PB-20        | Invalid decision, unknown link                   | 400, 404                                            |
| S2-TC-40  | PB-21        | Imported, not yet published                      | Not visible as evidence                             |
| S2-TC-41  | PB-21        | Preview                                          | Lists additions and what is withheld                |
| S2-TC-42  | PB-21        | First publication                                | v1 holds only approved, validated records           |
| S2-TC-43  | PB-21        | Publish with no change                           | Refused                                             |
| S2-TC-44  | PB-21        | Record changes after publication                 | Old text until the next version                     |
| S2-TC-45  | PB-21        | Failure during publication                       | Current version untouched                           |
| S2-TC-46  | PB-21        | Two publications at once                         | One version                                         |
| S2-TC-47  | PB-21        | Edit a published row                             | Refused                                             |
| S2-TC-48  | PB-21        | Request names an old version                     | 409                                                 |
| S2-TC-49  | PB-21        | Save an unpublished record                       | Refused                                             |
| S2-TC-50  | PB-23        | Every name and reviewed synonym                  | Finds its disease                                   |
| S2-TC-51  | PB-23        | Case, punctuation and spacing variants           | Find the same disease                               |
| S2-TC-52  | PB-23        | Unsupported or partial-word terms                | No match                                            |
| S2-TC-53  | PB-23        | Response with and without a query                | Matched term; all six without a query               |
| S2-TC-54  | PB-23        | Counts in search results                         | From the published version                          |
| S2-TC-55  | PB-21        | Upgrade a Sprint 1 database                      | Visible records become v1                           |
| S2-TC-56  | PB-21        | Roll back and re-apply                           | Both succeed                                        |
| S2-TC-57  | PB-21        | Upgrade an empty database                        | No version created                                  |
| S2-TC-60  | PB-24        | Profile evidence                                 | Publications and studies with source links          |
| S2-TC-61  | PB-24        | Disease without evidence                         | Zero counts, nothing borrowed                       |
| S2-TC-62  | PB-24        | Disease outside the pilot                        | Reported as such                                    |
| S2-TC-63  | PB-24        | Profile without a session                        | 401                                                 |
| S2-E2E-01 | PB-12        | Researcher and the admin area                    | No navigation; access denied                        |
| S2-E2E-02 | PB-17        | Run history                                      | Source, times, counts, details                      |
| S2-E2E-03 | PB-17        | Queue an import                                  | It appears and finishes                             |
| S2-E2E-04 | PB-20, PB-21 | Review a link, publish                           | Researchers see the new version                     |
| S2-E2E-05 | PB-23        | Synonym search and unsupported topic             | Topic found; "not in the pilot"                     |
| S2-E2E-06 | PB-24        | Profile evidence                                 | Records link to their sources                       |

Selenium cases for both sprints are listed in the
[Sprint 3 test cases](../sprint-3/test-cases.md#selenium-journeys).
