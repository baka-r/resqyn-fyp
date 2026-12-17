# Sprint 1 test cases

Test cases for the six Sprint 1 stories, written so the QA role can run them by hand and so each
one points at the automated test that already covers it. "Auto" names the file; "Manual" means the
case is run in the browser against the Docker stack (`pnpm stack:up`, `pnpm stack:seed`).

Test accounts: the demo researcher and administrator created by `pnpm stack:seed`. Their
credentials are generated into the git-ignored `.env` (`DEMO_RESEARCHER_*`, `DEMO_ADMIN_*`).

## How to run everything

| What                           | Command                                                              |
| ------------------------------ | -------------------------------------------------------------------- |
| Unit and API tests             | `pnpm test` (shared, api, web, workers)                              |
| AI service tests               | `pnpm ai:install` once, then `pnpm ai:test`                          |
| Lint, types, formatting        | `pnpm lint && pnpm typecheck && pnpm format:check`                   |
| Database checks                | `node scripts/db-verify.mjs --reset` (resets the database)           |
| End-to-end and screen captures | `pnpm e2e` (stack must be running; screenshots in `e2e/screenshots`) |

## PB-18 Versioned schema

| ID    | Case                                              | Expected                                                            | Type                    |
| ----- | ------------------------------------------------- | ------------------------------------------------------------------- | ----------------------- |
| DB-01 | Apply all migrations to an empty database         | No error; 50 tables in the `resqyn` schema                          | Auto `db-verify.mjs`    |
| DB-02 | Roll the last migration back, then apply it again | Both succeed; data dictionary unchanged                             | Auto CI (rollback loop) |
| DB-03 | Insert a publication with no text level           | Rejected (`text_level_id` is NOT NULL)                              | Auto `db/verify.sql`    |
| DB-04 | Insert two publications with the same PMID        | Second insert rejected (unique identifier)                          | Auto `db/verify.sql`    |
| DB-05 | Seed the six approved diseases twice              | Six rows, no duplicates; 24 reviewed synonyms                       | Auto `db/verify.sql`    |
| DB-06 | Delete a disease that has links                   | Refused or cascades only to links, never to publications or studies | Auto `db/verify.sql`    |
| DB-07 | `docs/data-dictionary.md` matches the live schema | `node scripts/gen-data-dictionary.mjs` produces no diff             | Manual                  |

## PB-13 Europe PMC import

| ID    | Case                                      | Expected                                                                                      | Type                                    |
| ----- | ----------------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------- |
| EP-01 | Import one disease (`pnpm stack:import`)  | `import_run` row with `records_fetched = records_valid + records_invalid`                     | Auto `workers/src/import`; Manual SQL   |
| EP-02 | Page through results larger than one page | Cursor is followed until the limit; no duplicate records                                      | Auto `europe-pmc.test.ts`               |
| EP-03 | Source returns HTTP 429 or 5xx            | Retried with back-off; after the limit the run is `failed` or `partial` with an error summary | Auto `europe-pmc.test.ts`               |
| EP-04 | Re-run the same import                    | No new publication rows; counts unchanged (idempotent upsert)                                 | Auto `workers/src/import`               |
| EP-05 | Combined import reaches the cap           | Stops at 5,000 records across both sources                                                    | Auto `workers/src/import`               |
| EP-06 | Record has an abstract                    | Text level `abstract`; abstract shown only in the detail panel                                | Auto `europe-pmc.test.ts`; Manual (S05) |
| EP-07 | Open access record                        | Text level `open_access_full_text`; full text is never stored                                 | Auto `europe-pmc.test.ts`               |

## PB-14 ClinicalTrials.gov import

| ID    | Case                                 | Expected                                                       | Type                          |
| ----- | ------------------------------------ | -------------------------------------------------------------- | ----------------------------- |
| CT-01 | Import one disease                   | Studies stored with NCT ID, title, phase, status, type, dates  | Auto `clinicaltrials.test.ts` |
| CT-02 | Study with `phases: ["NA"]`          | Phase shown as "Not applicable"                                | Auto `clinicaltrials.test.ts` |
| CT-03 | Study with no phase field            | Phase shown as "Not reported" (not the same as not applicable) | Auto `clinicaltrials.test.ts` |
| CT-04 | Study with status `UNKNOWN`          | Stored and shown as "Unknown", never as "Completed"            | Auto `clinicaltrials.test.ts` |
| CT-05 | Study with start date `2024-03` only | Date precision `month`; shown as "Mar 2024"                    | Auto `clinicaltrials.test.ts` |
| CT-06 | Study with no completion date        | Shown as "Not reported"                                        | Manual (S06 detail panel)     |

## PB-15 Validation (decision tables)

A record is valid only if every rule passes. The full rule list with example inputs is in
`validation-rules.md`. The tables below list the combinations worth testing.

### Publication (all rows are auto tests in `workers/src/validation`)

