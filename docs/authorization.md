# Authorization rules (PB-12)

Every API route is private by default: the global `AuthGuard` requires a valid session and
`RolesGuard` enforces `@Roles(...)`. Roles are read from the database on each request, so removing a
role takes effect immediately. The web app hides admin navigation and shows an access-denied screen,
but that is presentation only; the API decides.

## Outcomes

| Route (under `/api/v1`)                 | Visitor | Researcher | Administrator |
| --------------------------------------- | ------- | ---------- | ------------- |
| `GET /admin/import-runs`                | 401     | 403        | 200           |
| `GET /admin/import-runs/:id/errors`     | 401     | 403        | 200           |
| `POST /admin/imports`                   | 401     | 403        | 202           |
| `GET /admin/links`                      | 401     | 403        | 200           |
| `PATCH /admin/links/:kind/:id`          | 401     | 403        | 204           |
| `GET /admin/datasets`                   | 401     | 403        | 200           |
| `GET /admin/datasets/preview`           | 401     | 403        | 200           |
| `POST /admin/datasets/publish`          | 401     | 403        | 201           |
| Research reads (diseases, publications) | 401     | 200        | 200           |

A forged, expired, signed-out or deactivated session gets 401. A refused request changes nothing and
writes no audit entry. Covered by `apps/api/test/authz.int.spec.ts`, which fails if a handler is
added to the admin controller without a row in its matrix.

## Audit

`audit_log` records `import.start`, `link.review` (with the previous and new state) and
`dataset.publish` (with the version and counts), each with the acting user.
