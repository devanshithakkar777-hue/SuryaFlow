# SuryaFlow master checklist

The single source of truth for what SuryaFlow does, what is proven and what is left. State on 27 December 2026, 16:00 IST.
Checked against the full version with its later fixes, `27e93f3`, before the redesign.

**Target, set by Devanshi on 27 December:** all 332 features complete to submission quality. The number 332 is fixed.
Nothing is removed, merged or left out without Devanshi's approval. Defects are in [defect-register.md](defect-register.md).

**Editor:** the audit thread only. Other threads send evidence for their module; see [redesign-contract.md](redesign-contract.md).
At the start of a session, read this summary and the module you work on, not the whole file.

## Summary

- **The core workflow is built and works on a local copy.** 382 of 382 tests, the build and a 16-step browser walkthrough pass.
- **Almost nothing is fully verified,** because the hosted app and a real phone are hardly checked. On
  27 December all four roles signed in on the practice app, and Gemini read a document there, on the version before the redesign.
- **The benchmark is complete and preserved.** 12 cases, 153.0 seconds saved per pair, one participant.
- **Current milestone:** redesign foundation. **Next:** pages on the new foundation, with the gaps below fixed by each page's owner.

| Module | Fully verified | Existing, not fully verified | Partial | Not started | Blocked on you |
| --- | --- | --- | --- | --- | --- |
| A. Authentication and role-based access | 0 | 12 | 0 | 0 | 0 |
| B. Executive and operational dashboard | 0 | 14 | 0 | 0 | 0 |
| C. Customer management | 0 | 16 | 1 | 0 | 0 |
| D. Solar application lifecycle | 1 | 19 | 0 | 0 | 0 |
| E. Document management | 0 | 17 | 0 | 0 | 0 |
| F. AI document intelligence | 9 | 14 | 1 | 0 | 0 |
| G. Tasks and team | 0 | 17 | 0 | 0 | 0 |
| H. Field operations | 0 | 14 | 0 | 0 | 0 |
| I. Customer communication | 0 | 18 | 0 | 0 | 0 |
| J. Application monitoring | 0 | 15 | 0 | 0 | 0 |
| K. Ask SuryaFlow | 0 | 15 | 0 | 0 | 0 |
| L. Analytics | 0 | 16 | 0 | 0 | 0 |
| M. Activity history and accountability | 0 | 11 | 0 | 0 | 0 |
| N. Settings and administration | 1 | 8 | 0 | 0 | 0 |
| O. Product UI and UX redesign | 0 | 28 | 0 | 0 | 0 |
| P. Engineering quality and security | 8 | 15 | 0 | 0 | 0 |
| Q. Hosted production verification | 4 | 16 | 0 | 0 | 0 |
| R. AI evaluation and assessment evidence | 14 | 1 | 0 | 0 | 0 |
| S. Novixa handover | 1 | 21 | 2 | 1 | 2 |
| **Total: 332** | 38 | 287 | 4 | 1 | 2 |

"Existing, not fully verified" holds three statuses: hosted verification pending, locally tested and implemented. The
count shows breadth, not readiness. Readiness is judged by area:

| Area | Readiness | Why |
| --- | --- | --- |
| Critical submission items | Not ready | AI history, access for Dev, the email and the final release are open |
| Core workflow | Ready locally | Hosted check open |
| AI evaluation | Ready | Measured, saved and disclosed |
| User interface | In progress | The redesign has started; pages follow the foundation |
| Security | Ready locally for a demo | Not ready for real customers: consent, file deletion and a paid Gemini plan are missing |
| Hosted deployment | Practice app runs | Not checked signed in. The real project is not updated |
| Documentation | Written | Must be reconciled after the redesign |

## Statuses

| Status | Meaning |
| --- | --- |
| Not started | Nothing usable exists |
| Partially implemented | Useful, but the note names a missing part |
| Implemented | Built, with no test that proves it, or a check still missing |
| Locally tested | Passes locally. What is missing is named in the note |
| Hosted verification pending | Passes automated or browser tests locally. Nobody has confirmed it signed in on the hosted app |
| Fully verified | Every check that applies has passed, with evidence |
| Blocked | Cannot go on without the person or thing named |
| Deferred | Left out on purpose |

"Not applicable" is used in Part 2 where an item does not fit SuryaFlow. **Phone: Emulated** means a phone-sized window on a
computer, not a phone. **Roles: Tested** means that automated tests tried the wrong roles and companies. A dash means that
nothing was checked. Priorities: P0 is needed for the submission, P1 makes the product clearly stronger, P2 can wait.

## Critical gaps

| No. | Gap | Where | What goes wrong | Priority | Migration |
| --- | --- | --- | --- | --- | --- |
| 1 | The hosted app is checked for sign-in, one AI reading and Ask SuryaFlow only, and on no real phone | Practice app | A fault in sign-in, storage or keys would first show in front of Dev | P0 | No |
| 2 | **Closed locally in `f0b5562`.** The Overview does not say which customers can be updated today | `(office)/overview` | The office still waits for customers to call. The defining morning view is incomplete | P1 | Probably not: a new read query |
| 3 | **Closed locally in `5f85f2b`.** The customer page has no planned installation date, technician or list of messages | `(office)/customers/[customerId]` | Staff open several cases to answer one call | P1 | No |
| 4 | **Closed locally in `d4d37fc`.** The technician sees whom to contact, but no phone number | `src/app/field` | A blocked technician has to look for the number | P1 | No: the office number is stored, and technicians may read it |
| 5 | **Closed locally in `5f85f2b`.** Changes to a customer's contact details are not in the history | Customer history | Nobody sees who changed a number. The change is stored in `audit_log` | P1 | Yes, one that only adds. Devanshi asked for it if it is safe and leaves a record |
| 6 | **Closed locally in `27e93f3`.** The practice project still has demo data without a rejected file, blocked task or saved message | `scripts/demo-data.ts` | Those screens look empty in a demo there | P1 | No. Adding it to the practice project needs Devanshi's yes |
| 7 | **Closed locally in `afc641b`.** Settings does not show whether AI is available | `(office)/settings` | The owner finds out only when a reading fails | P2 | No |
| 8 | **Closed locally in `f0b5562`.** The header search finds applications only | Header | A customer without an application seems to be missing | P1 | No |
| 9 | No backup of the real database, and no way back after `update-20261227.sql` and `update-20261228.sql` | Real Supabase project | A failed update could not be undone | P0 before that step | No |

## The 14 audit points

1. **Verified features.** The benchmark and its results, the absence of a portal connection or exposed keys, and the
   automated checks. Everything else still lacks a hosted check.
2. **Existing but not verified.** Modules A to N, apart from the gaps marked in Part 1. They pass locally.
3. **Missing.** Customer updates on the Overview, planned installation on the customer page, follow-up reminders, AI-worded
   drafts, message figures in Analytics, AI status in Settings, a daily limit on AI readings.
4. **Broken or blocked.** No fault is known in the code. Blocked on Devanshi: the AI history and its cleaning.
5. **Workflow gaps found earlier.** All five are fixed with tests: blocked field tasks alert the office, verified documents
   that stop matching raise a warning, a verification can be reversed, closure by the authority needs proof, and closing an
   application cancels its open tasks. None is confirmed on the hosted app.
6. **Benchmark.** Complete: 6 cases by hand and 6 with AI help. Rows are in the real project, copies in Git. AI alone: 144
   of 144 values. Never reset, reseed or start another case there.
7. **User interface.** The first design system is in place on every page. The premium redesign is at its foundation step.
8. **Security.** Row-level security on all 28 tables; every table, view and function was tried by the wrong callers without
   a leak. Matrix: [role-permissions.md](role-permissions.md). Open points: [security.md](security.md).
9. **Hosting.** The practice app runs `0962e7c` with the database `suryaflow-rehearsal`. Signed-out checks pass. Signed-in
   checks: all four roles, one AI reading and Ask SuryaFlow, reported by Devanshi. The real project is unchanged.
10. **Documentation.** README, technical documents, one-page note and demo script describe the version before the redesign.
11. **Smaller and full release.** Table below. The full version is the base, as Devanshi decided on 27 December.
12. **Order of work.** Foundation; Overview with gap 2; Customers with gaps 3 and 5; Applications; Documents; Monitoring;
    Tasks; the other pages; technician view with gap 4; Settings with gap 7; quality pass; hosted and phone check;
    documents; submission.
13. **Dependencies and risks.** See the next two tables.
14. **Decisions for Devanshi.** See below.

### Smaller and full release

| Point | Smaller release `3b3422a` | Full version `82c3b8d` |
| --- | --- | --- |
| Features | Core workflow, document AI, tasks, evaluation | Also monitoring, analytics, notifications, messages, technician workspace, Ask SuryaFlow, case timeline |
| Missing | All of those, and the final benchmark display | The gaps in this file |
| Database | 1 new migration | 14 new migrations in two files |
| Interface | First redesign | Same design on more pages. Base of the new redesign |
| Security | Company and role tests | Also a sweep of every table, view and function |
| Tests | 94 | 381, and 382 with the later fixes |
| Hosting | Never hosted | Practice app runs, signed-in checks open |
| Benchmark | Same cases, prompt and scoring | Same cases, prompt and scoring |
| Documents | Match it | Match it, until the redesign |
| Known defect | The document preview reloads on each save and can interrupt typing | None known |
| Integration and way back | Low effort. Can go back to `main` | More effort. **No way back once its second SQL file has run** |
| Manual checks left | Hosting, four roles, phone | The same, on more screens |
| Ready to submit | As a fallback | After the redesign and the hosted check |

### Risks and conflicts between workstreams

| Conflict or risk | Smallest safe answer |
| --- | --- |
| The redesign contract was written before the target of 332. It allows one named read query for gaps 2, 3, 4, 7 and 8, and no migration | The coordination thread widens it feature by feature and gives out migration numbers |
| Several open features need a migration (C12, C13, C16, I02, J11, M07, N03, P23), and the practice database is already set up | Write and test them locally, additions only. Running them on a hosted database needs Devanshi's yes |
| The practice app deploys from `claude/project-thread-9zs1nq`, and the redesign is on another branch | Deploy the redesign there only after Devanshi has finished the present check and approved it |
| The hosted check covers the old screens | Repeat the steps in [smoke-test.md](smoke-test.md) on the final version |
| Timed rows are only in the real project, so the practice app shows no time comparison | Decide with the final release. Never copy rows by seeding |
| The period agreed with Dev ended on 26 December, and the redesign adds time | Devanshi tells Dev the new date |

### Decisions for Devanshi

| Decision | Recommendation |
| --- | --- |
| Deploy the redesign to the practice app when it is ready | Yes, after the quality pass |
| Merge, back up, run both SQL files and deploy the real project | Ask again, one by one, after the hosted check |
| Run the new migrations on the practice database, once they are tested locally | Yes, in one file |

### Needs Devanshi

1. Say yes to updating the practice app after the redesign, then repeat the hosted check there.
2. Finish one technician visit with a photo on a real phone.
3. Tell Dev the new date.
4. Export and clean the AI history, and confirm "What I did" in [ai-collaboration.md](ai-collaboration.md).
5. Give Dev access, approve the one-page note, and send the email.
6. Try live-change exercises 1 and 5.

### Entries for Devanshi's review

Nothing below has been changed, merged or taken out of the 332.

| Entries | Question | Recommendation |
| --- | --- | --- |
| B14, C17, J15, L16, P23 | The audit added these five. They are not in the list of 27 December | Keep them: each is real work. P23 holds two separate things |
| B04, G13, J02, L07 | All show overdue tasks from one rule, on four pages | Keep. Each page is checked on its own |
| E06, F04, J04 | Missing documents, missing values and missing-document alerts | Keep. F04 is about values inside a document |
| A07, A08, A09, A11 with P09, P10 | The same protection, seen as a feature and as engineering quality | Keep, with shared evidence |
| F18 to F23 with R04, R05, R06, R09 | The same benchmark results | Keep, with shared evidence |
| B12 | Loading, empty and error states, also asked for in the redesign module | Keep. B12 is the Overview only |
| S24, S26, S27 | Only Devanshi can do these. No code completes them | Keep as Blocked or Not started until done |
| I14 | Fixed templates were chosen first. The target of 332 brings AI-worded drafts back | Built behind the wording check and staff review; not run with real Gemini yet |
| Part 2, items marked Deferred or Not applicable | They are outside the 332. Leaving them out for good needs an approval | Approve for this submission. They stay on the roadmap |

## Part 1. Feature register

Business purpose, place and dependencies are given once per module and apply to each of its features. Every feature has its own row
for the rest. A spreadsheet copy in the project files repeats all 17 fields on each row.

| Column | Values |
| --- | --- |
| Tests | Pass: an automated test covers it. None: no test names it |
| Local | Smoke test: a scripted browser step covers it. Page only: its page was opened in a walkthrough, but no step proves this feature |
| Hosted, Phone, Roles | As in the status table above. Roles: Tested means that wrong roles and companies were tried |
| UI | Review against the new design. Open until the page is redesigned and reviewed |
| Regr. | Pass: still passes in the last full run, 549 tests at `a9b17f1` on 27 December, with types, lint, build, the 16-step walkthrough and smoke 11 of 11. The hosted check in local mode passed 28 of 29 there, because no AI key was set, and 29 of 29 with a stand-in at `96ca57c`. Run by the coordination and release threads, local only |
| Evidence | Test files in `tests/`, and step numbers of `scripts/smoke-test.ts` |
| Hosted | Seen by Devanshi on the practice app at `0962e7c`, before the redesign. The cell names the role or page that was seen |
| Final | Complete only when the status is Fully verified |

### A. Authentication and role-based access

