# Sprint 3 test cases

Derived from the Sprint 3 decision tables (T1 to T5): every rule has at least one case.

- **API** cases: `apps/api/test/evidence.int.spec.ts`, run with `pnpm test:integration`.
- **E2E** cases: `e2e/tests/sprint3.spec.ts`, run with `pnpm e2e`.
- **SEL** cases: `e2e/selenium/journeys.test.mjs`, run with `pnpm test:selenium`.
- Accessibility and layouts: `e2e/tests/accessibility.spec.ts`, part of `pnpm e2e`.

Results of the final run are in [evidence/final/](evidence/final/).

## Decision-table coverage

| Rule              | Condition and outcome                                            | Cases                                   |
| ----------------- | ---------------------------------------------------------------- | --------------------------------------- |
| T1 R1 (PB-19)     | Invalid type or identifier: refused                              | S3-TC-10                                |
| T1 R2             | No eligible published record: unavailable                        | S3-TC-02, 11                            |
| T1 R3             | No source link: identifiers and missing labels, link unavailable | S3-TC-12                                |
| T1 R4             | Identifiers and original link shown                              | S3-TC-13, 14                            |
| T2 R1 (PB-25)     | Invalid filter or page: refused                                  | S3-TC-20, 21, 22; S3-E2E-02, 08; SEL-05 |
| T2 R2             | Query fails: an error, not an empty list                         | S3-TC-60                                |
| T2 R3             | No matches: empty with a count of zero                           | S3-TC-23; S3-E2E-08                     |
| T2 R4             | Matching page, consistent total, same disease and version        | S3-TC-24 to 27; S3-E2E-01, 03           |
| T3 R1 (PB-26)     | Coverage request fails                                           | S3-TC-60                                |
| T3 R2             | Topic not in the pilot                                           | S3-TC-30; SEL-01                        |
| T3 R3             | No published dataset                                             | S3-TC-01                                |
| T3 R4             | No linked evidence: version and coverage, labelled               | S3-TC-31                                |
| T3 R5             | Version, counts and labels                                       | S3-TC-32, 33; S3-E2E-09; SEL-02         |
| T4 R1 (PB-27, 28) | Request error                                                    | S3-TC-60                                |
| T4 R2             | Empty list                                                       | S3-TC-40                                |
| T4 R3             | List with identifiers                                            | S3-TC-41; SEL-03                        |
| T4 R4             | Detail unavailable                                               | S3-TC-42                                |
| T4 R5             | No permitted abstract: metadata stays                            | S3-TC-43; S3-E2E-05                     |
| T4 R6             | Metadata and abstract                                            | S3-TC-44; S3-E2E-04                     |
| T5 R1 (PB-30, 31) | Request error                                                    | S3-TC-60                                |
| T5 R2             | Empty list                                                       | S3-TC-50                                |
| T5 R3             | List with NCT ID, title, source                                  | S3-TC-51                                |
| T5 R4             | Detail unavailable                                               | S3-TC-52                                |
| T5 R5             | Field not applicable                                             | S3-TC-53; S3-E2E-06                     |
| T5 R6             | Field not reported                                               | S3-TC-53; SEL-04                        |
| T5 R7             | As reported, date precision kept                                 | S3-TC-54                                |

"Original source" is offered only when the source supplied a link, and a missing part of a date is
never filled in.

## Browser journeys

| ID        | Story     | Journey                                                   |
| --------- | --------- | --------------------------------------------------------- |
| S3-E2E-01 | PB-25     | Filter publications, clear the filters                    |
| S3-E2E-02 | PB-25     | End year before start year is not accepted                |
| S3-E2E-03 | PB-25     | Paging keeps the filters and never repeats a record       |
| S3-E2E-04 | PB-28     | Identifiers, source, abstract availability                |
| S3-E2E-05 | PB-28     | Title-only record says the abstract is unavailable        |
| S3-E2E-06 | PB-30, 31 | Study filters, not-applicable phase, identifiers          |
| S3-E2E-07 | PB-27, 30 | Switching record type keeps the disease                   |
| S3-E2E-08 | PB-25, 26 | Invalid, empty, unavailable and not-in-pilot are distinct |
| S3-E2E-09 | PB-26     | Coverage lists sources, dates and missing fields          |
| S3-E2E-10 | PB-25     | Export holds the filtered list                            |

## Selenium journeys

| ID     | Story             | Journey                                                            |
| ------ | ----------------- | ------------------------------------------------------------------ |
| SEL-01 | PB-23             | A synonym finds its disease; an unknown name is "not in the pilot" |
| SEL-02 | PB-24, 26         | A profile shows coverage with sources                              |
| SEL-03 | PB-25, 27, 28, 19 | Filter publications and open the original source                   |
| SEL-04 | PB-30, 31         | A study shows its NCT ID and labelled fields                       |
| SEL-05 | PB-25             | An unusable page number is reported, not shown as empty            |
| SEL-06 | PB-12             | A researcher is refused on the admin pages                         |
| SEL-07 | PB-17             | Run history opens a run with its counts                            |
| SEL-08 | PB-20, 21         | Review queue and dataset history                                   |

## Known limitations

- **Colour contrast:** the accessibility check reports serious `color-contrast` findings on every
  screen (`evidence/axe-report.json`). They come from the Figma colour tokens (mainly secondary
  text), which were not changed without a design decision. Every other rule passes.
- Accessibility was checked automatically and by keyboard journeys, not with a screen reader.
- Phone and tablet layouts have no Figma frames to compare against.
- Browser journeys change local data: each run publishes new dataset versions.
