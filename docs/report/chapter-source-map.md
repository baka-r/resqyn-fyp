# Report chapter map (Research + Product template, Chapters 1 to 7.4.2)

This is a checklist, not report text. It lists what each section of the FYP template asks for and
which of your own files already hold the material. The wording must be written by the team, in your
own words, because the university checks submissions for AI-generated text.

Source key: **P** = Resqyn proposal slides (root PDF), **U** = `UMT_Research_Platform_FYP_I_Proposal.pdf`
(longer reference proposal), **B** = `docs/report/product-backlog.csv`, **S** = Sprint 1 draft,
**A** = `docs/architecture.md`, **D** = `db/migrations`, **F** = Figma file.
Owner and status columns are for your team to fill in.

## Chapter 1: Introduction

| Section                                                        | What it needs                                               | Source                | Owner | Done |
| -------------------------------------------------------------- | ----------------------------------------------------------- | --------------------- | ----- | ---- |
| 1.1 Domain categories                                          | Tick the categories that apply (web, AI/ML, data analytics) | P slide 3             |       |      |
| 1.2 Problem overview                                           | The problem in your own words, why it is worth a project    | P slide 4, U §1.2     |       |      |
| 1.3 Research questions                                         | RQ1 to RQ3                                                  | P slide 11, U §2.3    |       |      |
| 1.4 Research objectives                                        | Measurable objectives                                       | U §2.2 (O1-O6)        |       |      |
| 1.5 Scope                                                      | Pilot limits and exclusions                                 | U §4                  |       |      |
| 1.6 Methodology (data collection, analysis, development)       | How data is collected, analysed, and the Scrum method       | U §9, Scrum PDF       |       |      |
| 1.7 Significance and 1.8 target users                          | Who benefits and why                                        | P slide 8, U §1.3-1.4 |       |      |
| 1.9 AI features and 1.10 architecture                          | At least three AI features, the architecture                | P slides 10, 12; A    |       |      |
| 1.11 Technologies and 1.12 cloud platform                      | Stack and hosting                                           | P slides 13-14        |       |      |
| 1.13 Business case (users, value, competitors, sustainability) | Four short parts                                            | P slides 7, 15        |       |      |
| 1.14 Ethics, 1.15 privacy, 1.16 IP, 1.17 AI usage, 1.18 legal  | Each template question answered for Resqyn                  | P slides 16-20        |       |      |
| 1.19 Project deliverables                                      | What you will hand over in FYP-I and FYP-II                 | U §12.2               |       |      |

## Chapter 2: Background and Chapter 3: Literature review

| Section          | What it needs                                                | Source                                     | Owner | Done |
| ---------------- | ------------------------------------------------------------ | ------------------------------------------ | ----- | ---- |
| 2 Background     | Concepts the reader needs (evidence types, identifiers, RAG) | U §1.1, §3 and its references              |       |      |
| 3 Literature     | Related work with citations you have actually read           | U references [1]-[11]; add papers you read |       |      |
| 3.1 Gap analysis | What existing tools do and do not do, without overclaiming   | P slide 7, U §3 (comparison table)         |       |      |

Read each cited source before using it. The reference proposal lists sources but does not replace reading them.

## Chapter 4: Proposed methodology

| Section                         | What it needs                    | Source            | Owner | Done |
| ------------------------------- | -------------------------------- | ----------------- | ----- | ---- |
| 4.1 Suggested approach          | The approach and why             | U §9, §7          |       |      |
| 4.2 Workflow of the system      | A workflow diagram you draw      | A, Figma workflow |       |      |
| 4.3 Algorithms and architecture | Retrieval, answering, validation | U §9.2, A         |       |      |

## Chapter 5: Domain analysis

| Section                               | What it needs                                     | Source                | Owner | Done |
| ------------------------------------- | ------------------------------------------------- | --------------------- | ----- | ---- |
| 5.1 Customer, 5.2 stakeholders        | List with roles (supervisor is the product owner) | Scrum PDF, team roles |       |      |
| 5.3 Affected groups                   | Social or economic impact                         | P slide 16            |       |      |
| 5.4 Dependencies and external systems | Europe PMC, ClinicalTrials.gov, hosting, models   | P slides 5, 18, 20    |       |      |
| 5.5 Related projects and comparison   | Feature comparison table                          | U §3, P slide 7       |       |      |
| 5.6 Context diagram, 5.7 DFD level 0  | Two diagrams you draw                             | A                     |       |      |

## Chapter 6: Requirements analysis

| Section                     | What it needs                                                            | Source                    | Owner | Done |
| --------------------------- | ------------------------------------------------------------------------ | ------------------------- | ----- | ---- |
| 6.1 Actors                  | Researcher, administrator, external sources, AI service                  | U §1.3, FR table          |       |      |
| 6.2 Product backlog         | The template replaces the sample "Course Catalog" tables with your epics | B (83 stories, Jira keys) |       |      |
| 6.2.x per-epic tables       | One table per epic: ID, story, priority, points, release                 | B grouped by epic         |       |      |
| Non-functional requirements | NFR01 to NFR07 as stories                                                | U §6.2, epic SCRUM-17     |       |      |

Pilot counts to quote exactly as Jira shows them: 13 epics, 83 stories. Check the totals again right before you submit.

## Chapter 7: Sprint 1 (up to 7.4.2)

| Section                         | What it needs                             | Source            | Owner | Done |
| ------------------------------- | ----------------------------------------- | ----------------- | ----- | ---- |
| 7.1 Jira, 7.2 Slack, 7.3 GitHub | Links and how each is used                | README            |       |      |
| 7.4 Sprint goal                 | The goal agreed at the planning meeting   | Meeting, S        |       |      |
| 7.4.1 Planning meeting minutes  | Written by the team from the real meeting | Meeting (not S)   |       |      |
| 7.4.2 Sprint backlog            | Stories, tasks, owners, estimates         | Jira, S section 5 |       |      |

## Before you submit

- [ ] Every section written by the team in its own words; no pasted template text through AI tools
- [ ] Figures (context diagram, DFD, workflow, ERD later) drawn by the team
- [ ] Every citation is a source you opened
- [ ] Numbers match Jira at the time of submission
- [ ] AI assistance used in development disclosed as the university requires
