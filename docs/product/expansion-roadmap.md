# Expansion roadmap

State of the full version (`claude/project-thread-9zs1nq`) on 27 December 2026. `main` is still at `83ffc4d`.
Submission is due on 27 December, with 28 December as the buffer. The starting point is in
[capability-inventory.md](capability-inventory.md); choices and their approval status are in
[architecture-decisions.md](architecture-decisions.md).

This file is updated at the end of every phase.

## Phase status

"Built" means in the full version and checked on a local copy with synthetic data. Nothing here is confirmed on the
hosted app with a signed-in user yet, and nothing after `83ffc4d` is on `main`.

| Phase | Name | Status | Still missing |
| --- | --- | --- | --- |
| 0 | Product capability audit | Done | |
| 1 | Operational correctness and workflow fixes | Built, approved by Devanshi | |
| 2 | Design system and application shell | Built | |
| 3 | Operations dashboard | Mostly built | Figures for blocked, waiting for documents, scheduled and completed |
| 4 | Customer and installation workspace | Mostly built | Installation date, technician and notes; customer edits in the history |
| 5 | Subsidy application management | Built | |
| 6 | Document intelligence workspace | Built | |
| 7 | Field operations | Built | Office phone number for the technician |
| 8 | Tasks | Built | Automatic tasks for blocked work and stalled cases |
| 9 | Customer communication | Built in English, Hindi and Gujarati | A record of incoming calls |
| 10 | Notifications | Partly built: task events only | Documents, applications and messages; categories |
| 11 | Monitoring | Built | A measured check of the AI summary |
| 12 | Ask SuryaFlow | Built, office staff, read-only | |
| 13 | Management analytics | Mostly built | Message figures and blocked applications |
| 14 | Evaluation | Built; all 12 timed cases saved | |
| 15 | Production readiness and deployment | In progress on a practice copy | Signed-in hosted check, real phone, approval to deploy |
| 16 | Submission documents and demonstration | Documents written | AI chat history, access for the reviewer, the email |

## Priorities

### Before submission

| Item | Needs |
| --- | --- |
| Signed-in check of the practice copy, with real Gemini and a real phone | Devanshi |
| Merge, hosted SQL and deployment | Devanshi's approval for each |
| AI chat history, checked for keys and private details | Devanshi's export |

### Next, if work continues

- Notifications for documents, applications and messages.
- Installation date and technician on the customer page, and a company-wide visit schedule.
- A record of incoming customer calls, and message figures in Analytics.
- Role change, password reset and company settings in the app.
- AI reply drafts with their own evaluation. Needs a change to ADR-011.
- A repeat of the accessibility scan and the test with 1,000 applications on the new screens.

### Future: beyond this assessment

- Sending by WhatsApp, SMS or email.
- Official portal integration, only if an authorised interface exists. Portal passwords and OTPs are never stored.
- Offline technician use.
- Customer login.
- Prediction of delays from past cases.
- Excel import, inventory, finance, RESCO projects and other states.
- Separate installation records, if one site ever needs several subsidy applications.
- Retention and deletion of identity documents, needed before real customer data.

The sections below are the plan as written at `83ffc4d`, kept as a record of how the work was ordered.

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