- **Business purpose:** Four kinds of staff share one system, and each must see only what the job needs.
- **Where it is:** `src/modules/identity`, `src/proxy.ts`, database functions, [role-permissions.md](role-permissions.md)
- **Depends on:** Supabase Auth; `SUPABASE_SECRET_KEY` on the server
- **Workstream:** Foundation, H

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A01 | Secure login and logout | P0 | Hosted verification pending | Pass | Smoke test | Sign-in page only | Tested | Emulated | Open | Pass | – | Foundation | `access-rules`; smoke 1,2,11 | Open | An owner can reset a colleague's password in Settings (`afc641b`). No "forgot password" on the sign-in page |
| A02 | Owner dashboard | P0 | Hosted verification pending | Pass | Smoke test | Start page only | Tested | Emulated | Open | Pass | – | Foundation | `overview`; smoke 11; Devanshi's report, 27 Dec 13:05 IST | Open |  |
| A03 | Office administrator workspace | P0 | Hosted verification pending | Pass | Smoke test | Start page only | Tested | Emulated | Open | Pass | – | Foundation | `case-work`; smoke 2 to 5; Devanshi's report, 27 Dec 13:05 IST | Open |  |
| A04 | Application coordinator workspace | P0 | Hosted verification pending | Pass | Smoke test | Coordinator only | Tested | Emulated | Open | Pass | – | Foundation | `case-work`; smoke 6,7; hosted screenshot, 27 Dec 12:59 IST | Open | Sees all applications of the company. "Yours" is a filter |
| A05 | Field technician workspace | P0 | Hosted verification pending | Pass | Smoke test | Start page only | Tested | Emulated | Open | Pass | – | Foundation | `field-work`; smoke 8; Devanshi's report, 27 Dec 13:05 IST | Open |  |
| A06 | Role-based navigation | P0 | Hosted verification pending | None | Smoke test | Coordinator, technician | Tested | Emulated | Open | – | – | Foundation | smoke 1,8; hosted screenshot, 27 Dec 12:59 IST; Devanshi's report, 27 Dec 13:05 IST | Open |  |
| A07 | Server-side permission enforcement | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Open | Pass | – | Foundation | `access-rules`, `access-sweep`; smoke 4,8 | Open |  |
| A08 | Protected routes and APIs | P0 | Hosted verification pending | Pass | Smoke test | Signed out: pass | Tested | Emulated | Open | Pass | – | Foundation | `access-sweep`; smoke 1,8 | Open | Role limits not checked on the hosted app |
| A09 | Organisation-level data isolation | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Open | Pass | – | Foundation | `access-rules`, `access-sweep` | Open |  |
| A10 | Session handling | P0 | Implemented | Pass | Smoke test | Pending | Tested | Emulated | Open | Pass | – | Foundation | `session-security`; smoke 11 | Open | Cookie flags and an expired session are tested. A copied token works for up to an hour after sign-out |
| A11 | Unauthorised access prevention | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Open | Pass | – | A | `access-rules`, `access-sweep`; smoke 1,8 | Open |  |
| A12 | Demo account documentation | P0 | Implemented | None | Read | n/a | n/a | n/a | n/a | n/a | – | Foundation | Read | Open | `README.md`, `docs/setup.md`. A hosted account keeps its first password |

### B. Executive and operational dashboard

- **Business purpose:** In the morning, nobody knows which files are stuck without asking around.
- **Where it is:** `(office)/overview`, `src/modules/overview`
- **Depends on:** Monitoring rules, tasks
- **Workstream:** Foundation

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B01 | Active application count | P0 | Hosted verification pending | Pass | Page only | Coordinator only | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `overview`, `metrics`; hosted screenshot, 27 Dec 12:59 IST | Open |  |
| B02 | Applications requiring attention | P0 | Hosted verification pending | Pass | Page only | Coordinator only | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `overview`, `attention`; hosted screenshot, 27 Dec 12:59 IST | Open |  |
| B03 | Pending document verification | P0 | Hosted verification pending | Pass | Page only | Coordinator only | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `overview`; hosted screenshot, 27 Dec 12:59 IST; `document-counts` | Open |  |
| B04 | Overdue tasks | P0 | Hosted verification pending | Pass | Page only | Coordinator only | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `overview`, `metrics`; hosted screenshot, 27 Dec 12:59 IST | Open |  |
| B05 | Subsidy pipeline visibility | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `overview` | Open | Count per stage. No blocked, scheduled or completed figure |
| B06 | Upcoming activities | P0 | Hosted verification pending | Pass | Page only | Coordinator only | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `overview`; hosted screenshot, 27 Dec 12:59 IST | Open | Visits without a due date were missing; fixed in `2a7a7a9`, which the practice app does not have yet |
| B07 | Critical deadline alerts | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `overview`, `monitoring-rules`; `f0b5562` on `claude/redesign-overview`, reported by the Overview thread | Open | Alerts stand on the Overview. No message outside the app |
| B08 | Recently updated applications | P2 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `overview`; `f0b5562` on `claude/redesign-overview`, reported by the Overview thread | Open | A list of applications by last change |
| B09 | Personal workload view | P1 | Hosted verification pending | Pass | Page only | Coordinator only | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `overview`; hosted screenshot, 27 Dec 12:59 IST | Open |  |
| B10 | Organisation-wide view | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `overview` | Open |  |
| B11 | Clickable actionable metrics | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `metrics` | Open |  |
| B12 | Meaningful loading, empty and error states | P1 | Hosted verification pending | None | Page only | Pending | Tested | Emulated | Redesigned, review open | – | – | Foundation | – | Open |  |
| B13 | Dashboard prioritisation based on urgency | P0 | Hosted verification pending | Pass | Page only | Coordinator only | Tested | Emulated | Redesigned, review open | Pass | – | Foundation | `attention`, `overview`; hosted screenshot, 27 Dec 12:59 IST | Open |  |
| B14 | Customer updates that can be sent today | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | – | Redesigned, review open | Pass | – | Foundation | `overview`; `f0b5562` on `claude/redesign-overview`, reported by the Overview thread | Open | Closes gap 2. **Flag:** Added by the audit from the wish for a morning view, not in the list of 27 December |

### C. Customer management

- **Business purpose:** Customer details live in several Excel sheets and phones.
- **Where it is:** `(office)/customers`, `src/modules/customers`
- **Depends on:** Applications
- **Workstream:** A2

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | Customer registration | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `case-work`; smoke 2 | Open |  |
| C02 | Customer profile | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `customers` | Open |  |
| C03 | Contact details | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `case-view`; smoke 2 | Open |  |
| C04 | Installation address | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `case-work`; smoke 2 | Open | Held on the application |
| C05 | Consumer/electricity connection details | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `case-work`; smoke 2 | Open | Held on the application |
| C06 | DISCOM details | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `case-work`; smoke 2 | Open | Held on the application |
| C07 | Customer search | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `customers`, `case-view` | Open | The header search finds applications only, so a customer without one is found only on this page |
| C08 | Filtering and sorting | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `customers` | Open |  |
| C09 | Customer-to-application relationship | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `customers` | Open |  |
| C10 | Multiple applications where appropriate | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `customers`, `case-work` | Open | One live application per electricity connection |
| C11 | Customer communication history | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `customers`, `messages-access`; browser check at `5f85f2b` | Open | A Messages tab lists every message with who checked it and how it was sent. Incoming calls are I02 |
| C12 | Internal notes | P2 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `customers`, `access-sweep`; browser check at `5f85f2b` | Open | Notes on the customer and on each application. Needs migration `20261228010000` |
| C13 | Customer timeline | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `customers`, `access-sweep`; browser check at `5f85f2b` | Open | Contact changes with old and new value, notes, consent and all application work in one history. Needs migration `20261228010100` |
| C14 | Edit and update customer details | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `case-work` | Open |  |
| C15 | Duplicate prevention or warnings | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `customers` | Open | A warning; staff decide |
| C16 | Customer data privacy | P1 | Partially implemented | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2, then B | `customers`, `access-sweep`, `document-safety`; browser checks at `5f85f2b` and `66cee75` | Open | Consent is recorded per purpose, and an owner can remove a stored file with a reason; both are merged. Open: your decision on deleting a whole customer |
| C17 | Planned installation date and technician | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A2 | `customers`; browser check at `5f85f2b` | Open | From the task of the kind Installation. **Flag:** Added by the audit, not in the list of 27 December |

### D. Solar application lifecycle

- **Business purpose:** Files stop at a stage and nobody sees why.
- **Where it is:** `(office)/applications`, `src/modules/applications`, `record_stage`
- **Depends on:** Scheme rules version, documents
- **Workstream:** A1

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D01 | Application creation | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `case-work`; smoke 2 | Open |  |
| D02 | Unique application identifier | P0 | Hosted verification pending | None | Smoke test | Coordinator only | Tested | Emulated | Redesigned, review open | – | – | A1 | smoke 2; hosted screenshot, 27 Dec 12:59 IST | Open | SF number |
| D03 | Installation details | P1 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `equipment`, `access-sweep`; smoke 2; `db90a06` on `claude/redesign-a1`, reported by the applications thread | Open | Site, size, installed date and equipment (migration `20261228060000`, before the new code). Staff type serial numbers; no register checks them |
| D04 | System capacity | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `case-work`; smoke 2 | Open |  |
| D05 | Vendor and DISCOM details | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `case-work`; smoke 2 | Open | The vendor is your own company |
| D06 | Application stage management | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `case-work`; smoke 3,5,6 | Open | 15 stages, 11 of them official |
| D07 | Manual official portal status recording | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `case-work`; smoke 6 | Open |  |
| D08 | Stage-specific requirements | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `case-work`; smoke 3 | Open |  |
| D09 | Application status history | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `operational-correctness` | Open |  |
| D10 | Progress timeline | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `operational-correctness`; smoke 10 | Open |  |
| D11 | Pending actions | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `case-readiness` | Open |  |
| D12 | Responsible staff assignment | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `case-work` | Open |  |
| D13 | Deadline tracking | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | Waits for the parts on the application page (A1) | C2, then A1 | `monitoring-history`; browser check at `f43e9f4`, reported by the monitoring thread; on the page at `db90a06` | Open | Two official loan limits (rule PMSG-025) and recorded loan dates, on the application page |
| D14 | Blocked application handling | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `operational-correctness` | Open |  |
| D15 | Escalation mechanism | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | Waits for the parts on the application page (A1) | C2, then A1 | `monitoring-history`; browser check at `f43e9f4`, reported by the monitoring thread; on the page at `db90a06` | Open | A named owner gets a task and a notice, with who and why, from the application page |
| D16 | Application hold and reopening rules | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `operational-correctness` | Open | Reopening does not bring cancelled tasks back |
| D17 | Closure with appropriate evidence | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `operational-correctness` | Open |  |
| D18 | Separate installation, application, approval and disbursement states | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `case-readiness` | Open |  |
| D19 | Prevention of invalid stage transitions | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `case-work`, `case-view`; smoke 3,5 | Open |  |
| D20 | No simulated government API integration presented as real | P0 | Fully verified | None | Read | n/a | n/a | n/a | n/a | n/a | – | A1 | Read | Complete | None exists, and the screens say that staff record the status |

### E. Document management

- **Business purpose:** Documents go missing, and mistakes are found after the portal rejects them.
- **Where it is:** `(office)/documents`, `.../applications/[id]/documents`, `api/documents`
- **Depends on:** Private storage bucket
- **Workstream:** B

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| E01 | Document checklist by application stage | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `case-work`, `task-automation`; smoke 3 | Open |  |
| E02 | Upload documents | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-workspace`, `safe-output`; smoke 4 | Open |  |
| E03 | Secure document storage | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `access-rules`, `safe-output` | Open | Private bucket, links last 15 minutes |
| E04 | Document preview | P0 | Hosted verification pending | None | Smoke test | Coordinator only | Tested | Emulated | Redesigned, review open | – | – | B | smoke 4; Devanshi's report, 27 Dec 13:04 IST; browser check at `66cee75`, reported by the documents thread | Open |  |
| E05 | Document categorisation | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-review`; smoke 4 | Open | Staff choose the type |
| E06 | Missing document detection | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `task-automation`; smoke 3 | Open |  |
| E07 | Document replacement | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `operational-correctness` | Open |  |
| E08 | Version history | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `operational-correctness`; browser check at `66cee75`, reported by the documents thread | Open |  |
| E09 | Verification workflow | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-review`; smoke 4 | Open |  |
| E10 | Rejection workflow with reasons | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `extraction-contract`, `task-automation` | Open |  |
| E11 | Reversal of mistaken verification | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `operational-correctness`; browser check at `66cee75`, reported by the documents thread | Open | Owner or coordinator, with a reason |
| E12 | Document mismatch warnings | P0 | Hosted verification pending | Pass | Browser check | Coordinator only | Tested | Emulated | Redesigned, review open | Pass | – | B | `operational-correctness`; Devanshi's report, 27 Dec 13:04 IST; browser check at `66cee75`, reported by the documents thread | Open |  |
| E13 | Mandatory evidence for relevant decisions | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `access-rules`, `operational-correctness`; smoke 6 | Open |  |
| E14 | Role-based document access | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `access-sweep`, `document-review`; browser check at `66cee75`, reported by the documents thread | Open |  |
| E15 | File-type and size validation | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-workspace`; browser check at `66cee75`, reported by the documents thread | Open | 8 MB; PDF, JPG, PNG, WebP. No virus scan |
| E16 | Application-specific document organisation | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `access-rules`; smoke 4 | Open |  |
| E17 | Synthetic demonstration documents | P0 | Hosted verification pending | Pass | Smoke test | Pending | n/a | Emulated | Redesigned, review open | Pass | – | B | `document-workspace`; smoke 4 | Open | The rejected file is not in the practice project yet (gap 6) |

### F. AI document intelligence

