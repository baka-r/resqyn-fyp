# ADR 0001: UI library

Status: accepted for Sprint 1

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

## Decision

shadcn/ui conventions on Radix primitives with Tailwind v4: components are plain files in
`apps/web/src/components/ui` (class-variance-authority for variants, `tailwind-merge` for class
merging), icons from `lucide-react`, Inter loaded through `@fontsource-variable/inter` so builds
and the running app need no external font request. Radix is used where the primitive does real
accessibility work (tabs, dropdown menu, popover); simple elements (button, card, badge, table,
input) are plain styled HTML.

The Figma design tokens in `globals.css` are the single source of truth for colour, spacing and
radius. Charts in Sprint 1 are a few bars, progress bars and sparklines, so they are plain SVG/CSS
and no chart library is added; revisit if Sprint 2+ needs interactive charts (Recharts or visx).
TanStack Table is not needed yet: the tables are server-paginated lists.

## Consequences

- We own and maintain the component code, which makes accessibility fixes possible.
- HeroUI v3 stays the alternative if the team later prefers less styling work.
