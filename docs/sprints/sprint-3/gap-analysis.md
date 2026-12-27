# Sprint 3 gap analysis

Starting point: Sprint 1 plus the Sprint 2 work in this change set.

| Story                    | Criterion                                                | Already in Sprint 1                   | Gap found                                                                                                    | Closed by                                                                                |
| ------------------------ | -------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| PB-19 identifiers        | Original identifiers and source links remain inspectable | Identifiers stored and shown as chips | No single source-identity contract; missing identifiers and missing links not labelled                       | `GET /evidence/:type/:id/source`, source record and "unavailable" labels                 |
| PB-25 filtering          | Results agree with stored records                        | Filter controls and list queries      | Unknown or invalid filters were ignored; no year validation or "Clear filters"; an error could read as empty | Strict schemas, year range, Clear filters, separate error, empty and not-in-pilot states |
| PB-26 coverage           | "Not in pilot" distinguished from "does not exist"       | Source counts per disease             | No dataset version, retrieval dates, missing-field counts or outcome states                                  | `GET /diseases/:slug/coverage` and the coverage tab                                      |
| PB-27 publication list   | Title, year, identifier, source visible                  | List with title, year, identifier     | Source not shown per row; a bad selection silently showed another record; no page position                   | Source per row, version carried in links, pager                                          |
| PB-28 publication detail | Identifiers and abstract availability labelled           | Detail panel                          | Unavailable abstract and missing identifiers not stated; disease context not kept                            | Explicit labels, disease context, unavailable state                                      |
| PB-30 study list         | Identifiers, titles, source displayed                    | List with NCT ID and title            | Source not shown per row                                                                                     | Source per row                                                                           |
| PB-31 study detail       | Missing or non-applicable fields labelled                | Detail panel with "Unknown"           | "Not applicable" and "not reported" not distinguished for phase                                              | `NA` for study types without phases, separate labels, date precision kept                |

## Figma

S04 to S06 were compared with the saved reference images (`figma-reference/`, outside the
repository). The Figma file itself could not be opened from the build session (HTTP 403), so it was
**not checked for newer S04 to S06 frames**.

## Deviations from the designs

- Publications and Clinical studies are a record-type switch over two lists, not one mixed list.
- Studies also have disease and year filters.
- The year filter is a From / To popover.
- The source is shown under the identifier in each row.
- "Save topic" and "Save filter" stay disabled: no backlog item asks for them.
- On narrow screens the sidebar becomes a drawer (no mobile frames were in scope).