| Case | Title | PMID      | PMCID    | DOI        | Date       | Result  | Error code(s)            |
| ---- | ----- | --------- | -------- | ---------- | ---------- | ------- | ------------------------ |
| V-01 | yes   | 12345678  | none     | none       | 2024-05-01 | valid   |                          |
| V-02 | yes   | none      | PMC12345 | none       | 2024       | valid   |                          |
| V-03 | yes   | none      | none     | 10.1000/x1 | 2024-05    | valid   |                          |
| V-04 | no    | 12345678  | none     | none       | 2024       | invalid | PUB_TITLE_MISSING        |
| V-05 | yes   | 123456789 | none     | none       | 2024       | invalid | PUB_PMID_INVALID         |
| V-06 | yes   | none      | PMCabc   | none       | 2024       | invalid | PUB_PMCID_INVALID        |
| V-07 | yes   | none      | none     | doi:10.1/x | 2024       | invalid | PUB_DOI_INVALID          |
| V-08 | yes   | none      | none     | none       | 2024       | invalid | PUB_NO_IDENTIFIER        |
| V-09 | yes   | 12345678  | none     | none       | 2024-02-31 | invalid | PUB_DATE_INVALID         |
| V-10 | yes   | 12345678  | none     | none       | 2999-01-01 | invalid | PUB_DATE_IN_FUTURE       |
| V-11 | yes   | 12345678  | none     | none       | missing    | valid   | (date stored as null)    |
| V-12 | no    | 123456789 | none     | none       | 2999-01-01 | invalid | all three codes reported |

### Study

| Case | NCT ID      | Title | Phase          | Status | Start      | Completion | Result  | Error code(s)                 |
| ---- | ----------- | ----- | -------------- | ------ | ---------- | ---------- | ------- | ----------------------------- |
| V-20 | NCT01234567 | yes   | PHASE2         | ok     | 2022-01    | 2023-06    | valid   |                               |
| V-21 | NCT123      | yes   | PHASE2         | ok     | 2022-01    | none       | invalid | STUDY_NCT_INVALID             |
| V-22 | NCT01234567 | no    | PHASE2         | ok     | 2022-01    | none       | invalid | STUDY_TITLE_MISSING           |
| V-23 | NCT01234567 | yes   | PHASE5         | ok     | 2022-01    | none       | invalid | STUDY_PHASE_UNKNOWN_VALUE     |
| V-24 | NCT01234567 | yes   | PHASE2         | DONE   | 2022-01    | none       | invalid | STUDY_STATUS_UNKNOWN_VALUE    |
| V-25 | NCT01234567 | yes   | PHASE2         | ok     | 2024-13    | none       | invalid | STUDY_DATE_INVALID            |
| V-26 | NCT01234567 | yes   | PHASE2         | ok     | 2022-05-01 | 2021-01    | invalid | STUDY_COMPLETION_BEFORE_START |
| V-27 | NCT01234567 | yes   | PHASE1, PHASE2 | ok     | none       | none       | valid   | stored as PHASE1_PHASE2       |
| V-28 | NCT01234567 | yes   | PHASE1, PHASE3 | ok     | none       | none       | invalid | STUDY_PHASE_UNKNOWN_VALUE     |

### What happens to an invalid record

| Case | Record has                            | Stored                                                | Visible in the app?                    | Type                                  |
| ---- | ------------------------------------- | ----------------------------------------------------- | -------------------------------------- | ------------------------------------- |
| V-30 | title and source record id            | `import_run_error` rows + a `rejected` record         | No (only `published` records are read) | Auto `workers/src/import` + API tests |
| V-31 | no title or no source record id       | `import_run_error` rows only                          | No                                     | Auto `workers/src/import`             |
| V-32 | invalid version of a published record | earlier valid version stays published; error reported | Earlier version stays visible          | Auto `workers/src/import`             |
| V-33 | the malformed fixture file            | counted as invalid, never published                   | No                                     | Auto + Manual (S11 shows the error)   |

### Disease links

| Case | Evidence                                    | Link status               | Counted on the disease card? | Type                       |
| ---- | ------------------------------------------- | ------------------------- | ---------------------------- | -------------------------- |
| L-01 | Disease name or synonym in the title        | `approved`                | Yes                          | Auto `workers/src/linking` |
| L-02 | Study condition equals a synonym            | `approved`                | Yes                          | Auto `workers/src/linking` |
| L-03 | Matched only in the abstract or keywords    | `needs_review`            | No, listed on S12            | Auto `workers/src/linking` |
| L-04 | Admin approves a `needs_review` link on S12 | `approved`                | Yes, after refresh           | Manual (S12) + API test    |
| L-05 | Admin rejects a link                        | `rejected`                | No                           | Manual (S12) + API test    |
| L-06 | Re-import after a person reviewed a link    | Reviewed status unchanged | n/a                          | Auto `workers/src/linking` |