- **Business purpose:** Checking three documents by hand takes about three minutes a case, and errors slip through.
- **Where it is:** `src/modules/document-intelligence`, `benchmark/`
- **Depends on:** Gemini key; synthetic documents only
- **Workstream:** B, E2

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F01 | AI-assisted document classification | P2 | Partially implemented | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-next-step`, `access-sweep`; browser check at `66cee75`, reported by the documents thread | Open | AI suggests the type and a person has to accept it. No request to real Gemini yet, and its accuracy is not measured |
| F02 | Structured field extraction | P0 | Hosted verification pending | Pass | Browser check | Coordinator only | Tested | Emulated | Redesigned, review open | Pass | – | B | `extraction-pipeline`, `extraction-contract`; Devanshi's report, 27 Dec 13:04 IST; browser check at `66cee75`, reported by the documents thread | Open |  |
| F03 | Document completeness analysis | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-workspace` | Open | Fixed rules |
| F04 | Missing information identification | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `extraction-contract` | Open |  |
| F05 | Cross-document consistency checks | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-workspace`; browser check at `66cee75`, reported by the documents thread | Open | Fixed rules |
| F06 | Mismatch detection | P0 | Hosted verification pending | Pass | Browser check | Coordinator only | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-checks`, `document-workspace`; Devanshi's report, 27 Dec 13:04 IST; browser check at `66cee75`, reported by the documents thread | Open |  |
| F07 | Confidence or uncertainty indication | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `extraction-contract`; browser check at `66cee75`, reported by the documents thread | Open | The model's own confidence, not a measured probability |
| F08 | Human review before verification | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-review`; smoke 4 | Open |  |
| F09 | Editable extracted information | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-review`; smoke 4 | Open |  |
| F10 | AI-generated review suggestions | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-workspace` | Open | Suggestions come from fixed rules, not from AI |
| F11 | Unsupported document handling | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-workspace` | Open |  |
| F12 | Poor-quality document handling | P1 | Locally tested | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-workspace` | Open | Unreadable files are flagged. Tried only with simulated scans and photos |
| F13 | Failure and fallback states | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `extraction-pipeline`; smoke 4 | Open | Manual entry always works |
| F14 | AI request audit trail | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | B | `document-review`; browser check at `66cee75`, reported by the documents thread | Open |  |
| F15 | No automatic official eligibility decisions | P0 | Hosted verification pending | None | Page only | Pending | Tested | Emulated | Redesigned, review open | – | – | B | – | Open |  |
| F16 | Real Gemini integration verification | P0 | Fully verified | None | Real run | Pass | Tested | Emulated | Open | – | – | B | [benchmark.md](benchmark.md); Devanshi's report, 27 Dec 13:04 IST | Complete | 144 of 144 values from a computer. One document read on the practice app. Repeat after the redesign is deployed |
| F17 | Controlled benchmark dataset | P0 | Fully verified | Pass | Page only | n/a | n/a | n/a | n/a | Pass | – | B | `evaluation` | Complete |  |
| F18 | Ground-truth comparison | P0 | Fully verified | Pass | Page only | n/a | n/a | n/a | n/a | Pass | – | B | `benchmark` | Complete |  |
| F19 | Manual versus AI-assisted timed evaluation | P0 | Fully verified | Pass | Real run | n/a | n/a | n/a | n/a | Pass | – | B | `benchmark`, `evaluation` | Complete | One participant |
| F20 | Measured accuracy | P0 | Fully verified | Pass | Real run | n/a | n/a | n/a | n/a | Pass | – | B | `benchmark`, `evaluation` | Complete |  |
| F21 | Measured time saved | P0 | Fully verified | Pass | Real run | n/a | n/a | n/a | n/a | Pass | – | B | `evaluation` | Complete | 153.0 s per pair, 84.3% |
| F22 | False-positive and false-negative reporting | P0 | Fully verified | Pass | Real run | n/a | n/a | n/a | n/a | Pass | – | B | `benchmark`, `evaluation` | Complete |  |
| F23 | Human correction rate | P0 | Fully verified | Pass | Real run | n/a | n/a | n/a | n/a | Pass | – | B | `benchmark` | Complete | 0 of 72, because the AI made no mistake |
| F24 | Actual limitations and sample size disclosure | P0 | Fully verified | None | Read | n/a | n/a | n/a | n/a | n/a | – | B | Read | Complete |  |

### G. Tasks and team

- **Business purpose:** Work is handed out on WhatsApp and forgotten.
- **Where it is:** `(office)/tasks`, `src/modules/tasks`
- **Depends on:** Applications
- **Workstream:** C1

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| G01 | Manual task creation | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `field-work`; smoke 7 | Open | From an application only |
| G02 | Automatic or recommended task creation | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `task-automation` | Open | Three fixed triggers: collect, replace, resolve a serious problem |
| G03 | Task assignment | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `field-work`; smoke 7 | Open |  |
| G04 | Due dates | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `field-work`; smoke 7 | Open |  |
| G05 | Priority levels | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `metrics`; `field-work` | Open | High priority seen in the browser; the filter was not used |
| G06 | Personal task list | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `field-work-list`; smoke 8 | Open | The view of own tasks was not opened after the redesign |
| G07 | Organisation task list | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `task-automation` | Open |  |
| G08 | Task status updates | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `field-work`, `case-work`; smoke 8 | Open | After the redesign tried from the technician side only, not on the office form |
| G09 | Blocked-task reporting | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `field-work`; browser check at `d4d37fc`, reported by the tasks thread | Open |  |
| G10 | Immediate office notification when blocked | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `operational-correctness`, `notifications`; `action-items` | Open | Within 10 seconds while the app is open. Nothing outside the app. The pop-up was not watched after the redesign |
| G11 | Task reassignment | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `field-work`; browser check at `d4d37fc`, reported by the tasks thread | Open |  |
| G12 | Task completion history | P1 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `field-work`; smoke 9 | Open |  |
| G13 | Overdue task detection | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `metrics`, `monitoring-rules` | Open |  |
| G14 | Application-linked tasks | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `field-work`; smoke 7 | Open |  |
| G15 | Task cancellation or closure when appropriate | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `operational-correctness` | Open | Not tried in a browser after the redesign |
| G16 | Technician-specific view | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C1 | `field-work`, `access-sweep`; smoke 8 | Open |  |
| G17 | Mobile-friendly task workflow | P0 | Hosted verification pending | None | Smoke test | Pending | Tested | Emulated | Redesigned, review open | – | – | C1 | smoke 8; `scripts/phone-check.ts` at 360, 390 and 430 px, started by hand, not part of `npm test` | Open | Emulated phone only. Real phone open |

### H. Field operations

- **Business purpose:** The office learns about a failed visit by phone, or not at all.
- **Where it is:** `src/app/field`, visits on `tasks`
- **Depends on:** Tasks, private storage
- **Workstream:** G

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H01 | Technician-specific dashboard | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `field-work-list`; smoke 8 | Open |  |
| H02 | Assigned site visits | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `field-work`; smoke 8 | Open |  |
| H03 | Installation-related tasks | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `field-work`; smoke 8 | Open |  |
| H04 | Inspection preparation | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `field-work`; browser check at `d4d37fc`, reported by the tasks thread | Open | A checklist template. The installer's own list, not an official one |
| H05 | Visit date and time | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `field-work`; browser check at `d4d37fc`, reported by the tasks thread | Open |  |
| H06 | Site address visibility | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `case-work`; smoke 8 | Open | Address seen; the map link was not opened after the redesign |
| H07 | Visit status | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `field-work`; browser check at `d4d37fc`, reported by the tasks thread | Open |  |
| H08 | On-site observations | P1 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `field-work`; smoke 8 | Open | Notes and checklist. "Add a note" was not submitted after the redesign |
| H09 | Completion notes | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `field-work`; smoke 8 | Open |  |
| H10 | Issue/blocker reporting | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `field-work`; browser check at `d4d37fc`, reported by the tasks thread | Open | Photos attach to the task, not to the blocker |
| H11 | Evidence/photo upload | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `field-work`; smoke 8 | Open | Phone camera and weak signal not tried |
| H12 | Office-field coordination | P1 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `notifications`; smoke 9; `field-work` "office phone number", 2 tests; browser check at `d4d37fc`, reported by the tasks thread | Open | The technician sees the office phone number with a call link, and the demo company has a number. Open: a real call |
| H13 | Responsive phone interface | P0 | Hosted verification pending | None | Smoke test | Pending | Tested | Emulated | Redesigned, review open | – | – | G | smoke 8; `scripts/phone-check.ts` at 360, 390 and 430 px, started by hand, not part of `npm test` | Open | Emulated phone only. Real phone open |
| H14 | Appropriate restricted customer information | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | G | `case-work`, `access-sweep`; smoke 8 | Open |  |

### I. Customer communication

- **Business purpose:** Customers call because nobody tells them where their file is.
- **Where it is:** `(office)/communications`, `src/modules/communications`
- **Depends on:** Application facts; staff send by themselves
- **Workstream:** D

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| I01 | Application-linked communication history | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages-access`; smoke 10 | Open |  |
| I02 | Customer contact log | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `customer-contacts`, `access-sweep`; browser check at `0b91794`, reported by the messages thread | Open | Calls and visits are logged by hand; an entry is not edited, only marked as wrong. Needs migration `20261228020000` |
| I03 | Internal communication notes | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `operational-correctness` | Open | Notes on the application |
| I04 | Follow-up reminders | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `customer-contacts`; browser check at `0b91794`, reported by the messages thread | Open | A dated task from a message or contact entry (migration `20261228021000`). No notice on the day itself |
| I05 | Pending document request templates | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages` | Open |  |
| I06 | Application progress templates | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages`; smoke 10 | Open |  |
| I07 | Installation update templates | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages` | Open |  |
| I08 | Delay and escalation templates | P2 | Locally tested | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages`; browser check at `0b91794`, reported by the messages thread | Open | Delay in three languages, escalation in English only (migration `20261228022000`). Hindi and Gujarati escalation texts need your check |
| I09 | Hindi communication support | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages` | Open | Not in the practice app yet. The wording check covers fewer phrases than in English |
| I10 | Gujarati communication support | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages` | Open | As for Hindi |
| I11 | English communication support | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages`; smoke 10 | Open |  |
| I12 | Human approval before sending | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages-access`; smoke 10 | Open |  |
| I13 | Copy-ready WhatsApp messages | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages-access`; smoke 10 | Open |  |
| I14 | AI-generated drafts | P2 | Implemented | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `message-wording`, `customer-contacts`; browser check at `0b91794`, reported by the messages thread, with a stand-in for Gemini | Open | AI rewords an English template, and staff review it. Refused or failed wording falls back to the template. Never run with real Gemini (migration `20261228023000`) |
| I15 | Fact-grounded communication | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages`; smoke 10 | Open |  |
| I16 | No invented subsidy promises or timelines | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages` | Open |  |
| I17 | Fluent Hindi and Gujarati review | P1 | Locally tested | None | Your report | n/a | n/a | n/a | n/a | n/a | – | D | Your report | Open | You reported on 27 December that you checked the templates |
| I18 | Clear distinction between drafted and actually sent messages | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | D | `messages-access`, `messages` | Open |  |

### J. Application monitoring

- **Business purpose:** Delays are noticed only when the customer complains.
- **Where it is:** `(office)/monitoring`, `src/modules/monitoring`, `attention_queue`
- **Depends on:** Stages, documents, tasks
- **Workstream:** C2

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| J01 | Stalled application detection | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `monitoring-rules`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J02 | Overdue task detection | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `monitoring-rules`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J03 | Missing evidence detection | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `monitoring-rules`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J04 | Missing document detection | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `monitoring-rules`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J05 | Approaching deadline detection | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `attention`, `monitoring-rules`; browser check at `ca25f4d`, reported by the monitoring thread | Open | For the official limit |
| J06 | Blocked application detection | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `operational-correctness`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J07 | Prioritised action queue | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `operational-correctness`, `overview`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J08 | Reason for each alert | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `attention`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J09 | Suggested next action | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `monitoring-explanation`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J10 | Responsible person | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `attention`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J11 | Alert resolution tracking | P2 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | Waits for the parts on the application page (A1) | C2, then A1 | `monitoring-history`; browser check at `f43e9f4`, reported by the monitoring thread; on the page at `db90a06` | Open | When a reason began and ended is recorded and shown on `/monitoring/history` and on the application page |
| J12 | Explainable monitoring rules | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `monitoring-explanation`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J13 | Distinction between configured operational thresholds and official government deadlines | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `monitoring-explanation`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J14 | No fabricated portal updates | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `monitoring-explanation`; browser check at `ca25f4d`, reported by the monitoring thread | Open |  |
| J15 | AI case summary | P1 | Implemented | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | C2 | `monitoring-explanation`; browser check at `ca25f4d`, reported by the monitoring thread | Open | The present prompt (monitoring-2) has never run on real Gemini. Plain facts appear if the AI fails |

### K. Ask SuryaFlow

- **Business purpose:** Finding an answer means opening many screens.
- **Where it is:** `(office)/copilot`, `src/modules/copilot`
- **Depends on:** Monitoring rules, Gemini key
- **Workstream:** E1

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K01 | Natural-language operational queries | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot`; browser check at `ffc96d4`, reported by the Ask SuryaFlow thread | Open | 13 kinds of question |
| K02 | Application-specific questions | P1 | Hosted verification pending | Pass | Page only | Coordinator only | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot-access`; Devanshi's report, 27 Dec 13:05 IST | Open |  |
| K03 | Pending document queries | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot-access` | Open | For one application |
| K04 | Overdue application queries | P2 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot-access`, `copilot`; browser check at `ffc96d4`, reported by the Ask SuryaFlow thread | Open | Official limits passed or close, own targets passed, and stalled applications. The lists of limits are proved by fact cases, not by a database test |
| K05 | Team workload queries | P2 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot-access` | Open | A named colleague's work, the team's workload and coming visits. Not run on real Gemini |
| K06 | Suggested operational next steps | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot-access` | Open |  |
| K07 | Grounded answers using accessible data | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot`, `copilot-access` | Open |  |
| K08 | Source or record references where feasible | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot-access` | Open |  |
| K09 | Role-aware information access | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot-access` | Open |  |
| K10 | Uncertainty handling | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot-access`; browser check at `ffc96d4`, reported by the Ask SuryaFlow thread | Open |  |
| K11 | Prevention of invented application information | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot` | Open | The question that tries to trick it has no real result: the call failed. The changed prompt has not run on real Gemini |
| K12 | Safe handling of sensitive information | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot` | Open | A name typed in a question can reach Gemini |
| K13 | Read-only behaviour unless authorised | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot`, `copilot-access` | Open |  |
| K14 | Clear AI capability boundaries | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | E1 | `copilot`; browser check at `ffc96d4`, reported by the Ask SuryaFlow thread | Open | The page states its limits before the first question |
| K15 | Real Gemini end-to-end verification | P1 | Implemented | None | Page only | Pending | Tested | Emulated | Redesigned, review open | – | – | E1 | – | Open | Open for the present prompt (2026-12-27.2). One run of the older prompt from a computer: 42 of 44 questions, 12 of 16 summaries, 21 of 21 sentences supported as compared by Claude |

### L. Analytics

