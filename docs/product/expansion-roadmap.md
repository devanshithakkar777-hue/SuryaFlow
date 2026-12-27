# Expansion roadmap

Baseline: `main` at `83ffc4d`, 27 December 2026 (India time). Submission is due on 27 December, with 28 December
as the buffer. What exists today is in [capability-inventory.md](capability-inventory.md); choices and their
approval status are in [architecture-decisions.md](architecture-decisions.md).

This file is updated at the end of every phase.

## Phase status

| Phase | Name | Status | Validation |
| --- | --- | --- | --- |
| 0 | Product capability audit | Written, awaiting review | Documentation only; checks rerun on `83ffc4d` |
| 1 | Operational correctness and workflow fixes | In progress on `claude/project-thread-yu7ql3` | Not reviewed yet |
| 2 | Design system and application shell | Built on `feature/product-experience`, waits for review | [Design system](design-system.md#checks) |
| 3 | Operations dashboard | Built on `feature/product-experience`, waits for review | [Overview](overview.md) |
| 4 | Customer and installation workspace | Built on `feature/product-experience`, waits for review | [Customers](customers.md) |
| 5 | Subsidy application management | Brief received, waits for 1 and 2 | |
| 6 to 14 | Document intelligence, field, tasks, communication, notifications, monitoring, copilot, analytics, evaluation | Not started; each waits for its own brief | |
| 15 | Production readiness and deployment | Not started; needs approval to deploy | |
| 16 | Submission documents and demonstration | Not started | |

Phases 15 and 16 are the last two numbers but hold required deliverables. The recommendation is to do them as
soon as Phase 1 is merged and the 12 timed cases are saved, and to redeploy after later phases.

## Priorities

### P0: essential for a working, trustworthy assessment

| Item | Module | State today | Needs |
| --- | --- | --- | --- |
| Five workflow gaps | 7, 8, 10, 11, 12 | In progress | Migration, review by Devanshi |
| 11 remaining timed cases and committed result files | 19 | 1 of 12 reported saved | Devanshi |
| First deployment on Render, checked end to end | 20 | Configuration only | Phase 1, approval |
| One-page note with measured results | 16 of the phase list | Draft in `docs/engineering-note.md` | Benchmark results |
| AI chat history, checked for keys and private details | 16 of the phase list | Not in the repository | Devanshi's export |
| One committed browser test of the demo path | 21 | Scripts exist outside the repository | Phase 1 |

### P1: strengthens the product, uses data that already exists

| Item | Module | Database change |
| --- | --- | --- |
| Design system, grouped navigation, account menu | 3, 22 | None |
| Overview that names the reason, the person and the next action | 4 | None beyond Phase 1, or a view for rejected documents |
| Upcoming field work and the member's own cases | 4, 12 | None |
| Customer page with documents, tasks, issues and activity | 5, 15 | None for reading existing records |
| Application page that starts with the next step | 7 | None |
| Document queue with filters and paging | 8, 16 | None |
| Technician screen with large buttons and the right photo type | 11 | None |
| Contact log typed by staff | 13 | New table |

### P2: differentiating, if time permits

| Item | Module | Database change |
| --- | --- | --- |
| Combined search and sorting | 16 | A view, possibly an index |
| Role change, password reset, company settings | 1, 17 | One function for settings |
| Task priority and comments | 12 | Column and table |
| Visit date and checklist for field tasks | 6, 11 | Columns and table |
| Notification centre calculated from existing records | 14 | None at first; a table for read state |
| Time spent per stage | 18 | None; a view helps |
| Gujarati and Hindi message templates | 13 | None. Built; Devanshi checked the wording |
| AI reply drafts with their own evaluation | 13, 19 | New table. Needs a change to ADR-011 |
| AI usage cap, Content-Security-Policy | 9, 20 | A counter for the cap |

### Future: beyond this assessment

- Sending by WhatsApp, SMS or email.
- Official portal integration, only if an authorised interface exists. Portal passwords and OTPs are never stored.
- Offline technician use.
- Customer login.
- Prediction of delays from past cases.
- Excel import, inventory, finance, RESCO projects and other states.
- Separate installation records, if one site ever needs several subsidy applications.
- Retention and deletion of identity documents, needed before real customer data.

## Dependencies

```mermaid
flowchart LR
  P1[1 Workflow fixes] --> P3[3 Dashboard]
  P1 --> P5[5 Applications]
  P2[2 Design system] --> P3
  P2 --> P5
  P3 --> P4[4 Customer workspace]
  T[12 timed cases saved] --> F[Change the frozen screens]
  F --> P6[6 Document intelligence]
  P1 --> D[15 Deployment]
  T --> R[Results and one-page note]
  D --> S[16 Submission]
  R --> S
  P5 --> P8[8 Tasks]
  P8 --> P7[7 Field operations]
  P4 --> P9[9 Contact log]
  P8 --> P10[10 Action centre]
  P9 --> P10
  P10 --> P11[11 Monitoring]
  P11 --> P12[12 Copilot]
  P5 --> P13[13 Analytics]
  T --> P14[14 Evaluation reports]
```

### What can run in parallel

| Work | Beside | Condition |
| --- | --- | --- |
| Timed cases | Everything on a branch | Devanshi's running copy stays at `83ffc4d` until all 12 are saved |
| Phase 2 tokens, shell and shared components | Phase 1 | Phase 1 owns the pages and modules, Phase 2 owns `globals.css` and `src/components` |
| Phase 3 | Phase 5 | Only after 1 and 2. The dashboard and the application page share attention reasons, so one side owns that file |
| Deployment preparation | Phases 2 to 5 | Deploying itself needs approval |

Not in parallel: two phases that each add a migration to the same function or view, and anything that changes the
prompt or checks during the timed round.

### What needs a database or workflow change

| Feature | Change | Workflow rule affected |
| --- | --- | --- |
| Phase 1 fixes | Views and functions replaced; one function added | Stage recording, closure, verification |
| Contact log | New append-only table | None |
| Task priority, comments | Column, table | Order of work |
| Visit date, checklist | Columns, table | What "done" means for a field task |
| Loan disbursement date | Column | Official installation limit for loan cases |
| Notification read state | Table | None |
| AI drafts | Table | A person must approve each draft |

Each one ships as a new migration, an update file for the SQL editor and an entry in `required-updates.ts`.

## Do not rebuild

- Row-level security, `(org_id, id)` references and function-only writes.
- Append-only history.
- Versioned scheme rules with frozen published versions.
- The extraction pipeline and the separation of AI values from human decisions.
- `record_stage()`. Extend it by migration, with a test for each new rule.
- The benchmark method.
- The document storage and link model.

## Risks

| Risk | Response |
| --- | --- |
| Nothing deployed when the submission is due | Deploy after Phase 1, before widening the product |
| Several phases on stacked branches conflict | One owner per file group; each branch starts from the one before it |
| New SQL run with old code breaks the overview | Start the new code first, then run the SQL. The app names a missing file |
| A visual change alters the timed cases | Nothing reaches the running copy before 12 of 12 |
| Breadth that cannot be explained in the live call | Each phase ends with a short walkthrough of what changed |
| Figures read as real-world performance | Sample size and limits beside every number |

## Deferred

| Item | Why |
| --- | --- |
| AI-written customer messages | ADR-011 keeps the template for now |
| Board view of the pipeline | The stage list answers the same question in less space |
| Extraction baseline commit `f318fba` | Goes to `main` only after the timed cases |