## PB-09 Register, sign in, sign out

| ID    | Case                                                                  | Expected                                                                         | Type                                            |
| ----- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------- |
| AU-01 | Register with a valid name, email, 12+ character password and consent | Account created; redirected to sign-in                                           | Auto `e2e/tests/auth-flow.spec.ts`              |
| AU-02 | Register with a password of 11 characters                             | Field error "at least 12 characters"; no account                                 | Auto `e2e` + `auth.schemas.spec.ts`             |
| AU-03 | Register without ticking the privacy consent                          | Field error on the checkbox; no request sent                                     | Auto `auth.schemas.spec.ts`                     |
| AU-04 | Register with an email that exists                                    | `409 email_exists`; message on the email field                                   | Auto `auth.service.spec.ts`                     |
| AU-05 | Register with an invalid email (`a@b`)                                | Field error on the email                                                         | Auto `auth.schemas.spec.ts`                     |
| AU-06 | Sign in with correct credentials                                      | Lands on Discover; cookies `rq_access` and `rq_refresh` are httpOnly             | Auto `e2e`                                      |
| AU-07 | Sign in with a wrong password                                         | One generic message "Invalid email or password" (same text for an unknown email) | Auto `e2e` + `auth.service.spec.ts`             |
| AU-08 | Open `/discover` without a session                                    | Redirected to `/sign-in`                                                         | Auto `e2e`                                      |
| AU-09 | Sign out from the account menu                                        | Redirected to sign-in; `/discover` redirects again                               | Auto `e2e`                                      |
| AU-10 | Use the old access token after sign-out                               | `401 session_ended`                                                              | Auto `e2e` + `auth.guard.spec.ts`               |
| AU-11 | Use the old refresh token after sign-out                              | `401 refresh_failed`                                                             | Manual (verified against the stack)             |
| AU-12 | Access token expires (15 min) while browsing                          | Renewed once through the refresh token; the page loads without a sign-in screen  | Manual (wait 16 min or set `GOTRUE_JWT_EXP=60`) |
| AU-13 | Tampered or wrongly signed token                                      | `401`                                                                            | Auto `token-verifier.spec.ts`                   |
| AU-14 | Researcher calls an admin route                                       | `403`                                                                            | Auto `roles.guard.spec.ts` + `e2e`              |
| AU-15 | Researcher opens the sidebar                                          | No Admin group                                                                   | Manual                                          |

Boundary values for the password: 11 characters fails, 12 passes, 72 passes, 73 fails (bcrypt
limit). The unit cases are in `packages/shared/src/schemas.test.ts`.

## PB-22 Disease catalogue (and the screens that read it)

| ID     | Case                                                | Expected                                                                           | Type                        |
| ------ | --------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------- |
| CAT-01 | Open Discover                                       | Six approved diseases, each with "In pilot", publication and study counts          | Auto `e2e` + Manual         |
| CAT-02 | Search "anderson"                                   | Only Fabry disease (matched through a reviewed synonym)                            | Auto `e2e`                  |
| CAT-03 | Search a topic outside the pilot ("asthma")         | No cards, message that the topic is not in the pilot                               | Manual                      |
| CAT-04 | Open a profile                                      | Name, In pilot badge, sources, retrieved date, dataset version, four stat cards    | Auto `e2e` + Manual (S04)   |
| CAT-05 | Disease card counts equal the sum of approved links | Counts match `select count(*)` over approved links                                 | Manual SQL                  |
| CAT-06 | `needs_review` link does not change a card count    | Count unchanged until an admin approves                                            | Manual (S12 then S03)       |
| CAT-07 | Publications: filter by disease, year, text level   | URL carries the filters; "Showing N of M" matches the filtered total               | Manual (S05)                |
| CAT-08 | Studies: filter by phase "Not applicable"           | Only studies with phase NA; "Not reported" is a separate filter value              | Manual (S06)                |
| CAT-09 | Export list                                         | CSV downloads with the same filters; cells starting with `=` are prefixed with `'` | Auto `csv.test.ts` + Manual |
| CAT-10 | Dashboard                                           | Counts equal the published totals; note that counts are not effectiveness          | Manual (S07)                |
| CAT-11 | Save to workspace, then remove                      | Record appears on Saved records and disappears when removed                        | Manual (S05/S06/S10)        |

## Accessibility and layout checks (Manual, every screen)

| ID    | Check                                                                                   |
| ----- | --------------------------------------------------------------------------------------- |
| UX-01 | Every page has one level-1 heading                                                      |
| UX-02 | All controls reachable and operable with the keyboard; visible focus ring               |
| UX-03 | Form fields have labels; errors are announced (`role="alert"` or `aria-describedby`)    |
| UX-04 | Layout holds at 1440x900 (Figma size); screenshots from `pnpm e2e` match the Figma PNGs |
| UX-05 | Status is never shown by colour alone (badges carry text)                               |
