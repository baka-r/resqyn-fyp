# Import validation rules (PB-15)

Implemented in `workers/src/validation/`. Codes are stable and stored in `import_run_error.error_code`. A record can have several errors; each one is one `import_run_error` row with the raw source record in `raw_payload`.

## Outcome of an invalid record

| Record has                      | Stored as                                                                                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| a title and a source record id  | `import_run_error` rows plus a `rejected` publication/study row (title and `*_source_record` provenance only, no identifiers, authors, text or disease link) |
| no title or no source record id | `import_run_error` rows only                                                                                                                                 |

Invalid records are never `published`. If a record that is already `published` arrives again in an invalid version, the earlier valid version stays published and the new version is only reported. Valid records are stored as `validated`, and set to `published` in the same transaction after all their rows are written. `import_run.records_fetched = records_valid + records_invalid`; unchanged re-imports of valid records count as valid.

## Common

| Code                       | Field            | Rule                                                                       | Example                        |
| -------------------------- | ---------------- | -------------------------------------------------------------------------- | ------------------------------ |
| `SOURCE_RECORD_ID_MISSING` | `sourceRecordId` | The source gave no record id (Europe PMC `id`, ClinicalTrials.gov `nctId`) | Europe PMC result without `id` |

## Publications (Europe PMC)

| Code                 | Field               | Rule                                                                     | Example                        |
| -------------------- | ------------------- | ------------------------------------------------------------------------ | ------------------------------ |
| `PUB_TITLE_MISSING`  | `title`             | Title is present after markup is removed                                 | `title` absent or `"<i> </i>"` |
| `PUB_PMID_INVALID`   | `identifiers.pmid`  | When given: digits only, 1 to 8 digits (`^\d{1,8}$`)                     | `123456789`                    |
| `PUB_PMCID_INVALID`  | `identifiers.pmcid` | When given: `^PMC\d+$`                                                   | `PMCabc`                       |
| `PUB_DOI_INVALID`    | `identifiers.doi`   | When given: `^10\.\d{4,9}/\S+$`                                          | `doi:10.1/x`                   |
| `PUB_NO_IDENTIFIER`  | `identifiers`       | At least one of PMID, PMCID, DOI (the Europe PMC id alone is not enough) | preprint without DOI           |
| `PUB_DATE_INVALID`   | `publicationDate`   | When given: a real calendar date as `YYYY`, `YYYY-MM` or `YYYY-MM-DD`    | `2024-02-31`                   |
| `PUB_DATE_IN_FUTURE` | `publicationDate`   | Not after today (run date)                                               | `2999-01-01`                   |

A missing publication date is allowed (stored as null). Date precision is `day`, `month` or `year` as reported (`firstPublicationDate`, else journal year/month, else `pubYear`).

## Studies (ClinicalTrials.gov)

| Code                            | Field                         | Rule                                                                                                                                                                  | Example                                  |
| ------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `STUDY_NCT_INVALID`             | `nctId`                       | `^NCT\d{8}$`                                                                                                                                                          | `NCT123`                                 |
| `STUDY_TITLE_MISSING`           | `title`                       | `briefTitle`, else `officialTitle`, is present                                                                                                                        | both absent                              |
| `STUDY_PHASE_UNKNOWN_VALUE`     | `phase`                       | One of the `lookup_study_phase` codes. Arrays map as `[PHASE1,PHASE2]` to `PHASE1_PHASE2`, `[PHASE2,PHASE3]` to `PHASE2_PHASE3`; any other combination is not guessed | `["PHASE5"]`, `["PHASE1","PHASE3"]`      |
| `STUDY_STATUS_UNKNOWN_VALUE`    | `status`                      | A status of the ClinicalTrials.gov v2 enumeration                                                                                                                     | `DONE`                                   |
| `STUDY_TYPE_UNKNOWN_VALUE`      | `studyType`                   | `INTERVENTIONAL`, `OBSERVATIONAL`, `EXPANDED_ACCESS` or `UNKNOWN`                                                                                                     | `WEIRD`                                  |
| `STUDY_DATE_INVALID`            | `startDate`, `completionDate` | When given: a real date as `YYYY`, `YYYY-MM` or `YYYY-MM-DD`                                                                                                          | `2024-13`                                |
| `STUDY_COMPLETION_BEFORE_START` | `completionDate`              | Completion is not before start (compared on the normalised dates)                                                                                                     | start `2022-05-01`, completion `2021-01` |

## Missing is not the same as not applicable

| Source value                          | Stored as                        | Meaning                                  |
| ------------------------------------- | -------------------------------- | ---------------------------------------- |
| `phases: ["NA"]`                      | phase `NA`                       | Not applicable (a real value)            |
| `phases` missing or `[]`              | phase `UNKNOWN`                  | Not reported                             |
| `overallStatus: "UNKNOWN"` or missing | status `UNKNOWN`                 | Kept as unknown, never read as completed |
| start/completion date missing         | `NULL` date and `NULL` precision | Not reported                             |

Expanded-access statuses `AVAILABLE`, `NO_LONGER_AVAILABLE`, `APPROVED_FOR_MARKETING` (and `TEMPORARILY_NOT_AVAILABLE`) are valid source values that `lookup_study_status` does not contain yet. They are stored as `UNKNOWN` until a migration adds them; the importer logs a warning for each.

## Disease links

| Evidence                                                                                                                                                    | Link status    | `mapping_basis`                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------- |
| Disease name or reviewed synonym as a whole phrase in the publication title, or in a study title or any condition (case, apostrophe and hyphen insensitive) | `approved`     | `Exact name or reviewed synonym "<phrase>" found in title` (or `in condition "<text>"`) |
| Anything else the search matched (abstract, MeSH, keywords, full text)                                                                                      | `needs_review` | `Matched by search query only (not in title); needs review`                             |

A link with `reviewed_by` set (a person reviewed it) is never changed by a re-import.
