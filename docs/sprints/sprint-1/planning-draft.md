# Sprint 1 planning meeting: preparation draft

This is a working aid for the meeting with the supervisor. It is NOT the meeting minutes.
The minutes (Chapter 7.4.1) must be written by the team from what is actually decided.
Cells marked TBD are for the team to fill in during or after the meeting.

## 1. Meeting details (fill in)

| Item                           | Value                                                                                                                            |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Project                        | Resqyn                                                                                                                           |
| Sprint                         | Sprint 1 (Jira sprint id 3, board SCRUM)                                                                                         |
| Planned dates                  | Mon 16 Nov 2026 to Fri 27 Nov 2026 (about 2 weeks)                                                                               |
| Meeting date and time          | TBD                                                                                                                              |
| Facilitated by (Product Owner) | Insha Rafique                                                                                                                    |
| Attendees                      | TBD                                                                                                                              |
| Scrum Master for Sprint 1      | TBD (rotates every sprint)                                                                                                       |
| Team roles                     | Abubakar: manager and full stack; Haroon: full stack; Aiza: QA; Rubab: Figma designer; Insha Rafique: Product Owner (supervisor) |

## 2. Agenda (suggested, about 45 minutes)

1. Confirm sprint length and dates (5 min).
2. Supervisor confirms priorities; team confirms what is possible (10 min).
3. Walk through the candidate stories below and agree the final list (15 min).
4. Agree the sprint goal in one or two sentences (5 min).
5. Review risks and open decisions (5 min).
6. Assign owners for sub-tasks and note who is Scrum Master (5 min).

## 3. Candidate sprint goal (draft, to be agreed)

Lay the data foundation (versioned schema, Europe PMC and ClinicalTrials.gov import with validation), plus registration and the disease catalogue.

Final agreed goal: TBD

## 4. Candidate stories (from the product backlog)

Total: 6 stories, 42 story points. The Scrum guidance asks for items that are architecturally significant, high business value or high risk.

| Jira     | PB    | Story                                                              | Pts | Why it is in the sprint                                    |
| -------- | ----- | ------------------------------------------------------------------ | --- | ---------------------------------------------------------- |
| SCRUM-35 | PB-18 | Versioned PostgreSQL schema for diseases, studies and publications | 8   | Architecturally significant: everything else depends on it |
| SCRUM-30 | PB-13 | Import publication metadata from Europe PMC                        | 8   | High risk: external API terms, paging, rate limits         |
| SCRUM-31 | PB-14 | Import study records from ClinicalTrials.gov                       | 8   | High risk: external API, missing vs non-applicable fields  |
| SCRUM-32 | PB-15 | Validate imported identifiers, dates, types and metadata           | 8   | High value: nothing is published unless validated          |
| SCRUM-26 | PB-09 | Register, sign in and end session                                  | 5   | Architecturally significant: authentication model          |
| SCRUM-39 | PB-22 | Browse the approved disease-topic catalogue                        | 5   | High value: first user-visible research screen             |

Capacity check for the team (TBD): hours available per member, public holidays, exams, other courses.
If the sprint looks too large, candidates to move back to the backlog are discussed with the supervisor: TBD.

## 5. Sprint backlog: tasks by story (Jira sub-tasks)

Owners follow team roles (Abubakar: manager and full stack; Haroon: full stack; Aiza: QA; Rubab: Figma designer). Estimates are still blank for the team to fill in.

| Story | Jira     | Task                                                           | Area               | Owner    | Est. (h) |
| ----- | -------- | -------------------------------------------------------------- | ------------------ | -------- | -------- |
| PB-18 | SCRUM-68 | Design the normalized ERD for core entities                    | db                 | Abubakar | TBD      |
| PB-18 | SCRUM-69 | Write migration for lookup tables and core entity tables       | db                 | Abubakar | TBD      |
| PB-18 | SCRUM-70 | Write migration for identifier, provenance and link tables     | db                 | Abubakar | TBD      |
| PB-18 | SCRUM-71 | Add updated_at triggers, indexes, constraints; data dictionary | db                 | Abubakar | TBD      |
| PB-18 | SCRUM-72 | Test migrations on a clean database and re-run                 | db, testing        | Aiza     | TBD      |
| PB-13 | SCRUM-73 | Register Europe PMC as a source; record terms review           | ingestion, docs    | Haroon   | TBD      |
| PB-13 | SCRUM-74 | Build the Europe PMC client (paging, rate limits, retries)     | ingestion, backend | Haroon   | TBD      |
| PB-13 | SCRUM-75 | Map fields to publication tables with source IDs and date      | ingestion, backend | Haroon   | TBD      |
| PB-13 | SCRUM-76 | Record an import run with query, window and counts             | ingestion, backend | Haroon   | TBD      |
| PB-13 | SCRUM-77 | Unit tests using recorded sample responses                     | ingestion, testing | Aiza     | TBD      |
| PB-14 | SCRUM-78 | Register ClinicalTrials.gov; record API v2 terms review        | ingestion, docs    | Haroon   | TBD      |
| PB-14 | SCRUM-79 | Build the ClinicalTrials.gov client (paging, retries)          | ingestion, backend | Haroon   | TBD      |
| PB-14 | SCRUM-80 | Map study fields to study tables                               | ingestion, backend | Haroon   | TBD      |
| PB-14 | SCRUM-81 | Keep missing and non-applicable fields distinct                | ingestion, backend | Haroon   | TBD      |
| PB-14 | SCRUM-82 | Unit tests using recorded sample responses                     | ingestion, testing | Aiza     | TBD      |
| PB-15 | SCRUM-83 | Define validation rules                                        | ingestion, docs    | Haroon   | TBD      |
| PB-15 | SCRUM-84 | Implement the validator and error codes                        | ingestion, backend | Haroon   | TBD      |
| PB-15 | SCRUM-85 | Store validation errors against the import run                 | ingestion, db      | Abubakar | TBD      |
| PB-15 | SCRUM-86 | Test that invalid records are never published                  | ingestion, testing | Aiza     | TBD      |
| PB-09 | SCRUM-87 | Design the registration and sign-in API contract               | backend, docs      | Abubakar | TBD      |
| PB-09 | SCRUM-88 | Implement registration with validation and hashing             | backend            | Abubakar | TBD      |
| PB-09 | SCRUM-89 | Implement sign-in, session expiry and logout                   | backend            | Abubakar | TBD      |
| PB-09 | SCRUM-90 | Build sign-in and register pages (Figma S01, S02)              | frontend           | Abubakar | TBD      |
| PB-09 | SCRUM-91 | Tests for validation, hashing and session expiry               | backend, testing   | Aiza     | TBD      |
| PB-22 | SCRUM-92 | Agree the pilot disease list and synonyms with the supervisor  | docs               | Abubakar | TBD      |
| PB-22 | SCRUM-93 | Seed the catalogue and synonyms with a repeatable script       | db, backend        | Abubakar | TBD      |
| PB-22 | SCRUM-94 | Implement the catalogue list and search API                    | backend            | Abubakar | TBD      |
| PB-22 | SCRUM-95 | Build the Discover page (Figma S03)                            | frontend           | Haroon   | TBD      |
| PB-22 | SCRUM-96 | Test that agreed names and synonyms return the expected topic  | backend, testing   | Aiza     | TBD      |

