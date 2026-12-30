# Redesign v2: screen map

Each screen has an `.svg` (exact sizes, colours and text) and a `.png` (preview).
The same screens are in the Figma file `resqyn-fyp`, as frames prefixed `v2`.
The older frames there are the previous design and are kept for comparison.

69 desktop and tablet screens (1440×900, tablet 834×1112) and 39 mobile screens (390×844).

| Screen                                        | Files start with | Route                           |
| --------------------------------------------- | ---------------- | ------------------------------- |
| S00 Design system, sidebar states             | `s00-`           | shared                          |
| S01 Sign in                                   | `s01-`           | `/sign-in`                      |
| S02 Register, forgot password                 | `s02-`           | `/register`, `/forgot-password` |
| S03 Discover                                  | `s03-`           | `/discover`                     |
| S04 Disease profile                           | `s04-`           | `/discover/[slug]`              |
| S05 Publications                              | `s05-`           | `/publications`                 |
| S06 Clinical studies                          | `s06-`           | `/studies`                      |
| S07 Dashboard                                 | `s07-`           | `/dashboard`                    |
| S08 Ask Resqyn                                | `s08-`           | `/ask`                          |
| S09 Ask limits                                | `s09-`           | `/ask/limits`                   |
| S10 Saved records                             | `s10-`           | `/workspace`                    |
| S11 Ingestion runs                            | `s11-`           | `/admin/ingestion-runs`         |
| S12 Link review                               | `s12-`           | `/admin/link-review`            |
| S13 Account settings                          | `s13-`           | `/account`                      |
| S14 Datasets                                  | `s14-`           | `/admin/datasets`               |
| S15 Overview                                  | `s15-`           | `/overview` (new page)          |
| S16 Session, offline, stale and access states | `s16-`           | shared                          |

## Auth photos

`assets/auth-signin.jpg`, `auth-register.jpg` and `auth-forgot.jpg` (1024×1440).
They were generated with Codex CLI's image tool and show no real, identifiable people.
The left brand panel puts a charcoal gradient over the photo. Opacity from top to bottom:
0.66, 0.12 (at 22%), 0.40 (at 45%), 0.84 (at 60%), 0.96. Keep it, so the white text stays readable.

## Rules for building these

- Colours are the tokens already in `apps/web/src/app/globals.css`.
- Text is at least 12px and corner radius at most 12px.
- Names and numbers in the screens are sample values. Show real data only.
- If a control or figure has no backing endpoint, leave it out and note it. No dead buttons.
- The sidebar has grouped, permission-aware items: 248px expanded, 72px icon rail with flyouts.
  Mobile uses a bottom bar and a drawer.