- **Business purpose:** The owner cannot see where time is lost.
- **Where it is:** `(office)/analytics`, `management_analytics`, [definitions](product/management-analytics.md)
- **Depends on:** All modules; owners only
- **Workstream:** F

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| L01 | Application volume | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open |  |
| L02 | Application stage distribution | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open |  |
| L03 | Pending versus completed cases | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open |  |
| L04 | Bottleneck identification | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `analytics-view`; browser check at `cee20a7`, reported by the analytics thread | Open | Hidden below five records, so little shows on demo data |
| L05 | Document verification backlog | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open |  |
| L06 | Task completion performance | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open |  |
| L07 | Overdue workload | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open |  |
| L08 | Team workload distribution | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open |  |
| L09 | Installation pipeline | P2 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open | Stages, field tasks and planned visits by date. A visit is our own plan, not an official date |
| L10 | Subsidy processing visibility | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open | By stage. No amounts, on purpose |
| L11 | Date-range filtering | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `analytics-view`, `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open |  |
| L12 | Clickable drill-downs | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open | 98 links followed; each list held as many records as its figure |
| L13 | Real calculations from database records | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open |  |
| L14 | No hardcoded performance claims | P0 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `analytics-view`; browser check at `cee20a7`, reported by the analytics thread | Open |  |
| L15 | Clear definitions for every metric | P1 | Implemented | None | Read | n/a | n/a | n/a | Redesigned, review open | n/a | – | F | Read | Open | Each records page shows the definition. Full list in `docs/product/management-analytics.md` |
| L16 | Message figures and blocked applications | P2 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F | `metrics`; browser check at `cee20a7`, reported by the analytics thread | Open | "Sent" is what staff recorded, not delivery. **Flag:** Added by the audit, from the Phase 13 plan |

### M. Activity history and accountability

- **Business purpose:** When something goes wrong, nobody can say who did what.
- **Where it is:** `audit_log`, `application_activity`, `task_events`, `customer_message_events`
- **Depends on:** All modules
- **Workstream:** A1

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M01 | Application activity timeline | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `operational-correctness`; smoke 10 | Open |  |
| M02 | Document review history | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `document-workspace` | Open |  |
| M03 | Status-change history | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `operational-correctness` | Open |  |
| M04 | Task assignment history | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `field-work` | Open |  |
| M05 | User attribution | P0 | Hosted verification pending | Pass | Smoke test | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `operational-correctness`; smoke 10 | Open |  |
| M06 | Timestamps | P0 | Hosted verification pending | None | Smoke test | Pending | Tested | Emulated | Redesigned, review open | – | – | A1 | smoke 10 | Open |  |
| M07 | Previous and new values where appropriate | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `equipment`, `field-work-list`, `operational-correctness`; `db90a06` on `claude/redesign-a1`, reported by the applications thread | Open | Application details, status, task person and dates, equipment, document values and contact details. If two records of one kind change in the same moment, the values are left out |
| M08 | Closure evidence | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `operational-correctness` | Open |  |
| M09 | AI-assisted action history | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `document-review` | Open |  |
| M10 | Audit records protected from ordinary modification | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `access-rules`, `field-work` | Open | Not even the server key can edit them |
| M11 | Traceability of consequential decisions | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | A1 | `operational-correctness` | Open |  |

### N. Settings and administration

- **Business purpose:** The owner must control access and limits without a developer.
- **Where it is:** `(office)/settings`
- **Depends on:** Supabase Auth
- **Workstream:** H

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| N01 | Organisation information | P2 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F (settings) | `settings`; browser check at `afc641b`, reported by the settings thread | Open | A company page: the owner edits, the office reads. Changes are in the history (migration `20261228040000`) |
| N02 | User and role visibility | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F (settings) | `access-rules` | Open |  |
| N03 | Staff management | P1 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F (settings) | `settings`, `access-rules`; browser check at `afc641b`, reported by the settings thread | Open | Add a person, change a role, reset a password, turn access off. The last owner is protected. After a reset an open session can last up to an hour; turning off access works at once |
| N04 | Workflow configuration | P2 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F (settings) | `settings`, `field-work`; browser check at `afc641b`, reported by the settings thread | Open | Checklists and company time targets. Official stages are read-only, on purpose. Loan steps keep fixed targets |
| N05 | Operational threshold settings | P1 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F (settings) | `monitoring-rules`, `monitoring-page` | Open | Owner only |
| N06 | AI availability indication | P2 | Hosted verification pending | Pass | Browser check | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F (settings) | `settings`; browser check at `afc641b`, reported by the settings thread | Open | Shows set up or not set up, the last answer and failure, and the use today. Seen only without a key; not tried with a real one |
| N07 | Safe handling of configuration | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F (settings) | `access-rules`; `settings`; browser check at `afc641b`, reported by the settings thread | Open |  |
| N08 | No exposed API keys or privileged credentials | P0 | Fully verified | None | Search | n/a | n/a | n/a | n/a | n/a | – | F (settings) | Search | Complete | Search of files, history and browser code at `7591ede` |
| N09 | Settings permission enforcement | P0 | Hosted verification pending | Pass | Page only | Pending | Tested | Emulated | Redesigned, review open | Pass | – | F (settings) | `access-rules`, `messages-access`; `settings`; browser check at `afc641b`, reported by the settings thread | Open |  |

### O. Product UI and UX redesign

- **Business purpose:** The present screens work, but do not yet look like a product a company would buy.
- **Where it is:** `src/app/globals.css`, `src/components`, [contract](redesign-contract.md)
- **Depends on:** Foundation first, then pages
- **Workstream:** All

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O01 | Cohesive design system | P0 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O02 | Distinct visual identity | P0 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O03 | Solar-inspired branding without generic solar clichés | P1 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O04 | Modern typography | P1 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O05 | Refined colour palette | P1 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O06 | Consistent spacing | P1 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O07 | Better information hierarchy | P0 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O08 | Less repetitive boxed-card design | P1 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O09 | Purposeful dashboard composition | P0 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O10 | Professional sidebar | P1 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O11 | Clear active navigation | P1 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O12 | Better application detail pages | P0 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On the merged version, at all widths. Your review of the look is open |
| O13 | Elegant data tables | P1 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O14 | Readable status indicators | P0 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O15 | Meaningful visual prioritisation | P0 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O16 | Better document workspace | P0 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O17 | Better AI workspace | P1 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O18 | Clear primary and secondary actions | P0 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O19 | Consistent buttons, forms and dialogs | P1 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |
| O20 | Thoughtful loading states | P1 | Hosted verification pending | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | All data pages have a loading state |
| O21 | Useful empty states | P1 | Hosted verification pending | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | A company without data was opened: 78 views, each with an empty state |
| O22 | Accessible contrast | P0 | Hosted verification pending | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | axe without findings in light and dark after a repair of tab counts in the dark theme. axe finds only part of the problems |
| O23 | Keyboard accessibility where practical | P1 | Hosted verification pending | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | Sign-in, skip link, 21 page walks, search and menus by keyboard only. Screen reader open |
| O24 | Responsive desktop and mobile layouts | P0 | Hosted verification pending | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | Desktop and phone for four roles, tablet for the owner. Real phone, Safari and Firefox open |
| O25 | Field-technician mobile usability | P0 | Hosted verification pending | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | Emulated phone only. A visit on a real phone is open |
| O26 | Consistent redesign across every module, not just the dashboard | P0 | Hosted verification pending | None | Browser check | Pending | – | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | Every page, on one version, `a9b17f1` |
| O27 | Preserve functionality and accessibility during redesign | P0 | Hosted verification pending | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | Pass | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | 549 tests, the journeys and the smoke test pass |
| O28 | Avoid decorative complexity that slows office staff | P1 | Implemented | None | Browser check | Pending | n/a | Emulated | Redesigned, review open | – | – | Foundation, then each page | page check of 686 views at `96ca57c`, reported by the release thread | Open | On every page of the merged version. Whether the look is right is your judgement; your review is open |

### P. Engineering quality and security

- **Business purpose:** Customer identity and bank documents need care, and the code must be easy to change.
- **Where it is:** `tests/`, `scripts/`, [security.md](security.md), [migrations.md](migrations.md)
- **Depends on:** Docker for local tests
- **Workstream:** Integration, Polish

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P01 | TypeScript validation | P0 | Fully verified | Pass | Pass | n/a | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Complete |  |
| P02 | Production build | P0 | Fully verified | Pass | Pass | n/a | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Complete |  |
| P03 | Linting | P0 | Fully verified | Pass | Pass | n/a | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Complete |  |
| P04 | Unit tests | P0 | Fully verified | Pass | Pass | n/a | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Complete | Not run automatically on GitHub |
| P05 | Integration tests | P0 | Fully verified | Pass | Pass | n/a | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Complete |  |
| P06 | End-to-end critical workflow tests | P0 | Hosted verification pending | Pass | Pass | Pending | Tested | Emulated | n/a | Pass | – | Release | 549 tests at `a9b17f1` | Open | 11-step smoke test, and a 16-step walkthrough with a stand-in for Gemini, both at `a9b17f1` |
| P07 | Database migration verification | P0 | Hosted verification pending | Pass | Pass | Practice only | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Open | The first files ran on the clean practice project (`verify.sql` 6 of 6, your report). `update-20261228.sql`, 14 migrations, ran on a filled local database: no row lost, `verify.sql` 6 of 6, same schema as a new database. Not run on a hosted project |
| P08 | Input validation | P0 | Hosted verification pending | Pass | Test | Pending | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Open |  |
| P09 | Server-side authorisation | P0 | Hosted verification pending | Pass | Test | Pending | Tested | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Open |  |
| P10 | Row-level security | P0 | Hosted verification pending | Pass | Test | Pending | Tested | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Open | All 28 tables of the version before the redesign; each new table has its own cases in `access-sweep` |
| P11 | Secure storage policies | P0 | Hosted verification pending | Pass | Test | Pending | Tested | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Open |  |
| P12 | Environment variable safety | P0 | Hosted verification pending | None | Browser | Pending | n/a | n/a | n/a | – | – | Integration | Browser | Open |  |
| P13 | No secrets in repository | P0 | Fully verified | None | Search | n/a | n/a | n/a | n/a | n/a | – | Integration | Search | Complete | Repeat on the final commit |
| P14 | Error handling | P0 | Hosted verification pending | Pass | Browser check | Pending | n/a | n/a | n/a | Pass | – | Integration | `form-text`; browser check at `96ca57c`, reported by the release thread | Open | Lost connection on 40 forms, record not found, a stopped database and Try again. A very slow database shows no message of its own |
| P15 | Database query reliability | P1 | Hosted verification pending | Pass | Test | Pending | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Open | 1,000 applications were tested on the first version only |
| P16 | Graceful AI failure handling | P0 | Hosted verification pending | Pass | Test | Pending | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Open |  |
| P17 | Seed data reproducibility | P0 | Hosted verification pending | Pass | Pass | Practice only | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Open | Ran on the practice project, your report |
| P18 | Demo account reproducibility | P0 | Hosted verification pending | Pass | Pass | Pending | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Open | Created there. Sign-in not reported |
| P19 | Clean repository structure | P1 | Fully verified | None | Read | n/a | n/a | n/a | n/a | n/a | – | Integration | Read | Complete |  |
| P20 | Maintainable documentation | P1 | Implemented | None | Read | n/a | n/a | n/a | n/a | n/a | – | Integration | Read | Open | Setup, security, migration and deployment documents describe the merged version. The demo script is S16 |
| P21 | Deployment configuration | P0 | Hosted verification pending | None | Read | Practice only | n/a | n/a | n/a | n/a | – | Integration | Read | Open | `render.yaml` is written with automatic deploys off, and the steps are in `docs/deployment.md`. Not confirmed: whether the practice app used the file, and whether Auto Sync is off there |
| P22 | No unnecessary dependencies | P1 | Fully verified | Pass | Pass | n/a | n/a | n/a | n/a | Pass | – | Integration | 549 tests at `a9b17f1` | Complete | 0 known vulnerabilities |
| P23 | Limit on AI readings, script security policy | P1 | Hosted verification pending | Pass | Test | Pending | Tested | – | n/a | Pass | – | B, then Quality | `document-safety`, `copilot`, `session-security` | Open | Daily AI limits are kept in the database (migration `20261228050000`). Only the app's own scripts may run (`content-security.ts`). **Flag:** Added by the audit, from the open security points. It holds two separate things |

### Q. Hosted production verification

- **Business purpose:** A demo that works only on one laptop is not a product.
- **Where it is:** https://suryaflow.onrender.com, commit `0962e7c`, project `suryaflow-rehearsal`
- **Depends on:** **You**: sign in as each role
- **Workstream:** Devanshi, release thread

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Q01 | Render deployment succeeds | P0 | Fully verified | n/a | n/a | Pass | n/a | n/a | Open | n/a | – | Devanshi | Signed-out check | Complete | Practice app only. The final version must be deployed again |
| Q02 | Hosted login works | P0 | Fully verified | n/a | n/a | Pass | n/a | n/a | n/a | n/a | – | Devanshi | Hosted screenshot, 27 Dec 12:59 IST; Devanshi's report, 27 Dec 13:05 IST | Complete | All four roles signed in on the practice app. Repeat after the redesign is deployed |
| Q03 | All demo roles work | P0 | Hosted verification pending | n/a | n/a | Start pages only | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | Devanshi's report, 27 Dec 13:05 IST | Open | All four accounts open their start page. Their work is not checked |
| Q04 | Hosted database connection works | P0 | Fully verified | n/a | n/a | Pass | n/a | n/a | n/a | n/a | – | Devanshi | Hosted screenshot, 27 Dec 12:59 IST; Devanshi's report, 27 Dec 13:04 IST | Complete | Records are read, and an AI reading was saved. Repeat after the redesign is deployed |
| Q05 | Hosted customer workflow works | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q06 | Hosted application workflow works | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q07 | Hosted document upload works | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q08 | Hosted document review works | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q09 | Hosted task workflow works | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q10 | Hosted role restrictions work | P0 | Hosted verification pending | n/a | n/a | One page | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | Devanshi's report, 27 Dec 13:05 IST | Open | The technician is sent back from the Overview. Signed-out visitors are refused |
| Q11 | Hosted AI integration works | P0 | Fully verified | n/a | n/a | Pass | n/a | n/a | n/a | n/a | – | Devanshi | Devanshi's report, 27 Dec 13:04 IST; Devanshi's report, 27 Dec 13:05 IST | Complete | A document was read and Ask SuryaFlow answered. Whether that answer used Gemini was not noted. Repeat after the redesign is deployed |
| Q12 | Hosted monitoring works | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q13 | Hosted communication workspace works | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q14 | Hosted analytics works | P1 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q15 | Hosted AI evaluation works | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open | Timed rows are in the real project, so the practice app cannot show them |
| Q16 | Mobile browser verification | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | Pending | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q17 | Real phone verification | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | Pending | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q18 | Refresh and direct-route navigation work | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q19 | Error recovery works | P1 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |
| Q20 | No local-only assumptions | P0 | Hosted verification pending | n/a | n/a | Pending | n/a | n/a | Open | n/a | Needs a signed-in person | Devanshi | – | Open |  |

### R. AI evaluation and assessment evidence

- **Business purpose:** The brief asks for measured time and accuracy.
- **Where it is:** `benchmark/`, `public.benchmark_trials` in the real project, `(office)/evaluation`
- **Depends on:** Never reset or reseed the real project
- **Workstream:** E2

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R01 | All 12 manual timed cases completed and saved | P0 | Fully verified | n/a | Real run | n/a | n/a | n/a | n/a | n/a | – | E2 | [benchmark.md](benchmark.md) | Complete | 12 timed cases: 6 by hand and 6 with AI help |
| R02 | Baseline results preserved | P0 | Fully verified | Pass | Real run | n/a | n/a | n/a | n/a | Pass | – | E2 | [benchmark.md](benchmark.md) | Complete | Two copies in Git and in the project files |
| R03 | AI-assisted runs completed on comparable cases | P0 | Fully verified | n/a | Real run | n/a | n/a | n/a | n/a | n/a | – | E2 | [benchmark.md](benchmark.md) | Complete | Six matched pairs |
| R04 | Ground-truth answers documented | P0 | Fully verified | Pass | Real run | n/a | n/a | n/a | n/a | Pass | – | E2 | [benchmark.md](benchmark.md) | Complete |  |
| R05 | Actual time comparison calculated | P0 | Fully verified | Pass | Real run | n/a | n/a | n/a | n/a | Pass | – | E2 | [benchmark.md](benchmark.md) | Complete | 181.5 s by hand, 28.5 s with AI help |
| R06 | Field-level extraction accuracy calculated | P0 | Fully verified | Pass | Real run | n/a | n/a | n/a | n/a | Pass | – | E2 | [benchmark.md](benchmark.md) | Complete | 144 of 144, AI alone |
| R07 | Missing-document precision and recall where applicable | P0 | Fully verified | Pass | Real run | n/a | n/a | n/a | n/a | Pass | – | E2 | [benchmark.md](benchmark.md) | Complete | 4 of 4 each |
| R08 | Incorrect AI outputs recorded | P0 | Fully verified | n/a | Real run | n/a | n/a | n/a | n/a | n/a | – | E2 | [benchmark.md](benchmark.md) | Complete | There were none |
| R09 | Human corrections recorded | P0 | Fully verified | n/a | Real run | n/a | n/a | n/a | n/a | n/a | – | E2 | [benchmark.md](benchmark.md) | Complete | 0 of 72 |
| R10 | Benchmark methodology documented | P0 | Fully verified | n/a | Real run | n/a | n/a | n/a | n/a | n/a | – | E2 | [benchmark.md](benchmark.md) | Complete |  |
| R11 | Sample size disclosed | P0 | Fully verified | n/a | Real run | n/a | n/a | n/a | n/a | n/a | – | E2 | [benchmark.md](benchmark.md) | Complete |  |
| R12 | Limitations disclosed | P0 | Fully verified | n/a | Real run | n/a | n/a | n/a | n/a | n/a | – | E2 | [benchmark.md](benchmark.md) | Complete | One participant, who directed the product; synthetic documents |
| R13 | Reproducible evaluation procedure | P0 | Fully verified | n/a | Real run | n/a | n/a | n/a | n/a | n/a | – | E2 | [benchmark.md](benchmark.md) | Complete |  |
| R14 | No invented measurements | P0 | Fully verified | n/a | Real run | n/a | n/a | n/a | n/a | n/a | – | E2 | [benchmark.md](benchmark.md) | Complete |  |
| R15 | Evaluation dashboard reflects actual recorded results | P0 | Hosted verification pending | Pass | Browser check | Pending | n/a | n/a | Redesigned, review open | Pass | – | E2 | [benchmark.md](benchmark.md); browser check at `56c3a28`, reported by the evaluation thread | Open | The saved results give the same figures before and after the redesign, on a local copy. The downloaded file lacks the prompt version, so it was filled in there. States without results were not opened |

### S. Novixa handover

- **Business purpose:** The assessor judges the reasoning as much as the app.
- **Where it is:** `docs/`, `README.md`
- **Depends on:** Redesign finished, hosted checks, **you**
- **Workstream:** Handover thread

| ID | Feature | Priority | Status | Tests | Local | Hosted | Roles | Phone | UI | Regr. | Blocker | Owner | Evidence | Final | Remaining work and limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S01 | One-page decision note | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | 578 words. You have to read and approve it |
| S02 | Problem decomposition | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open |  |
| S03 | Key assumptions | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open |  |
| S04 | Architecture explanation | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open |  |
| S05 | Technology decisions | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open |  |
| S06 | Features intentionally excluded | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open |  |
| S07 | Reasons for exclusions | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open |  |
| S08 | AI workflow explanation | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open |  |
| S09 | Real evaluation results | P0 | Fully verified | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Complete |  |
| S10 | Product limitations | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | Update after the redesign |
| S11 | Future roadmap | P1 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open |  |
| S12 | README | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | Recheck after the redesign |
| S13 | Local setup instructions | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open |  |
| S14 | Deployment instructions | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | Name the final branch |
| S15 | Demo account instructions | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | Send the password privately |
| S16 | Live walkthrough script | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | `DEMO_WALKTHROUGH.md` covers onboarding, Analytics, architecture and the benchmark. Not yet run by the presenter on the deployed app |
| S17 | Example application lifecycle | P1 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | In the script and `smoke-test.md` |
| S18 | Example AI document workflow | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | In the script |
| S19 | Example stalled-case recovery | P1 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | The walkthrough takes the Esha case from stalled to resolved, rehearsed locally on `a9b17f1`. Not yet run on the deployed app |
| S20 | Example field-team workflow | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | In the script |
| S21 | Example customer communication workflow | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | In the script |
| S22 | Architecture diagram | P0 | Implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open |  |
| S23 | Submission email draft | P0 | Partially implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | App link, history link and your free times are missing |
| S24 | AI chat history | P0 | Blocked | n/a | – | – | – | – | n/a | n/a | Devanshi has to export the history | Devanshi | – | Open | Only you can export it |
| S25 | AI contributions accurately documented | P0 | Partially implemented | n/a | Read | n/a | n/a | n/a | n/a | n/a | – | Handover | Document read | Open | You have to confirm "What I did" and name other AI tools |
| S26 | Sensitive information removed from shared history | P0 | Blocked | n/a | – | – | – | – | n/a | n/a | Devanshi has to export the history | Devanshi | – | Open | After the export |
| S27 | Preparedness for live change requests during the interview | P0 | Not started | n/a | – | – | – | – | n/a | n/a | Devanshi has to practise | Devanshi | – | Open | The guide is ready. Do exercises 1 and 5 yourself |

## Part 2. Quality requirements of the first list

All 1134 items of Devanshi's first checklist of 27 December, in its 28 sections, with the same statuses. Part 1 decides where both
describe the same feature. Counts: 710 hosted verification pending, 129 fully verified, 116 partially implemented, 113 implemented, 26 deferred, 22 not started, 10 blocked, 8 not applicable.
In sections 3 and 20 everything is marked against the screens before the redesign.

### Section 1. Core architecture and engineering foundation

#### 1.1 Application architecture

Where: `docs/architecture.md`, `src/modules/*`. Evidence: 382 tests, type check, lint and build at `2a7a7a9`. Open: The step from local to hosted is in section 22.

- **Implemented:** Maintain production deployment configuration (`render.yaml` is written. The practice app was set up by Devanshi; the file itself is not confirmed); Ensure the codebase is understandable during a live technical walkthrough (`docs/live-change-guide.md` is written. Devanshi has not practised with it).
- **Partially implemented:** Maintain appropriate logging (One safe line per AI failure, tested. No log collection or alerts).
- **Fully verified:** Maintain a clean, understandable application architecture; Preserve existing Next.js and TypeScript architecture; Maintain clear separation of presentation, business logic and data access; Maintain reusable domain modules; Maintain database-backed application state; Maintain server-side validation; Maintain structured error handling; Maintain understandable environment configuration; Maintain a reproducible local development setup; Maintain a documented architecture overview; Avoid unnecessary microservices or infrastructure complexity; Avoid introducing competing frameworks or component libraries; Preserve existing working functionality during integration.

#### 1.2 Repository hygiene

Where: Repository root, `docs/migrations.md`. Evidence: Key search at `7591ede`; `npm audit` found 0 on 27 December; no skipped tests; no TODO in `src`.

- **Implemented:** No unexplained production console errors (No page error on the five screens checked on 27 December. Not every page was checked); Clear branch and release strategy (Written, but the documents do not name the redesign branch yet).
- **Partially implemented:** No duplicate business logic (One owner per rule (`docs/architecture.md`). Section titles and lists still differ between modules; the redesign closes this).
- **Fully verified:** No credentials committed; No `.env.local` committed; Environment example is complete; No unnecessary generated files committed; No abandoned placeholder routes (Navigation shows an item only when its page works (`nav.ts`)); No broken imports; No unresolved TypeScript errors; No unnecessary dependencies; No unsafe package upgrades; No test assertions weakened merely to make tests pass; No hardcoded production customer information; Documented migration order.

#### 1.3 Database and Supabase

Where: `supabase/migrations` (22 files), `docs/migrations.md`. Evidence: Row-level security on all 28 tables; `access-rules`, `access-sweep` and `case-work` tests; `verify.sql` 6 of 6 on the practice project, reported by Devanshi.

- **Hosted verification pending:** Database schema supports the complete selected product scope; Relationships are consistent; Foreign-key constraints are appropriate; Required indexes exist; Database migrations are ordered and reproducible; Private documents are protected; Row-level security is correctly implemented; Organization-level data isolation is enforced; Unauthorized users cannot access restricted records; Database errors are handled safely.
- **Implemented:** Existing synthetic records remain intact (Shown on a local copy with both update files. Not run on the real project); Completed benchmark data remains intact (Files are in Git and match. The update kept 12 made-up rows locally. The real rows are untouched, and not yet updated); Storage buckets are correctly configured (Private bucket checked locally and by `verify.sql`. No signed-in upload on the hosted app yet); Hosted Supabase behaviour is verified separately from local tests (Only `verify.sql` and the seeds on the practice project).
- **Partially implemented:** Migration rollback or recovery instructions are documented (Written. There is no way back after `update-20261227.sql`, and no backup of the real database exists).

### Section 2. Authentication, roles and permissions

#### 2.1 Authentication

Where: `src/modules/identity`, `src/proxy.ts`. Evidence: Smoke test steps 1, 6 and 11; practice app checked signed out: ten pages and two API routes ask for sign-in. Open: No password reset in the app.

- **Hosted verification pending:** Functional sign-in; Functional sign-out; Protected routes; Unauthorized route handling; Safe authentication error messages; No authentication secrets exposed to the browser.
- **Implemented:** Session persistence (Works in local browser runs. Not timed over a long session); Expired-session handling (Handled in code. No test lets a session run out); Demo accounts work as documented (Seeded on the practice project. No signed-in check reported there).

#### 2.2 Roles

Where: `src/modules/identity/roles.ts`. Evidence: Smoke test runs all four roles.

- **Hosted verification pending:** Owner; Office administrator; Application coordinator; Field technician.

#### 2.3 Authorization

Where: Database functions, `docs/role-permissions.md`. Evidence: `access-sweep.test.ts` tries every table, view and function with the wrong caller; 16-step walkthrough.

- **Hosted verification pending:** Owner can access appropriate organization-wide information; Office administrator can perform authorized operational work; Coordinator can manage assigned application workflows (A coordinator can work on every application of the company, not only assigned ones. "Yours" is a filter); Field technician sees appropriate assigned work; Restricted actions are protected server-side; Hidden UI controls are not the only authorization mechanism; Users cannot manipulate URLs to access unauthorized data; Users cannot perform unauthorized database operations; Document access respects permissions; Administrative controls are restricted; Audit-sensitive actions are attributed to the correct user.
- **Implemented:** Role-specific workflows are manually tested (By scripted browser only. No person has gone through all four roles).

### Section 3. Premium design system and product experience

#### 3.1 Visual identity

Where: `src/app/globals.css`, `docs/product/design-system.md`. Evidence: Screens seen at 1440 and 390 px. Open: Marked against the screens before the redesign. The new identity is workstream Foundation.

- **Hosted verification pending:** Consistent iconography (Lucide only); Semantic status colours (Colour, words and icon together); No emoji-based professional navigation.
- **Partially implemented:** Consistent SuryaFlow branding; Premium climate-tech visual identity; Cohesive solar-inspired colour system; Professional typography; Consistent spacing; Consistent border radii; Consistent shadows; Strong information hierarchy; Appropriate contrast (Scan passed on the first version only); No generic dashboard-template appearance; No unnecessary decorative complexity; No inconsistent visual styles between workstreams.

#### 3.2 Shared design components

Where: `src/components`, `src/components/ui`. Evidence: Used across pages, seen in the walkthrough. Open: Marked against the screens before the redesign.

- **Hosted verification pending:** Buttons; Inputs; Selects; Search fields; Tables; Status badges; Priority indicators; Alerts; Tabs; Dropdowns; Empty states; Error states; Page headers; Section headers; Breadcrumbs; Pagination; Filter controls; Activity timelines; Mobile navigation; Confirmation interfaces; Accessible focus states.
- **Partially implemented:** Cards (`Section` and `stat-card`; the redesign changes both); KPI components (`metric-strip`; the redesign changes it); Dialogs (Confirmation dialog only); Slide-over panels (`ui/sheet`, used for the phone menu only); Skeleton loading states (Lists and details have one. Documents, Ask SuryaFlow, AI Evaluation and Settings do not).
- **Not started:** Tooltips (Planned in the foundation); Toasts (Planned in the foundation. Results appear beside the form today).

#### 3.3 Application shell

Where: `src/components/shell`. Evidence: Walkthrough at 1440 and 390 px. Open: Marked against the screens before the redesign.

- **Hosted verification pending:** Refined global sidebar; Logical navigation grouping; Collapsible navigation; Clear active-route indication; Global header; Workspace identity; Notification centre; User menu; Responsive desktop layout; Responsive mobile navigation; Light theme consistency; No horizontal overflow.
- **Implemented:** Responsive tablet layout (Not checked on the current screens).
- **Partially implemented:** Universal search (Searches applications by name, mobile, consumer or SF number. Not tasks, documents or a customer without an application); Quick-create actions (On the Overview and list pages, not in the header); Keyboard accessibility (Skip link and visible focus. No full keyboard pass on the current screens).
- **Not started:** Theme switching if reliable (Light only. A dark theme is planned in the foundation); Dark theme consistency if supported (As above).

### Section 4. Overview / operations command centre

#### 4.1 Operational dashboard

Where: `src/modules/overview`. Evidence: `overview.test.ts`, seen on 27 December at 1440 and 390 px.

- **Hosted verification pending:** Workspace-wide operational overview; Role-appropriate dashboard information; Active applications KPI; Applications requiring attention; Documents requiring review; Overdue tasks; Upcoming deadlines; Upcoming field visits (Fixed in `2a7a7a9`); Recent operational activity; Priority action queue; Quick customer creation; Quick application creation; Navigation to relevant records.
- **Partially implemented:** Appropriate date and workspace filters (Whole company or your own work. No date filter).

#### 4.2 Operational intelligence

Where: `src/modules/overview`, `src/modules/monitoring/rules.ts`. Evidence: `overview`, `attention` and `monitoring-rules` tests.

- **Hosted verification pending:** Application pipeline overview; Stalled application identification; Missing document visibility; Evidence-gap visibility; Blocked task visibility; Deadline risk visibility; Next recommended operational action; Assigned responsibility visibility; Urgency hierarchy; Clear explanation of why attention is required; No unsupported performance trends; No fabricated AI-generated insights; No decorative charts without useful operational purpose.

#### 4.3 Usability

Where: `(office)/overview`. Evidence: Loading, empty and failed states exist per section. Open: Marked against the screens before the redesign.

- **Hosted verification pending:** Compact but readable data density; Actionable dashboard links; Useful empty states; Useful loading states; Useful error recovery; Dashboard remains useful with small datasets.
- **Implemented:** Important information understandable within seconds (Not tried with a person who has not seen it); Dashboard remains usable with larger datasets (1,000 applications were tested on the first version only).

### Section 5. Customer management

#### 5.1 Customer records

Where: `src/modules/customers`. Evidence: `customers.test.ts`, `case-work.test.ts`.

- **Hosted verification pending:** Create customer; View customers; Edit customer information; Search customers; Filter customers; Validate required fields; Prevent accidental duplicate records where appropriate (Warns about the same number, email or name. Staff decide); Maintain contact information; Maintain installation-related information; Appropriate authorization.
- **Partially implemented:** Maintain customer record history (Application events are listed. Adding a customer and changing contact details are not).

#### 5.2 Unified customer workspace

Where: `(office)/customers/[customerId]`. Evidence: `customers.test.ts`; task list seen on 27 December. Open: Marked against the screens before the redesign.

- **Hosted verification pending:** Customer profile; Associated applications; Associated documents; Outstanding tasks; Activity timeline; Current operational status; Relevant next actions; Navigation between related records; Clear separation of customer information and application information.
- **Partially implemented:** Installation information (Size, address, stage and installed date. No planned date, technician or notes); Assigned staff (Responsible person and task assignees. No technician on the installation); Communication history (In the History tab. No list of messages on this page); Missing information (Missing documents are shown, missing contact fields are not).

#### 5.3 Customer search

Where: `customers/workspace.ts`, `customer_list` view. Evidence: `customers.test.ts`: filters and company isolation; access sweep.

- **Hosted verification pending:** Search by customer name; Search by relevant contact information; Search results respect authorization; No exposure of unauthorized records.
- **Implemented:** Search by consumer number where available (Works in the header search. Not confirmed for the customer list); Search by application reference (Works in the header search. Not confirmed for the customer list).

### Section 6. Application and subsidy management

#### 6.1 Application lifecycle

Where: `src/modules/applications`. Evidence: `case-work`, `operational-correctness` and `case-readiness` tests; smoke test.

- **Hosted verification pending:** Create application; Associate application with customer; View application list; View application details; Update permitted application information; Assign responsible staff; Maintain application reference number; Maintain internal workflow status; Maintain official status separately; Maintain status history; Maintain application notes; Maintain next actions; Maintain evidence requirements; Maintain application ownership.
- **Partially implemented:** Maintain relevant deadlines (Task dates, own targets and the official installation limit. Loan cases show no official limit).

#### 6.2 Application stages

Where: `scheme_stages`: 15 stages, 11 of them official. Evidence: `case-work.test.ts`; smoke test. Open: Sources: `/mnt/project-files/regulatory/`.

- **Hosted verification pending:** Customer registration (Customer onboarded (internal)); Document collection (Required files listed before Documents ready); Document verification (A person must verify each file before Documents ready); Application preparation (Part of Documents ready, not a stage of its own); Official application submission (Applied on National Portal); Vendor selection or agreement (Vendor selected, Feasibility recorded, Agreement uploaded, Agreement approved by customer); Installation (Installed on site (internal), Installation details submitted); Inspection (DISCOM inspected and net meter installed); Approval (DISCOM approval on portal); Subsidy processing (Central subsidy requested); Subsidy disbursement (Central subsidy received, State top-up claimed); Completion or authorized closure (Handed over (internal), or closed with a reason. Closure by the authority needs proof).

#### 6.3 Application workspace

Where: `(office)/applications`. Evidence: Application list, `case-readiness` and `case-work` tests; case page seen on 27 December. Open: Marked against the screens before the redesign.

- **Hosted verification pending:** Table view; Application search; Status filtering; Ownership filtering; Sorting; Application detail workspace; Document readiness; Associated tasks; Communication history; Complete activity timeline; Audit history; Recommended next action; Responsive layout.
- **Partially implemented:** Priority filtering ("Needs attention" and sort by urgency. No filter per priority).
- **Not started:** Deadline filtering (Task due dates can be filtered on Tasks only).
- **Deferred:** Pipeline or Kanban view if implemented (A stage list with counts is built. The board view is deferred in the roadmap).
- **Not applicable:** Saved views if implemented and reliable (Filters stay in the address, so a view can be bookmarked).

#### 6.4 Workflow safeguards

Where: `record_stage`, `set_application_status`, `docs/architecture.md`. Evidence: `case-work`, `operational-correctness` and `access-sweep` tests; smoke test steps 3 to 6.

- **Hosted verification pending:** Invalid status transitions prevented; Official status cannot be invented by AI; Required evidence enforced where applicable; Status changes attributed to the responsible user; Important status changes recorded in audit history; Application closure follows authorization rules; Closed applications do not leave misleading open tasks; Reopening behaviour is documented if supported (A reason is required. Cancelled tasks do not come back); Installation completion is distinct from subsidy completion; Application submission is distinct from official approval; Official approval is distinct from disbursement; No direct government portal integration claimed unless genuinely implemented.

### Section 7. Document management

#### 7.1 Document collection

Where: `api/applications/.../documents`, `src/modules/document-intelligence`. Evidence: `document-workspace` and `safe-output` tests; smoke test.

- **Hosted verification pending:** Upload documents; Associate documents with customers (Through the application); Associate documents with applications; Classify document types; Support intended file formats; Validate file size; Validate file type; Handle invalid uploads; Store documents securely; Retrieve authorized documents; Preview supported documents; Display upload history; Display document status; Maintain document ownership; Maintain document metadata.
- **Not applicable:** Handle unsupported previews gracefully (Only PDF, JPG, PNG and WebP are accepted, and browsers show all four).

#### 7.2 Document lifecycle

Where: `docs/document-intelligence.md`. Evidence: `document-review.test.ts`: processing and review are kept apart.

- **Hosted verification pending:** Missing; Uploaded; Awaiting review; Processing; Reviewed (Values are reviewed one by one; the file then becomes Verified or Rejected); Verified; Rejected; Replacement required (Shown when a rejected file has no newer one); Processing failure handled safely.

#### 7.3 Document review

Where: `(office)/documents`, `.../applications/[id]/documents`. Evidence: `document-review`, `operational-correctness` tests; smoke test.

- **Hosted verification pending:** Review queue; Application-level document checklist; Customer-level document visibility; Reviewer attribution; Rejection reason; Replacement workflow; Correction workflow; Re-verification workflow; Review history; Verified document can be corrected or rejected through an authorized process; Previously verified documents that become inconsistent trigger appropriate warnings; Incorrect document verification cannot silently allow unsafe workflow progression; Human review remains authoritative.
- **Partially implemented:** Review notes (Reasons for rejecting, reopening and setting a problem aside. Free notes belong to the application).

### Section 8. AI document intelligence

#### 8.1 Document extraction

Where: `document-intelligence/{gemini,service,pipeline}.ts`. Evidence: `extraction-pipeline` tests; real Gemini read 144 of 144 values, 0 of 32 readings failed. Open: No limit on the number of readings.

- **Hosted verification pending:** Gemini-backed extraction service; Configurable model selection; Server-side API key handling; Supported document input processing; Structured extraction output; Field-level extracted values; Field-level confidence indicators where available (The model's own confidence. It is not a measured probability); Extraction error handling; Invalid output handling; Retry behaviour; Processing status; Processing history; Safe handling of missing values; No fabricated extraction values; Synthetic documents used for evaluation; Actual Gemini integration tested separately from mocks (Run from a computer. The hosted app is in 22.4).

#### 8.2 Document intelligence interface

Where: `.../applications/[id]/documents`. Evidence: Walkthrough with a stand-in for Gemini; smoke test. Open: Marked against the screens before the redesign.

- **Hosted verification pending:** Side-by-side document preview and extracted fields; Clear original document context; Clear extracted-value presentation; Confidence indicators; Missing-field indicators; Inconsistency warnings; Comparison against application/customer records; Human correction; Human approval; Human rejection; Correction history; Processing failure presentation; AI suggestions visually distinct from verified information.
- **Implemented:** Responsive document review experience (Works at 390 px in a browser. Not seen on a phone or tablet).

#### 8.3 Validation intelligence

Where: `checks.ts`, `comparison.ts`. Evidence: `document-checks` and `document-workspace` tests; 18 of 18 problems found on synthetic cases.

- **Hosted verification pending:** Missing document detection; Missing required field detection; Inconsistent customer information detection; Application/document mismatch detection; Appropriate duplicate-document detection if supported (The same file cannot be added twice to one application (unique index)); Uncertain results escalated to humans; AI cannot independently verify documents; AI cannot independently alter official application status; Validation logic is explainable; Human decisions remain auditable.
- **Partially implemented:** Confidence-based review prioritisation if supported (Low confidence is marked on the value. The review list is not sorted by it).

### Section 9. AI application monitoring agent

#### 9.1 Operational monitoring

Where: `src/modules/monitoring`. Evidence: `monitoring-rules` tests; rules matched 47 of 47 synthetic cases. Open: Limit: the same team wrote cases and rules.

- **Hosted verification pending:** Identify stalled applications; Identify overdue tasks; Identify upcoming deadlines; Identify missing evidence; Identify blocked field operations; Identify applications requiring staff attention; Identify workflow inconsistencies; Prioritise operational risks; Provide understandable reasons for alerts; Recommend appropriate next actions; Assign or display responsible staff; Link alerts to source applications; Link alerts to source tasks.
- **Partially implemented:** Maintain monitoring history (Setting a reason aside is kept. When a reason first appeared is not).

#### 9.2 Action Centre

Where: `(office)/action-centre`, `(office)/monitoring`. Evidence: `notifications` and `monitoring-rules` tests. Open: The work is split: Action centre has own work and messages, Monitoring has the cases.

- **Hosted verification pending:** Overdue action grouping; Blocked work visibility; Missing evidence visibility (On Monitoring); Filtering by ownership (On Monitoring); Filtering by category (By reason, on Monitoring); Recommended resolution (Next step on each case); Navigation to underlying records; No duplicate misleading alerts (One message per person, task and save); Closed/resolved items handled correctly.
- **Partially implemented:** Centralised action queue; Urgent action grouping; Upcoming action grouping (On the Overview and Tasks, not in the Action centre); Filtering by urgency (Blocked or needs action. No filter per priority); Action detail; Resolution history (In the case history, not in the Action centre).

#### 9.3 Automation boundaries

Where: `monitoring/rules.ts`, `docs/architecture.md`. Evidence: `monitoring-rules` tests.

- **Hosted verification pending:** Deterministic business rules used where appropriate; AI used only where it adds meaningful value (AI words a summary only. The rules decide); Recommendations distinguished from official decisions; Consequential changes require authorized human action; Monitoring does not fabricate external government information; Manual official-status updates remain clearly identified; Alert generation is testable; Alert explanations are understandable to nontechnical staff.

### Section 10. Task management and team coordination

#### 10.1 Task management

Where: `src/modules/tasks`. Evidence: `field-work` and `case-work` tests; smoke test.

- **Hosted verification pending:** Create task; Assign task; View assigned tasks; View team tasks where authorized; Edit permitted tasks; Update task status; Set priority; Set due date; Associate task with application; Associate task with field visit where appropriate (A visit is a task with a visit day); Add task notes; Complete task; Block task; Reopen task if supported; Maintain task activity history; Filter and search tasks.
- **Partially implemented:** Associate task with customer where appropriate (Through an application only. A customer without one cannot have a task).

#### 10.2 Task workflow safeguards

Where: `set_task_status`, `task_automation` migration. Evidence: `field-work`, `task-automation` and access tests.

- **Hosted verification pending:** Blocked field task immediately becomes visible to relevant office staff; Blocked work does not wait until the due date to be escalated; Overdue tasks are accurately identified; Completed tasks do not appear as active; Tasks associated with closed applications are handled consistently; Duplicate task generation is controlled; Task ownership remains clear; Unauthorized staff cannot modify restricted tasks; Task changes are auditable.

### Section 11. Field technician experience

#### 11.1 Mobile-first technician workspace

Where: `src/app/field`. Evidence: Smoke test at phone size; `field-work.test.ts`. Open: Emulated phone only. Office contact is a name without a number.

- **Hosted verification pending:** Dedicated technician-facing experience; Role-appropriate navigation; Today's assigned work; Upcoming visits; Assigned customer information; Assigned installation information; Task priorities; Visit details; Installation checklist; Evidence requirements; Work completion; Blocked work reporting; Escalation to office; Visit notes; Visit history where authorized; Minimal unnecessary typing; Readable mobile typography; Responsive forms; Safe upload feedback; Clear success and failure feedback.
- **Implemented:** Photo upload (Works in a browser. Phone camera not tried); Large touch targets (Not measured on the current screens).

#### 11.2 Field visit management

Where: `save_task`, `set_task_status`, `review_task`. Evidence: `field-work.test.ts`.

- **Hosted verification pending:** Create field visit; Assign technician; Associate visit with application; Schedule visit; Display visit status; Record visit completion; Record blocked visit; Record required evidence; Maintain visit notes; Maintain visit activity history; Office staff can see technician progress; Technician can communicate operational blockers; Unauthorized technicians cannot access unrelated visits.
- **Not applicable:** Location or navigation integration only claimed if genuinely supported (Not built and not claimed); Offline support only claimed if genuinely implemented (Not built, and named as a limit).

#### 11.3 Field testing

Where: `scripts/smoke-test.ts`, `docs/smoke-test.md`. Evidence: Passes locally at phone size. Open: No person and no real phone yet.

- **Hosted verification pending:** Technician login tested; Technician navigation tested; Assigned visit tested; Checklist tested; Evidence upload tested; Blocked-work escalation tested; Completion tested; Mobile browser tested; Real-phone testing documented separately from responsive browser simulation (Recorded as not done in `docs/known-limitations.md`).

### Section 12. Customer communication workspace

#### 12.1 Communication history

Where: `src/modules/communications`. Evidence: `messages.test.ts`.

- **Hosted verification pending:** Customer communication records; Application-linked communication; Chronological message history; Communication type; Message status; Responsible staff attribution; Relevant case context; Search/filter communication history where supported; Appropriate authorization.

#### 12.2 Customer updates

Where: `communications/templates.ts`, 8 kinds of message. Evidence: `messages.test.ts`, smoke test.

- **Hosted verification pending:** Application status update templates; Missing-document reminders; Pending-action reminders; Field visit updates; Subsidy progress updates (Part of the application progress message); Delay explanations; Template preview; Human review; Copy-message functionality where supported; Message logging; Clear distinction between draft, copied, logged and sent; No unsupported automatic WhatsApp integration claims; No fabricated delivery confirmations.
- **Not started:** Escalation messages (No template. Staff would write one as a general follow-up).

#### 12.3 Language support

Where: `communications/{templates,message-check}.ts`. Evidence: `messages.test.ts` runs the wording check on every template. Open: In Hindi and Gujarati the check covers guarantees and subsidy promises only.

- **Hosted verification pending:** English communication; Hindi communication if implemented; Gujarati communication if implemented; Appropriate terminology; No unsupported claims about official subsidy status; No unnecessary customer personal information in messages.
- **Implemented:** Natural business-appropriate wording (As above for Hindi and Gujarati); Accurate translation (As above); Human review by a fluent reader before submission (Devanshi reported that they checked the templates on 27 December. No notes were kept).
- **Partially implemented:** Message templates remain editable where appropriate (Each message can be edited before saving. The office cannot change the templates).

#### 12.4 AI-assisted communication

Where: `communications/templates.ts`. Evidence: `messages.test.ts`. Open: AI-written drafts are an open decision.

- **Hosted verification pending:** Human approval before consequential communication; No autonomous sending without genuine integration and authorization; No fabricated dates, amounts or official decisions; Template-based fallback when AI is unavailable; Existing deterministic templates preserved where appropriate.
- **Not started:** Case-grounded draft generation if implemented (Drafts come from fixed templates filled with recorded facts, not from AI).
- **Not applicable:** Clear identification of AI-generated drafts (No AI-written drafts).

### Section 13. Ask SuryaFlow AI operations assistant

#### 13.1 Assistant workspace

Where: `src/modules/copilot`. Evidence: `copilot` tests, walkthrough. Open: Marked against the screens before the redesign.

- **Hosted verification pending:** Dedicated assistant interface; Suggested operational questions; Clear user input; Loading state; Error state; Empty state; Useful example queries; Readable response formatting; Relevant source links; Responsive interface.
- **Implemented:** Contextual conversation (Uses the open or named case. It does not remember earlier questions).

#### 13.2 Supported operational questions

Where: `copilot/intents.ts`: nine kinds of question. Evidence: `copilot` tests; real Gemini recognised 42 of 44 questions, 2 calls failed.

- **Hosted verification pending:** Which applications need attention today?; Which tasks are overdue?; Which documents are missing? (For one application); What is the current recorded status of a particular application? (Through the application summary); Summarise a particular customer case; Summarise current operational priorities (Through "What should we do next?").
- **Partially implemented:** Which applications are stalled? (Answered inside "needs attention", not alone); What work is assigned to a particular staff member? (Your own work or everyone's. Not a named colleague's); Which applications are approaching deadlines? (Inside "needs attention", when a limit is near).
- **Not started:** What field visits are upcoming?.

#### 13.3 Grounding and safety

Where: `copilot/{facts,check-summary,answer}.ts`. Evidence: `copilot` tests; `docs/copilot.md`.

- **Hosted verification pending:** Answers grounded in authorized application data; Source records identified; Relevant application links provided; User permissions respected; No unauthorized cross-customer data exposure; Facts separated from recommendations; Uncertain answers explicitly identified; Missing information acknowledged; No fabricated official status; No fabricated subsidy amount; No fabricated government deadlines; No fabricated processing-time promises; No unsupported autonomous actions; Human confirmation before consequential actions; Safe handling of model failures; Gemini configuration verified.
- **Implemented:** Real model behaviour tested separately from mocks (One run: 12 of 16 summaries shown, 21 of 21 sentences supported, as compared by Claude. The trick question got a failed call).

### Section 14. Operational analytics

#### 14.1 Application analytics

Where: `(office)/analytics`, `management_analytics`. Evidence: `metrics` and `analytics-view` tests against known rows; `docs/product/management-analytics.md`. Open: Owners only.

- **Hosted verification pending:** Application pipeline distribution; Applications by stage; Applications requiring attention; Completed applications; Stalled applications; Average stage duration if supported by reliable data; Workflow bottlenecks; Completion trends if sufficient data exists (Added and completed by week).
- **Partially implemented:** Deadline risk distribution (Passed limits and targets are reasons on Monitoring. No distribution).

#### 14.2 Document analytics

Where: `(office)/analytics`. Evidence: `metrics` and `analytics-view` tests.

- **Hosted verification pending:** Documents awaiting review; Document verification workload; Rejected documents.
- **Implemented:** AI-assisted review metrics where supported (Shows measured AI results. Not checked again for this list).
- **Partially implemented:** Missing document trends (Current counts only, no trend); Common document issues (Rejected and mismatched counts. Not ranked by kind); Document processing failures (In the AI history, not in Analytics).

#### 14.3 Task and field analytics

Where: `(office)/analytics`. Evidence: `metrics` and `analytics-view` tests.

- **Hosted verification pending:** Overdue tasks; Completed tasks; Blocked tasks; Team workload; Technician workload where authorized.
- **Partially implemented:** Field visit status (Counts field tasks by due date, not by visit day); Task completion trends (Total for the period, no trend); Field operation bottlenecks (Blocked and overdue field tasks. Reasons are not grouped).

#### 14.4 Analytics quality

Where: `docs/product/management-analytics.md`. Evidence: `metrics` and `analytics-view` tests: small samples are hidden below five records.

- **Hosted verification pending:** Metrics have documented definitions; Metrics use actual available data; Date ranges are clearly identified; Filters work correctly; Empty datasets are handled gracefully; Synthetic demo limitations are clearly labelled; No fabricated percentages; No meaningless decorative charts; No unsupported business-performance claims; Charts remain readable; Tables provide accessible alternatives where appropriate.
- **Not applicable:** Export functionality only claimed if implemented (Not built and not claimed. Only benchmark results can be downloaded).

### Section 15. AI benchmark and measurable automation

#### 15.1 Human baseline

Where: `public.benchmark_trials` (real project), `benchmark/results/`. Evidence: 12 rows: 6 by hand, 6 with AI help. Both copies have matching checksums. Open: Never reset, reseed or start a 13th case.

- **Fully verified:** Preserve all completed timed-case results; Verify the 12 human timed cases are saved; Do not overwrite human answers; Do not overwrite recorded timings; Maintain benchmark case identifiers; Maintain benchmark methodology; Preserve answer-file-closed conditions where applicable; Preserve baseline scores; Preserve original evaluation records; Document any missing or invalid baseline cases; Do not invent human timing results.

#### 15.2 AI-assisted evaluation

Where: `benchmark/results/`, `docs/benchmark.md`. Evidence: Files scored again give the same scores.

- **Fully verified:** Run the corresponding AI-assisted benchmark cases; Use comparable synthetic cases; Record actual processing time; Record human review/correction time where applicable; Record actual extraction results; Record actual missing-document detection; Record actual errors; Record false positives; Record false negatives; Record human corrections (0 of 72 values changed); Record model failures (0 of 32 documents); Record relevant processing cost if measurable (USD 0.0425 for the whole run at the paid price); Record actual model used; Record relevant evaluation configuration; Preserve benchmark results; Ensure reproducibility where practical.

#### 15.3 Evaluation metrics

Where: `src/modules/benchmark`, `docs/benchmark.md`. Evidence: `benchmark` tests.

- **Fully verified:** Average human processing time (181.5 s); Average AI-assisted processing time (28.5 s, with 23.9 s of review); Time saved per task (153.0 s per pair); Percentage time reduction (84.3%); Total measured time saved (918 s over six pairs (6 x 153.0 s)); Field-level extraction accuracy (144 of 144, AI alone); Missing-document precision (4 of 4); Missing-document recall (4 of 4); False-positive rate where appropriate (0 with AI, 1 by hand); Human correction rate (0 of 72); Processing failure rate (0 of 32); Processing cost per case if measurable (About USD 0.0035); Number of evaluated cases (12); Benchmark limitations.

#### 15.4 Benchmark integrity

Where: `docs/evaluation-methodology.md`. Evidence: Tests keep dataset v1 unchanged and hide answers during a round. Open: Case 1 was timed on earlier screens, case 3 had been opened before. Both are kept and disclosed.

- **Fully verified:** Human and AI results clearly distinguished; Automated processing time not confused with end-to-end human-assisted time; Human review time included where applicable; No selectively excluding failed cases without explanation; No fabricated time savings; No fabricated accuracy; No fabricated cost estimates presented as measurements; No benchmark leakage; No altering ground truth after seeing model output without documentation; No changing benchmark methodology silently; Results reproducible or auditable; Limitations honestly disclosed; Synthetic evaluation not represented as real-world customer validation.

#### 15.5 AI evaluation workspace

Where: `(office)/evaluation`. Evidence: `benchmark` tests; page seen locally with real result files. Open: The practice app has no timed rows: it uses another database.

- **Hosted verification pending:** Benchmark overview; Human baseline presentation; AI-assisted results presentation; Accuracy metrics; Time comparison; Failure cases; Correction requirements; Methodology; Evaluation limitations; Clear explanation of how savings were calculated; No unsupported commercial ROI claims.
- **Partially implemented:** Professional visual presentation (Marked against the screens before the redesign).

### Section 16. Notifications and activity history

#### 16.1 Notifications

Where: `src/modules/notifications`. Evidence: `notifications` tests. Open: Task events only.

- **Hosted verification pending:** Relevant operational notifications; Unread indicator; Notification centre; Navigation to source record; Read/unread behaviour; Appropriate role-based notification visibility; Blocked task notifications; No duplicate notification flooding; No misleading real-time claims if polling or realtime is not implemented (The app checks every 10 seconds, and the documents say so).
- **Partially implemented:** Important deadline notifications (Overdue work is a live count. No message when a date comes near).
- **Not started:** Missing evidence notifications where supported (Shown on Monitoring, not as a notification).

#### 16.2 Activity timeline

Where: `application_activity`, `task_events`. Evidence: `operational-correctness` and `field-work` tests.

- **Hosted verification pending:** Application activity history; Document activity history; Task activity history; Field visit activity history; Communication history; Responsible user attribution; Accurate timestamps (Shown in India time); Meaningful activity descriptions; Chronological ordering; Relevant record links.
- **Partially implemented:** Customer activity history (See 5.1).

### Section 17. Auditability, security and responsible AI

#### 17.1 Audit trails

Where: `audit_log`, `task_events`, `customer_message_events`. Evidence: Tests show that history cannot be edited, even with the server key.

- **Hosted verification pending:** Application status changes recorded; Document verification decisions recorded; Document corrections recorded; Document rejection reasons recorded; Task changes recorded; Field visit changes recorded; Important communication actions recorded; Authorized closure recorded; Responsible user identified; Timestamps recorded; Historical records cannot be silently rewritten through ordinary UI; Audit history remains readable to authorized users.

#### 17.2 Workflow safety

Where: Migrations `20261226001500`, `20261227002000`, `20261227110000`. Evidence: A test for each gap; blocked alert seen in the walkthrough.

- **Hosted verification pending:** Technician-blocked tasks immediately alert relevant office staff (Alert within 10 seconds while the office has the app open); Verified documents becoming inconsistent trigger warnings; Incorrectly verified documents can be rejected through an authorized correction workflow; Authority-related closure requires appropriate supporting evidence; Open tasks associated with closed applications are resolved or otherwise handled consistently.

#### 17.3 Data protection

Where: `docs/security.md`. Evidence: Access sweep; log tests; no key in the browser code. Open: Before real customers: consent, file deletion, paid Gemini plan.

- **Hosted verification pending:** Synthetic customer data used for demonstrations; No real customer documents included without authorization; Private storage access protected; API keys server-side; No service-role key exposed publicly; No sensitive environment variables logged; No sensitive information exposed in error messages; Appropriate data access restrictions; AI processing privacy assumptions documented.
- **Implemented:** Demo accounts separated from genuine production customers (A separate company. No real customer exists yet).

#### 17.4 Responsible AI

Where: `docs/security.md`, `docs/architecture.md`. Evidence: AI has no tools and no database access; `copilot`, `extraction-contract` and `messages` tests.

- **Hosted verification pending:** AI suggestions distinguishable from verified facts; Human approval for consequential actions; AI cannot submit official applications autonomously; AI cannot invent official approval; AI cannot invent subsidy disbursement; AI cannot silently change official status; AI cannot independently verify documents; AI cannot send unsupported communications autonomously; Model uncertainty handled safely (A person decides on every value. Hidden instructions in a document are not tested with real Gemini); Model errors handled gracefully; Human correction supported; AI limitations documented; External integrations accurately represented.

### Section 18. Settings and administration

#### 18.1 Workspace administration

Where: `(office)/settings`. Evidence: Access tests. Open: Marked against the screens before the redesign.

- **Hosted verification pending:** Team member visibility; Role information; Application configuration where supported; Administrative permissions enforced; Restricted settings hidden and protected from unauthorized users; No misleading settings that do not actually function.
- **Partially implemented:** Workspace information (Company name in the menu, office phone in Settings. No company page); User preferences (Own password only).
- **Not started:** Theme preferences where supported (Light only).
- **Not applicable:** Document configuration where supported (Required files belong to the published scheme version); AI configuration where appropriate (Set on the server with `GEMINI_MODEL`).

#### 18.2 Configuration transparency

Where: `README.md`, `docs/setup.md`, `docs/deployment.md`, `docs/troubleshooting.md`. Evidence: Read for this check.

- **Implemented:** Supported environment variables documented; Gemini model configuration documented; Supabase configuration documented; Render configuration documented; Demo credentials handled safely; Seed password behaviour documented; Existing accounts retaining old passwords during reseeding documented; No production secrets included in documentation.

### Section 19. Search, filtering and navigation

Where: List pages, `src/lib/search-params.ts`. Evidence: Search and filter tests; walkthrough.

- **Hosted verification pending:** Customer search; Application search; Task search; Document search where supported; Relevant search identifiers supported; Search results respect authorization; Application filters; Customer filters; Task filters; Document filters; Clear filter-reset behaviour; Sorting where relevant; Pagination where necessary; Direct links to records; Breadcrumbs where appropriate; Empty search results handled gracefully.
- **Implemented:** Browser navigation works correctly (Filters are in the address. Back and forward were not tested on every page); No broken links (Links in the walkthrough work. No full link check); No navigation dead ends (As above).
- **Partially implemented:** Global search (Applications only); Date filters where relevant (Analytics only).

### Section 20. Responsive design and accessibility

#### 20.1 Desktop

Where: All office pages. Evidence: Walkthrough at 1440 px; no sideways scrolling on the screens checked. Open: Marked against the screens before the redesign. Workstreams recheck their pages.

- **Hosted verification pending:** Consistent desktop layouts; Readable data tables; No unnecessary horizontal scrolling; Appropriate content width; Sidebar behaves correctly; Dialogs fit within viewport; Document previews remain usable; Dashboard hierarchy remains clear.

#### 20.2 Mobile

Where: All pages. Evidence: Walkthrough and smoke test at 390 px. Open: Marked against the screens before the redesign. Emulated only.

- **Hosted verification pending:** Mobile navigation; Responsive dashboards; Responsive forms; Responsive customer records; Responsive application details; Responsive document views; Mobile technician workspace; Touch-friendly controls; No clipped content; No inaccessible dialogs; No accidental horizontal overflow; Useful loading and error feedback.

#### 20.3 Accessibility

Where: `src/components`. Evidence: Scan passed on the first version, before the new screens. Open: Repeat in the quality pass.

- **Hosted verification pending:** Semantic HTML; Accessible labels (Browser tests find fields and buttons by their label); Keyboard navigation; Visible focus indicators; Sufficient colour contrast; Status not communicated by colour alone; Screen-reader-friendly controls (No screen reader was used); Accessible dialogs; Accessible forms; Accessible error messages; Appropriate touch target sizing; Reduced-motion support where applicable (`globals.css`); Automated accessibility checks where practical.
- **Not started:** Manual keyboard walkthrough.

### Section 21. Testing and regression validation

#### 21.1 Automated validation

Where: `tests/`, `scripts/smoke-test.ts`. Evidence: 382 of 382 at `2a7a7a9`; smoke test 11 of 11 at `82c3b8d`; walkthrough 16 of 16 on the redesign base. Open: Tests do not run on GitHub.

- **Partially implemented:** New UI regression tests where practical (Browser steps check texts and buttons, not appearance).
- **Fully verified:** TypeScript type checking; ESLint; Production build; Existing unit tests; Existing integration tests; Existing end-to-end walkthrough; New workflow tests; New authorization tests; New mobile workflow tests where practical; Benchmark-related tests; Error-state tests; Security-related tests; No silently skipped failing tests.

#### 21.2 Manual workflow testing

##### Owner journey

Where: `scripts/smoke-test.ts`, walkthrough. Evidence: Steps passed by scripted browser on a local copy. Open: A person still has to do this on the hosted app.

- **Hosted verification pending:** Sign in; View organization overview; Inspect operational priorities; Inspect application pipeline; Inspect analytics; Inspect AI evaluation; Review team activity; Sign out.

##### Office administrator journey

Where: As above. Evidence: Steps passed by scripted browser on a local copy.

- **Hosted verification pending:** Create customer; Create application; Upload documents; Review documents; Correct document issues; Assign work; Update permitted application status; Record evidence; Record communication; Resolve operational blockers (Tested by code; not part of the scripted journey).

##### Coordinator journey

Where: As above. Evidence: Steps passed by scripted browser on a local copy.

- **Hosted verification pending:** View assigned applications; Identify missing documents; Review application readiness; Monitor deadlines; Manage next actions; Update permitted workflow information; Escalate issues.

##### Field technician journey

Where: As above. Evidence: Steps passed by scripted browser on a local copy at phone size.

- **Hosted verification pending:** Sign in; View assigned work; Open assigned visit; Complete checklist; Upload evidence; Report blocked work; Complete permitted tasks; Confirm office visibility of updates.

#### 21.3 Error and edge-case testing

Where: `tests/`. Evidence: Named tests, unless noted.

- **Hosted verification pending:** Unauthorized route; Gemini unavailable; Invalid AI output; Document upload failure; Unsupported file; Missing document; Invalid workflow transition; Duplicate action (Two savers at once, repeated blocker, second reading); Empty dataset; No search results; Closed application with pending tasks; Inconsistent verified document; Blocked technician task.
- **Implemented:** Invalid login (Handled in code, no test); Missing environment variable (The app names the missing value (`env.ts`), no test); Database connection failure (An error page with retry. Not tested by stopping the database); Failed production build (Render keeps the previous version. Not tried); Safe recovery from errors (Retry on error pages. Not tested on every page).
- **Partially implemented:** Expired session (See 2.1).

### Section 22. Deployment and hosted validation

#### 22.1 Deployment configuration

Where: `render.yaml`, `docs/deployment.md`. Evidence: Practice app runs `0962e7c`. Open: The final release and the real project are open.

- **Hosted verification pending:** Correct Render service configuration; Correct build command; Correct start command; Required environment variables configured; Correct Supabase project (Practice project only); Correct Gemini API configuration.
- **Not started:** Correct selected release branch (Waits for the redesign and Devanshi's decision).
- **Fully verified:** Required database migrations identified (Two files, 14 migrations); Migration order verified (Tested locally. New code first, then both files in order); No production secrets exposed; Deployment rollback plan documented (No way back after the second SQL file); Stable fallback release preserved (`82c3b8d`, and the smaller release `3b3422a`).

#### 22.2 Hosted Supabase

Where: Practice project `suryaflow-rehearsal`. Evidence: Reported by Devanshi: all SQL files ran, `verify.sql` 6 of 6, both seeds finished. Open: No signed-in result yet. The real project still has the SQL of `main`.

- **Hosted verification pending:** Required migrations applied (Practice project only); Existing demo records preserved (Real project untouched. Not updated yet); Human benchmark records preserved (Real project untouched. Not updated yet); Authentication works; Role-based permissions work; Document storage works; Private document access works; Customer operations work; Application operations work; Task operations work; Field visit operations work; Communication operations work; Analytics queries work; AI evaluation records work.

#### 22.3 Hosted Render

Where: https://suryaflow.onrender.com. Evidence: Signed-out check on 27 December. Open: Needs Devanshi to sign in as each role.

- **Hosted verification pending:** Login works; Protected routes work (Ten pages and two API routes ask for sign-in. Role limits are not checked); Dashboard loads; Customer page loads; Application page loads; Documents page loads; Tasks page loads; Monitoring page loads; Communication page loads; Analytics page loads; Ask SuryaFlow loads; AI evaluation page loads; Field technician workspace loads; Settings page loads; No unexpected server errors; No unexpected browser errors; Refreshing protected pages works; Navigation between routes works.
- **Fully verified:** Deployment succeeds (Done by Devanshi from `0962e7c`); Application starts correctly (Sign-in page answers); Public URL works.

#### 22.4 Real integration verification

Where: `docs/smoke-test.md`. Open: Needs Devanshi.

- **Hosted verification pending:** Hosted document upload tested; Hosted document preview tested; Hosted AI-assisted workflow tested; Hosted role-specific workflows tested; Hosted benchmark presentation verified (The practice app will show the saved AI run, not the timed rows); Mobile browser verification completed; Hosted failures fixed and retested.
- **Fully verified:** Real Gemini API request tested (From a computer, not from the hosted app); Real Gemini document extraction tested (144 of 144 values, from a computer); Real-device verification completed or explicitly documented as not tested (Recorded as not tested); Cold-start or deployment limitations documented (The free plan sleeps after 15 minutes).

### Section 23. Synthetic demo environment

Where: `scripts/demo-data.ts`, `seed-documents.ts`. Evidence: Both seeds pass on an empty database; 16 demo cases and two document cases. At `27e93f3` a repeated seed added only what was missing, by the integration thread.

- **Hosted verification pending:** Realistic synthetic customer records; Realistic application pipeline; Applications at different stages; Missing-document examples; Verified-document examples; Rejected-document examples; Blocked-field-task examples; Communication-history examples; Stalled-application examples; Upcoming-deadline examples; Overdue-task examples; Upcoming-field-visit examples; Demo records remain internally consistent; Synthetic data clearly labelled; No real customer personal information; Demo reset or reseeding instructions documented; Demo accounts documented; Existing demo account password behaviour documented.
- **Implemented:** Demo environment remains stable for live evaluation (Practice app only. Rehearsal there is open).
- **Partially implemented:** Professional synthetic organization identity ("Demo Solar Installer (synthetic)"); Operational analytics supported by demo records (Few records per stage, so several times stay hidden below five); AI evaluation supported by actual benchmark results (The timed rows are only in the real project).

### Section 24. Product documentation

#### 24.1 README

Where: `README.md`. Evidence: Updated in `9056185`. Open: Recheck after the redesign.

- **Implemented:** Product overview; Target users; Core features; Architecture; Technology stack; Local setup; Environment configuration; Database setup; Migration instructions; Demo seeding instructions; Demo accounts; AI configuration; Benchmark instructions; Testing commands; Deployment instructions; Known limitations; Future roadmap (`docs/product/expansion-roadmap.md`).
- **Partially implemented:** Business problem (Short).

#### 24.2 Architecture documentation

Where: `docs/architecture.md`, `docs/decisions.md`, `docs/copilot.md`. Evidence: Read for this check.

- **Implemented:** System architecture diagram; Frontend architecture; Backend/data architecture; Supabase relationships; Authentication flow; Authorization model; Document processing flow; AI integration flow; Benchmark methodology; Deployment architecture; Important design decisions; Trade-offs.
- **Partially implemented:** Monitoring flow (As above); Field operations flow (Rules are described, there is no flow); Communication flow (As above).

#### 24.3 Product documentation

Where: `docs/decisions.md`, `docs/product/`. Evidence: Read for this check.

- **Implemented:** Problem breakdown; Role definitions; Core workflows; Feature inventory (This checklist); Scope decisions; Known limitations; Future roadmap.
- **Partially implemented:** Product vision (In the project notes, not in the repository); Stakeholder definitions (Roles only); Business assumptions (Short list in the architecture document and the one-page note. No register); Terminology glossary (Word list for screens in `redesign-contract.md`. No glossary for readers); User journey documentation (As test steps in `smoke-test.md`).

#### 24.4 Engineering handover

Where: `docs/deployment.md`, `docs/live-change-guide.md`, `docs/known-limitations.md`. Evidence: Read for this check.

- **Implemented:** Migration instructions; Environment variable names; Local setup instructions; Deployment instructions; Testing instructions; Known issues; Deferred functionality; Security considerations; Benchmark data protection; Recovery instructions; Important implementation locations; Live-change development guidance.
- **Partially implemented:** Release branch documented (Names `82c3b8d`, not yet the redesign).

### Section 25. Novixa labs submission package

#### 25.1 Working product

Where: Practice app, `docs/submission-checklist.md`. Evidence: Local checks pass.

- **Hosted verification pending:** Stable deployed URL (The practice app runs. The link to submit is not decided); Working demo environment; Core operational workflow functional; AI automation demonstrable; Benchmark results available; No critical defects; Stable fallback release retained.
- **Not started:** Working authentication (No signed-in check on the hosted app); Demo credentials available for submission (Send them privately, never in the repository).

#### 25.2 One-page assessment note

Where: `docs/NOVIXA_ASSESSMENT_NOTE.md`, 578 words. Evidence: Read for this check. Open: Devanshi reads it aloud once, and recheck after the redesign.

- **Implemented:** How the problem was broken down; Main operational pain points identified; Product architecture decisions; Key assumptions; Government portal integration assumption (Named as cut, with the reason); Synthetic data assumption; AI automation approach; Human verification approach; Measured benchmark results; What was deliberately cut; Why those features were cut; What would be built next; Important limitations; Clear distinction between implemented and future capabilities.

#### 25.3 Demo script

Where: `docs/DEMO_WALKTHROUGH.md`: 9 minutes, 13 steps. Evidence: Rehearsed locally with a stand-in for Gemini. Open: Rewrite after the redesign and rehearse on the submitted version.

- **Implemented:** Exact navigation documented; Expected result documented; Required demo data identified; Backup route available if practical ("If something fails"); Unsupported features removed from the script.
- **Partially implemented:** Business problem; Operations dashboard; Customer record; Application lifecycle; Document upload; AI document extraction; Human verification; Application monitoring; Task management; Field technician workflow; Customer communication; Ask SuryaFlow; AI evaluation; Limitations and next steps (Said beside the results, no step of its own); Feature verified on the submitted version.
- **Not started:** Operational analytics (Not in the script); Architecture and design decisions (Not in the script).

#### 25.4 Live-change readiness

Where: `docs/live-change-guide.md`: five exercises and likely questions. Evidence: Written. Open: Devanshi has not practised yet. Start with exercises 1 and 5.

- **Hosted verification pending:** Understand application architecture; Understand shared component architecture; Understand database schema; Understand migrations; Understand business-rule implementation; Understand AI integration; Understand benchmark calculations; Understand role-based authorization; Understand how to add a field; Understand how to add a filter; Understand how to adjust a workflow rule; Understand how to change UI presentation; Understand how to run tests; Understand how to safely make and revert changes; Understand which features were AI-assisted and how they were verified.

#### 25.5 AI chat history

Where: `docs/ai-collaboration.md`, `docs/submission-checklist.md`. Evidence: The conversation index and cleaning steps are written. Open: Only Devanshi can export the history.

- **Partially implemented:** Preserve relevant Claude conversations (Still in the project. Not exported); Preserve chronological development decisions (Index by date); Preserve architecture decisions (`docs/decisions.md`); Clearly distinguish prompts, generated work and human verification (Described in the document. Devanshi has to confirm "What I did"); Explain how AI-assisted implementation was reviewed and tested (As above).
- **Blocked:** Preserve relevant ChatGPT conversations; Preserve relevant AI-assisted engineering history; Preserve debugging discussions; Preserve benchmark methodology discussions; Redact API keys; Redact credentials; Redact private personal information; Exclude unrelated conversations; Package history in a readable format; Verify that the submitted history accurately represents development.

#### 25.6 Submission email

Where: Draft in the project. Evidence: Drafted. Open: Devanshi sends it.

- **Implemented:** No exaggerated claims; No unsupported production-readiness claims.
- **Partially implemented:** Professional subject; Concise project introduction; Demo access instructions; One-page note; AI evaluation summary; Known limitations where relevant.
- **Not started:** Hosted URL; Repository access if appropriate (The repository is private); AI chat history; Availability for live walkthrough.

### Section 26. Future roadmap and intentionally deferred features

Where: `docs/product/expansion-roadmap.md`. Open: None is in the submission.

- **Deferred:** Official government portal integration, subject to verified access and authorization (Ruled out unless an authorised interface exists); Real WhatsApp Business integration; Automated customer messaging with proper consent; Customer self-service portal; Customer application-status tracking; Advanced installation scheduling (Visits with a day and time are built); Technician route optimisation; Geographic operations view; Inventory and equipment management; Solar equipment procurement tracking; Invoice and payment management; Vendor management; Advanced SLA management; Advanced team performance reporting (Workload per person is in Analytics); Multi-organization SaaS onboarding (Data is separated per company. Sign-up is not built); Subscription and billing management; Advanced multilingual interface; Offline-first technician support; Native mobile application; Advanced document fraud detection; Advanced AI orchestration; Automated anomaly detection (Fixed rules are used instead); Enterprise integrations; Production-scale observability; Advanced data-retention controls (Deleting files is needed before real customers).

### Section 27. Release selection and integration

Where: Summary, point 11. Evidence: Release comparison of 27 December, updated for `82c3b8d` and the redesign.

- **Partially implemented:** Submission readiness (Assessed. The redesign is not finished).
- **Fully verified:** Features present in smaller release; Features present in full release; Missing functionality in each; Database migration differences; UI differences; Security differences; Test coverage; Hosted deployment dependencies; Benchmark compatibility; Documentation compatibility; Known defects; Integration complexity; Rollback risk; Remaining manual verification.

### Section 28. Final product quality gate

#### Critical gates

Where: Sections above. Evidence: Local checks.

- **Hosted verification pending:** Core application works on the selected release (Local only, and the release is not final); Authentication works (Local; hosted open); Authorization works (Local; hosted open); Customer management works (Local; hosted open); Application management works (Local; hosted open); Document management works (Local; hosted open); AI document automation works or its limitations are accurately disclosed (Measured with real Gemini; hosted open); Human baseline benchmark results are preserved; Actual AI benchmark results are recorded; Time-saving calculations are evidence-based; Critical workflow safeguards work (Local; hosted open); No critical security issue remains (None known); Production build passes; Hosted deployment works (Practice app answers. No signed-in check); One-page note is complete (Written. Devanshi has to approve it); Demo script matches the submitted release (Matches the version before the redesign); Stable fallback exists.
- **Not started:** AI chat history is packaged.

#### Exceptional product gates

Where: Sections above. Open: Marked against the screens before the redesign.

- **Partially implemented:** Premium, cohesive visual identity; Professional information architecture; Excellent dashboard hierarchy; Unified customer workspace; Refined application management; Flagship document intelligence experience; Intelligent monitoring experience; Professional communication workspace; Contextual AI assistant; Meaningful analytics; Mobile-first field operations; Consistent loading, error and empty states; Accessible interactions; Commercially credible demo environment (The new examples are not in the practice project yet); Clear technical documentation.
- **Not started:** Confident live walkthrough readiness (Devanshi has not practised).

#### Honesty gates

Where: `docs/known-limitations.md`, `docs/NOVIXA_ASSESSMENT_NOTE.md`. Evidence: Read for this check. Repeat on the final texts.

- **Fully verified:** No fabricated benchmark results; No fabricated AI accuracy; No fabricated time savings; No fabricated customer data represented as real; No unsupported government integration claims; No unsupported WhatsApp integration claims; No unsupported real-device testing claims; No unsupported production-readiness claims; No unsupported AI autonomy claims; No unsupported test-pass claims; Known limitations clearly documented.
