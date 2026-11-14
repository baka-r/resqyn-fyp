# ADR 0001: UI library

Status: proposed (needs team + supervisor sign-off)

## Context

Web UI is Next.js + React + TypeScript. The reference design is a clean CRM-style dashboard
(sidebar, KPI cards with sparklines, data table, side detail panel). Accessibility target is
WCAG 2.2 AA (keyboard, focus, screen readers), stated in the proposal.

## Options considered

| Option                                  | Fit                                                                                                           | Concern                                                                                                 |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| HeroUI v3                               | Polished defaults, built on React Aria Components + Tailwind v4, CSS animations (no Framer Motion dependency) | Newer major version; verify the license file (sources conflict: Apache 2.0 vs MIT)                      |
| shadcn/ui (Radix or Base UI primitives) | Components copied into our repo, full control, very common for dashboards                                     | More styling work; docs disagree on whether new projects default to Radix or Base UI, check shadcn docs |
| Radix UI directly                       | Maximum control                                                                                               | Most work; we would build the design system ourselves                                                   |

## Recommendation (to confirm)

shadcn/ui + Tailwind v4 for the app shell, tables and forms, with the table built on
TanStack Table and charts on Recharts or visx. Add Motion only for small transitions.
Reason: the CRM reference is dense and table-heavy, and owning the component code makes
chart/table accessibility fixes possible. HeroUI v3 is the alternative if the team prefers
less styling work.

## Next step

Build one screen (disease profile) in both before deciding, or decide in the Sprint 1 meeting.
