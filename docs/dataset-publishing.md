# Validated dataset publishing (PB-20, PB-21)

Importers and reviewers write the **working tables** (`publication`, `study`, their disease links).
Researchers never read them. They read the **snapshot** of the current `dataset_version`.

```
import ──> validated or rejected ──┐
                                   ├──> publish_dataset() ──> published_* rows of version N ──> researchers
link review ──> approved links ────┘
```

## Eligibility

A record enters a version only when it passed validation, has an identifier and a source record, and
has at least one **approved** link to a pilot disease. Pending and rejected links never qualify. The
rule is defined once, in the views `eligible_publication_link` and `eligible_study_link`.

## States

| Object | State                      | Meaning                                                        |
| ------ | -------------------------- | -------------------------------------------------------------- |
| Record | `validated`                | Passed validation; new or changed since the current version    |
| Record | `published`                | In the current version exactly as stored                       |
| Record | `rejected`                 | Failed validation; never eligible                              |
| Link   | `proposed`, `needs_review` | Waiting for an administrator                                   |
| Link   | `approved`, `rejected`     | Decided; can be reversed, and takes effect in the next version |

## Guarantees

- One transaction: either the whole version becomes current or nothing changes.
- One version at a time: publishing takes an advisory lock that importers and reviewers hold shared,
  so a snapshot never contains half a record.
- Snapshot rows cannot be updated (trigger). A correction is a new version.
- Publishing with no difference is refused.
- A request that names an older version is refused.

## Publishing

From the **Datasets** admin screen (it lists what would be added, changed and removed), or from the
command line: `docker compose --profile tools run --rm publish "note"`
(`deploy/vps/deploy.sh publish` on the server). Imports publish nothing by themselves.

## Upgrade from Sprint 1

The migration puts every record researchers could already see into version v1. Records without an
approved link stay `validated` and wait. Rolling back restores the Sprint 1 behaviour and keeps all
records. Tested on a copy of real Sprint 1 data:
`docs/sprints/sprint-2/evidence/upgrade-from-sprint1-data.txt`.

## Entity relationships

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#ffffff', 'primaryBorderColor': '#000000', 'primaryTextColor': '#000000', 'lineColor': '#000000', 'tertiaryColor': '#ffffff', 'background': '#ffffff', 'attributeBackgroundColorOdd': '#ffffff', 'attributeBackgroundColorEven': '#ffffff'}}}%%
erDiagram
  dataset_version ||--o{ published_publication : contains
  dataset_version ||--o{ published_study : contains
  published_publication ||--o{ published_publication_link : "linked by"
  published_study ||--o{ published_study_link : "linked by"
  disease ||--o{ published_publication_link : "has"
  disease ||--o{ published_study_link : "has"
  publication ||--o{ published_publication : "copied as"
  study ||--o{ published_study : "copied as"
  app_user |o--o{ dataset_version : "published by"

  dataset_version {
    uuid id PK
    text version_label UK
    int version_number UK
    bool is_current "only one true"
    int publication_count
    int study_count
    int link_count
  }
  published_publication {
    uuid dataset_version_id PK,FK
    uuid publication_id PK,FK
    text title
    text abstract "null when not supplied"
    jsonb identifiers
    text source_code
    text source_record_id
    timestamptz retrieved_at
  }
  published_study {
    uuid dataset_version_id PK,FK
    uuid study_id PK,FK
    text nct_id
    text phase "NA when not applicable"
    text phase_reported
    text status
    date start_on
    text start_precision
  }
  published_publication_link {
    uuid dataset_version_id PK,FK
    uuid disease_id PK,FK
    uuid publication_id PK,FK
    text mapping_basis
  }
  published_study_link {
    uuid dataset_version_id PK,FK
    uuid disease_id PK,FK
    uuid study_id PK,FK
    text mapping_basis
  }
```

All columns: [data-dictionary.md](data-dictionary.md).