| PB-09 | SCRUM-130 | Finalize the Figma sign-in and register screens (S01, S02) with handoff notes | design | Rubab | TBD |
| PB-22 | SCRUM-131 | Finalize the Figma Discover screen (S03) with handoff notes | design | Rubab | TBD |
| PB-09 | SCRUM-132 | Write the decision table and extended test cases for registration and sign-in | testing, docs | Aiza | TBD |
| PB-15 | SCRUM-133 | Write the decision table and test cases for validation outcomes | testing, docs | Aiza | TBD |

Note: PB-22 task SCRUM-92 (agreeing the pilot diseases) blocks SCRUM-93 and SCRUM-96. Ask the supervisor for the list at this meeting.

## 6. Sprint timeline (proposed, following the FYP Scrum guidance)

| Date                      | Activity                                                                        |
| ------------------------- | ------------------------------------------------------------------------------- |
| Mon 16 Nov and Tue 17 Nov | Design days: class diagram and sequence diagrams, reviewed by the Product Owner |
| From Wed 18 Nov           | Development, testing and integration; daily scrum every working day             |
| Mon 23 Nov                | Mid-sprint check: can the goal still be met? Descope if not                     |
| Wed 25 Nov                | Code freeze: everything checked in to GitHub, integrated and tested             |
| Thu 26 Nov                | Demo to the Product Owner; feedback requested                                   |
| Fri 27 Nov                | Sprint review and sprint retrospective meetings                                 |
| Fri 27 Nov (end of day)   | Sprint ends in Jira, right after the review and retrospective                   |

Adjust if the supervisor prefers different days.

## 7. Artifacts this sprint must produce

- Sprint planning minutes (Chapter 7.4.1, written by the team)
- Sprint backlog (Chapter 7.4.2: the table in section 5, completed with owners and estimates)
- Design class diagram and several sequence diagrams
- Decision tables for complex scenarios (for example: validation outcomes, sign-in outcomes)
- Extended test cases, recorded
- Sprint review and retrospective minutes
- Daily scrum log (kept separately and sent to the project office)

## 8. Risks to discuss (from the proposal; add your own)

| Risk                                                 | Idea from the proposal                                                         | Discussed? |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ | ---------- |
| Source API restrictions, limits or outage            | Review terms, keep a permitted snapshot, bounded retries, show retrieval dates | TBD        |
| Ambiguous disease associations                       | Explicit mapping rules; hold uncertain links for review                        | TBD        |
| Scope growth                                         | Prioritise the core workflow; review each addition with the supervisor         | TBD        |
| Private data or secrets exposed                      | Separate user data from evidence; server-side secrets; test authorization      | TBD        |
| Team capacity or availability this sprint            | TBD                                                                            | TBD        |
| Tooling friction (Jira, GitHub, Slack, Figma limits) | TBD                                                                            | TBD        |

## 9. Open decisions to settle with the supervisor

1. Which 3 to 5 diseases are in the pilot, and their synonyms.
2. Authentication approach: Supabase Auth or tokens issued by the NestJS API.
3. UI component library (proposal in docs/adr/0001-ui-library.md).
4. Sprint length (this draft assumes 16 to 27 Nov) and the Scrum Master for Sprint 1.
5. Whether the 33 stories labelled team-added in Jira are accepted. Optional modules (for example therapies drawn from study interventions) are only added with the supervisor's approval.
6. Definition of done for a story (suggestion: code reviewed, tests passing, merged to main, demonstrated).

## 10. After the meeting (checklist)

- [ ] Final stories confirmed; move any changes in Jira
- [ ] Owners and estimates filled in on every sub-task in Jira
- [ ] Sprint goal updated in Jira; sprint started
- [ ] Minutes written by the team and added to Chapter 7.4.1
- [ ] Sprint backlog table added to Chapter 7.4.2
- [ ] Post the outcome in the sprint-1 Slack channel
