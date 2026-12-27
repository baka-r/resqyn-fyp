# API contracts (Sprint 2 and 3)

Base path `/api/v1`. Request schemas are in `packages/shared/src/schemas.ts` and response types in
`packages/shared/src/dto.ts`; both the API and the web app compile against them, so this page is a
summary and those files are the reference. Access rules: [authorization.md](authorization.md).

## Conventions

- Lists take `page` (1 to 100000) and `pageSize` (1 to 100, default 25) and return
  `{ items, total, page, pageSize }`.
- Researcher lists and records add `datasetVersion: { label, publishedAt }`. It is `null` while
  nothing has been published.
- `version=v3` pins a request to the version the visitor is browsing. Once a newer one is published
  the API answers 409 `dataset_version_superseded` instead of mixing versions.
- Evidence list and detail queries are strict: an unknown parameter is refused with 400.

## Errors

| Status | `code`                       | Meaning                                                   |
| ------ | ---------------------------- | --------------------------------------------------------- |
| 400    | (validation issues)          | Invalid parameter or body                                 |
| 401    |                              | No valid session                                          |
| 403    |                              | Signed in without the required role                       |
| 404    | `not_found`                  | No such published record                                  |
| 404    | `not_in_pilot`               | The disease is outside the pilot (not an empty result)    |
| 409    | `dataset_version_superseded` | The requested version is no longer current                |
| 409    | `link_state_changed`         | Another administrator changed the link first              |
| 409    | `nothing_to_publish`         | No difference from the current version                    |
| 409    | `import_already_queued`      | The same source and disease is already waiting or running |
| 503    | `queue_unavailable`          | The import queue cannot be reached                        |

## Researcher reads

| Route                            | Query                                                                                          | Returns                            |
| -------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------- |
| `GET /diseases`                  | `q` (name or reviewed synonym)                                                                 | `DiseaseSummary[]`, `matchedTerm`  |
| `GET /diseases/:slug`            | `version`                                                                                      | `DiseaseProfile`                   |
| `GET /diseases/:slug/coverage`   | `version`                                                                                      | `DiseaseCoverage`                  |
| `GET /publications`              | `q`, `disease`, `version`, `yearFrom`, `yearTo`, `textLevel`, `source`, `page`, `pageSize`     | `EvidencePage<PublicationSummary>` |
| `GET /publications/:id`          | `disease`, `version`                                                                           | `PublicationDetail`                |
| `GET /studies`                   | `q`, `disease`, `version`, `yearFrom`, `yearTo`, `phase`, `status`, `type`, `page`, `pageSize` | `EvidencePage<StudySummary>`       |
| `GET /studies/:id`               | `disease`, `version`                                                                           | `StudyDetail`                      |
| `GET /evidence/:type/:id/source` | `disease`, `version` (`type` is `publication` or `study`)                                      | `SourceIdentity`                   |
| `GET /dashboard/summary`         |                                                                                                | `DashboardSummary`                 |

`DiseaseCoverage.outcome` is one of `not_in_pilot`, `dataset_unavailable`, `no_evidence`,
`available`. A missing field is reported as `not_reported`, `not_applicable` or `unavailable`; these
are never merged, and no identifier, date or abstract is generated for a missing value.

## Administration

| Route                               | Input                                          | Returns                       |
| ----------------------------------- | ---------------------------------------------- | ----------------------------- |
| `GET /admin/import-runs`            | `page`, `pageSize`                             | `Page<ImportRunSummary>`      |
| `GET /admin/import-runs/:id/errors` | `page`, `pageSize`                             | `Page<ImportRunError>`        |
| `POST /admin/imports`               | `{ source, diseaseSlug? }`                     | `{ jobId }` (202)             |
| `GET /admin/links`                  | `status=pending\|reviewed`, `page`, `pageSize` | `LinkReviewPage`              |
| `PATCH /admin/links/:kind/:id`      | `{ decision, expected }`                       | 204                           |
| `GET /admin/datasets`               | `page`, `pageSize`                             | `Page<DatasetVersionSummary>` |
| `GET /admin/datasets/preview`       |                                                | `DatasetPreview`              |
| `POST /admin/datasets/publish`      | `{ note? }`                                    | `DatasetVersionSummary` (201) |

Repeating a link decision returns 204 and adds no audit entry. `expected` is the state the reviewer
saw (default `pending`).
