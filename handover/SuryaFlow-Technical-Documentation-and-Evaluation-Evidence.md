# SuryaFlow

**Technical Documentation and Evaluation Evidence**

29 December 2026. Application code `8ccbe52`, branch `claude/project-thread-ycu371`. All data is synthetic.

---

# Status at a glance

The web application is the deliverable. All data is synthetic. Terms used in this report:

| Area | Status |
| --- | --- |
| Features | Implemented in source code; per-feature status in the repository register |
| Automated tests, build | Passed locally on `8ccbe52` |
| Browser workflows | Verified locally, not on the hosted copy |
| AI benchmark | Recorded 26 and 27 December on synthetic documents; raw files in the repository |
| Hosted sign-in page | Verified directly on 29 December |
| Hosted Overview, AI Evaluation | Reported by the developer |
| Hosted Monitoring and other signed-in pages | Not verified |
| Hosted AI reading | Not verified |
| Hosted deployed commit | Not independently confirmed at the time of documentation |
| Hosted database performance | Timeouts seen; fix not verified |

## Database timeouts

Present in the code: a limit of four parallel signed-in queries (`src/lib/supabase/limit-fetch.ts`, unit tested) and
`supabase/tune-free-plan.sql` (longer time limit, less query planning). Verified locally: the walkthrough passes with
them, and planning time fell by about a third with the settings. **Hosted verification: none that is conclusive.** A desktop
run against the hosted database still logged failed counts after the request limit; whether the settings were already
applied then is not known.

---

# Architecture

One Next.js 16 application (React, TypeScript, Tailwind, shadcn/ui) with Supabase for PostgreSQL, sign-in and private
files, and Gemini for AI. It runs as a web application on Render. There is no separate AI service. Detail and the data model: docs/architecture.md.

## System

```mermaid
flowchart LR
  U["Office (browser) and technician (phone)"] --> P["proxy.ts: session, script policy"]
  subgraph R["Render: Next.js server"]
    P --> S["Pages and server actions"]
    P --> API["Routes: upload, AI, notifications"]
    S --> Q["Signed-in queries: at most 4 at once"]
  end
  Q -- "as the signed-in person (row-level security)" --> DB[("Supabase PostgreSQL")]
  S --> A["Supabase Auth"]
  API -- "server key, after an access check" --> F[("Private storage")]
  API --> G["Gemini API"]
```

**Request flow.** Sign-in cookie → member and role loaded → reads run as that person, so the database filters rows →
writes are validated with Zod and go through database functions that check role, company and rules and write history.

**Who decides what.**

| Kind | Examples | Decides anything? |
| --- | --- | --- |
| AI output (Gemini) | Copied document values, suggested type, worded summaries and drafts | No. A person accepts or discards it |
| Fixed rules (no AI) | Value comparison, stage checks, monitoring reasons, automatic tasks, message templates | Flags and blocks, within the database rules |
| People | Accepting values, verifying documents, recording stages, sending messages | Yes |
| Government status | Stage and portal number, typed by staff with a source | SuryaFlow only records it |

There is **no integration** with the PM Surya Ghar portal, a DISCOM, a bank or any government database.

**Boundaries.** The secret key is read only on the server. The model has no tools and no database access; it returns
text that code validates.

## AI extraction

```mermaid
flowchart LR
  A[Upload] --> B[Type from content, 8 MB limit] --> C[Gemini copies printed values]
  C --> D[Schema check and masking] --> E[Fixed rules compare with application]
  E --> F[Person accepts or corrects] --> G[Person verifies or rejects]
  C -. fails .-> H[Person types values] --> E
```

## Application lifecycle

Stages belong to a versioned scheme and are recorded in order (optional ones may be skipped). An official stage
needs a source and evidence. Status is separate from stage.

```mermaid
stateDiagram-v2
  [*] --> Open: application created
  Open --> Open: record next stage (documents verified)
  Open --> OnHold
  OnHold --> Open
  Open --> Completed
  Open --> Withdrawn
  Open --> ClosedByAuthority: with evidence
  ClosedByAuthority --> Open: reversed, with evidence
  Completed --> Open: reopen
  Withdrawn --> Open: reopen
```

The diagram is simplified; the database functions hold the exact rules.

---

# AI automation and evaluation

**Status of the AI today.** Implemented and measured once on synthetic data. Whether the hosted copy reads a document now is
**not verified**; typing values by hand works as the fallback (verified locally). The recorded model `gemini-3.5-flash-lite`,
prompt `2026-12-26.1` and contract `2` are the ones in the current code.

## Capabilities

| Capability | Replaces | In → out | Checks and human boundary | If it fails | Evidence |
| --- | --- | --- | --- | --- | --- |
| Document reading | Typing and comparing values | Bill, ID or bank proof → fields | Strict schema, masking, fixed rules; a person accepts every value and verifies | Type by hand | **Benchmark below** |
| Type suggestion | Picking the type | File → type | Person chooses | Choose it | Not measured |
| Ask SuryaFlow | Searching and summarising | Question → linked facts and summary | Code picks facts; unsupported sentences are refused | Facts only | One run, earlier prompt |
| Case summary | Explaining a stuck case | Rule results → short text | Rules decide state and next step | Rule wording | Not measured |
| Message wording | Writing updates | Recorded facts → draft | Wording checks; staff review and send | Fixed template | Not measured |

Monitoring, automatic tasks, value comparison and message templates are **fixed rules, not AI**.

## Benchmark (recorded 27 December 2026, not rerun)

- **Data:** 12 synthetic cases, 32 documents, printed English; 2 clean, 4 scan-like, 6 photo-like. Answers fixed in advance.
- **Method:** 6 matched pairs; one case by hand, one with AI help, same documents, form and checklist. The clock runs
  from **Start** to **Submit** and includes AI wait and review.
- **Participant:** one person, who also directed the product.
- **Accuracy:** a value is correct when it matches the prepared answer. A problem is found when it matches an expected one.

| AI alone, no review | Result |
| --- | --- |
| Field extraction accuracy (the model) | 144 / 144 |
| Incorrect or missing fields | 0 / 144 |
| Failed document readings | 0 / 32 |
| Problem detection (fixed rules on those values): precision, recall | 18 / 18, 18 / 18 |
| Time per case | 5.8 s average (3.6 median, 1.7 to 28.3, as noted at the time; the saved file keeps only the average) |

| Per case | By hand (6) | With AI help (6) |
| --- | --- | --- |
| Automation time | – | 4.6 s |
| Human time | 181.5 s | 23.9 s review |
| Total | 181.5 s | 28.5 s |
| Values correct | 67 / 72 | 72 / 72 |
| Problems found | 4 / 9, 1 false alarm | 9 / 9 |
| AI values the person changed | – | 0 of 76 shown |

Time saved per case = 181.5 − (4.6 + 23.9) = **153.0 s**; (181.5 − 28.5) ÷ 181.5 × 100 = **84.3%**. Sensitivity and deviations: benchmark.md.

**Projection, not an observation:** hours saved a month = 153 × cases ÷ 3600. At an assumed 40 cases, about 1.7 hours
of checking. It excludes collecting, uploading and follow-up.

**Limitations.** A small controlled synthetic evaluation with one participant who helped direct the product; not a
field study. Installer productivity is unmeasured, and a perfect sample does not guarantee production accuracy. No document-level failure was seen, so correction time and error catching are untested. Real scans,
handwriting and Gujarati text are untested. Nothing here is a customer outcome.

## Other evidence

| Kind | Result |
| --- | --- |
| Monitoring rules, 47 synthetic cases, rerun 29 December | 47 / 47. The same design wrote rules and answers |
| Ask SuryaFlow without Gemini, rerun 29 December | Fixed phrases recognised 16 of 63 questions, all 16 rightly; expected facts 134 / 134 |
| Ask SuryaFlow with real Gemini, once, earlier prompt | 42 / 44 recognised, 12 / 16 summaries. Raw output is not in the repository |
| Live integration | An earlier hosted version read a document with real Gemini. Not repeated on this version |
| Unit tests | Cover validation and fallbacks with a stand-in; they are not accuracy evidence |

## Reproduce

Put `GEMINI_API_KEY` in `.env.local`, then `npm run eval:extraction` (about 3 minutes, scores only) and
`npm run eval:copilot`. `npm run eval:monitoring` needs the local database. For timed cases, a new participant opens
**AI Evaluation → Start a timed case** on a fresh database; do not overwrite the existing results.

---

# Testing and quality report

29 December 2026, Linux container, Node 22, local Supabase, application code `8ccbe52`. Logs: evidence/test-results.

All runs: 29 December 2026 on application code `8ccbe52`, local, unless noted.

| Test group | Result | What it does not show |
| --- | --- | --- |
| `npm run check`: types, lint, unit and database tests, build | 550 tests in 45 files pass | Not 550 verified features |
| `npm run test:smoke`, scripted browser | 11 / 11 | Nothing about hosted speed |
| `scripts/hosted-check.ts --local`, four roles | 28 / 29. AI reading failed: no Gemini key; typed values then passed | A phone-sized window is not a real phone |
| `node --test` in `desktop/` (commit `b0c7345`) | 4 / 4 | Helper functions only |
| `npm run eval:monitoring` | 47 / 47 synthetic rule cases | Rules match prepared answers, not an installer's real work |
| `npm audit --omit=dev` | 0 known vulnerabilities | Not a security audit |
| Desktop packaging | Built on the developer's Windows laptop | Not verified elsewhere |

## Verification matrix

| Area | Status | How verified | Result | Evidence |
| --- | --- | --- | --- | --- |
| Sign-in | Implemented | Tests, browser | Pass locally | walkthrough |
| Authorisation | Implemented | Access tests, sweep of tables and functions, browser | Pass locally | `tests/access-*.test.ts` |
| Database | Implemented | Built from migrations | Pass locally; hosted timeouts | |
| Storage | Implemented | Tests, browser upload | Pass locally | |
| Create and edit records | Implemented | Tests, browser | Pass locally | smoke |
| Stage transitions | Implemented | Tests, browser | Pass locally | smoke |
| AI extraction | Implemented | Benchmark (27 Dec) | See AI report | |
| Ask SuryaFlow | Implemented | Rules evaluation, browser without AI | Pass locally | |
| Notifications | Implemented | Tests, browser | Pass locally | walkthrough |
| Search | Implemented | Tests, browser | Pass locally | |
| Reporting | Implemented | Tests, pages opened | Pass locally | |
| Web build | – | `next build` | Pass | check |
| Hosted web | Partly verified | Direct check: sign-in page and redirect. Developer reported Overview and AI Evaluation load | Monitoring never confirmed; signed-in pages not independently checked | deployment section |
| Hosted AI reading | Not verified | No current reading observed | An earlier version read a document (developer practice run) | |
| Real phone, Safari, Firefox, screen reader | Not verified | – | – | |

The 550 tests are automated code checks, not 550 verified features. Feature status is in the inventory.

## Defect found on 29 December

Page queries exceeded Supabase's 8-second limit on the free database (error `57014`). Locally, one Overview load
spent about 1.3 s planning and 0.3 s running. Mitigations: `supabase/tune-free-plan.sql` and a limit of four parallel
requests. That these cure the hosted case is **not confirmed**.

---

# Security and privacy

Full notes: docs/security.md. These are mechanisms in a prototype, checked by local tests. There was **no external security audit**, and no production or
regulatory compliance is claimed. All data is synthetic.

| Area | State |
| --- | --- |
| Row-level security | On every table; signed-out visitors have no table access |
| Authentication, roles | Supabase Auth; roles checked in the database and again in pages and routes |
| Service key | Server only (`src/lib/supabase/admin.ts`), never in the browser build |
| Files | Private bucket, 15-minute links, type read from content, 8 MB limit |
| Session and scripts | HTTP-only cookie, HTTPS in production, per-request script policy, no framing |
| Logs | No file contents, keys or provider replies |
| AI data | Whole document files go to Google for reading; typed questions may contain names. Summaries use placeholders |
| Secret scan | Pattern search of the submission branches and git history for Google, Supabase and Groq keys: no match |
| Dependencies | `npm audit --omit=dev`: 0. |
| Demo data | Synthetic only; identity and account numbers kept as last four digits |

**Missing:** retention and deletion procedures, backups, monitoring.

**Before real customers:** a legal and privacy review; paid AI plan and privacy review; consent wording and retention agreed with a lawyer;
customer erasure; backups.

**Sharing demo credentials:** send the demo password privately, never in the repository; share only practice
accounts; change the password after the review.

---

# Deployment and maintenance

## Configured (in `render.yaml` and Supabase)

The Render dashboard itself was not inspected; a developer screenshot showed a successful manual deploy of `8a8a413`.

| | |
| --- | --- |
| Host | Render free web service, Singapore, `render.yaml`, automatic deploys off |
| Branch | `claude/project-thread-ycu371` (set by the developer on 29 December) |
| Build, start | `npm ci --include=dev && npm run build`, `npm run start` |
| Health check | `/login` |
| Database | Supabase free practice project `suryaflow-rehearsal` |
| Variables | `NODE_VERSION`, the two `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY` |

**Migrations:** back up, run new SQL files once and in order, then `supabase/verify.sql`, then deploy.
**Migration status:** the developer reported that `update-20261228.sql` and `verify.sql` ran without errors, all checks true.

**Rollback:** set the branch to `claude/project-thread-9zs1nq` (`82c3b8d`) and deploy. SQL is not undone; that version
ran against the updated database in a local test.
**Logs:** Render **Logs**; Supabase reports.

**Free-tier limits:** the server sleeps when idle; a Supabase project pauses after about a week of inactivity; small
database compute has caused timeouts; Gemini has daily quotas.

## Observed on 29 December

| Time (IST) | Observation | Source |
| --- | --- | --- |
| 10:36 to 10:50 | Page queries cancelled after 8 seconds (`57014`) | Render logs (developer screenshots) |
| about 11:50 | Overview loads after the settings file was run | Developer report |
| 12:11 to 12:13 | 502, no running instance; recovered by itself. Cause unknown | Screenshot and direct checks |
| 12:33 | Sign-in page 200 after a 37-second cold start; signed-out pages redirect to sign-in | Direct check |

## Recommended, not configured

Paid database compute and backups; uptime and error monitoring; CI running `npm run check`; monthly dependency
updates; a signed desktop release with a version bump and new checksums for each build (there is no auto-update).

---

# Known limitations

Detail: docs/known-limitations.md.

## Before external production use
- Hosted database performance is not verified: queries timed out on the free plan, and the fix is unconfirmed.
- Current hosted AI reading is not verified.
- AI accuracy on real documents, Gujarati text and handwriting is unknown.
- No production backup or monitoring.
- Retention and erasure are incomplete; a consent record is not a legal agreement.
- Free Gemini may use submitted content; a privacy and legal review and a paid plan are needed.
- The desktop experiment needs the database secret key, so it cannot be distributed.

## Before broad rollout
- Real phone, other browsers, screen reader and accessibility checks.
- No password-reset email; notifications appear inside the app only.
- No CI/CD pipeline.
- Page queries are expensive to plan and need optimisation.

## Future scope (none of this exists)
Excel import, customer portal, sending messages, payment tracking, government or DISCOM integration, forecasting,
offline use.

---

# Installation and setup

## Web

Needs Node.js 22, Git, Docker (for a local database) or a Supabase project.

```bash
git clone https://github.com/devanshithakkar777-hue/SuryaFlow.git
cd SuryaFlow
git checkout claude/project-thread-ycu371
npm ci
npx supabase start          # local database; needs Docker
npx supabase db reset       # builds it from supabase/migrations; erases local data
cp .env.example .env.local  # then fill it in
npm run seed:demo           # synthetic installer, 16 applications, four accounts
npm run seed:documents      # sample documents to review
npm run dev                 # http://localhost:3000
```

| Variable | Secret | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Project address; fixed at build time |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No | Access as the signed-in person; fixed at build time |
| `SUPABASE_SECRET_KEY` | Yes | Accounts, file links, saving AI results |
| `GEMINI_API_KEY` | Yes | Optional; without it values are typed by hand |
| `GEMINI_MODEL` | No | Optional, default `gemini-3.5-flash-lite` |
| `SEED_PASSWORD` | Yes | Demo seed only, 10+ characters |

A hosted database is set up with the SQL files in order: migrations, deployment.

Build and test: `npm run build && npm start`; `npm run check` (types, lint, tests, build; needs the local database);
`npm run test:smoke` (app running without a Gemini key). More: setup, troubleshooting.

---

# Release manifest

| | |
| --- | --- |
| Product, version | SuryaFlow 0.1.0 |
| Documentation date | 29 December 2026 |
| Repository | https://github.com/devanshithakkar777-hue/SuryaFlow (private) |
| Web branch | `claude/project-thread-ycu371` |
| Application code commit | `8ccbe52` |
| Documentation commits | Those after `8ccbe52`; they change only `docs/`, `handover/` and `scripts/build-handover-pdf.mjs` |
| Desktop branch (secondary) | `claude/project-thread-412nd3`, `b0c7345`, unmerged |
| Web address | https://suryaflow.onrender.com |
| Hosted deployed commit | **Not independently confirmed at the time of documentation.** Last seen in Render: `8a8a413`, 10:48 IST 29 December, which predates the request limit in `8ccbe52` |
| Test environment | Linux container, Node 22, local Supabase |
| Benchmark date | 26 December (AI alone, 19:16 UTC) and 27 December 2026 (timed cases) |
| Database | Migrations through `20261228090000`; hosted files through `update-20261228.sql` |
| Runtime | Node.js 22; Supabase; optional Gemini key. Desktop: Windows x64, internet |
| Tests | 550 automated, 11/11 smoke, 28/29 local walkthrough, 4/4 desktop helpers |
| Limitations | Known limitations |
| Release approval | **Not yet approved by the developer** |

Desktop files and checksums: appendix. Not a submission deliverable.

---

# Appendix: test logs and results

## check-2026-12-29.txt

```text
Test Files  45 passed (45)
      Tests  550 passed (550)
   Duration  24.61s (tests 95%, import 4%, transform 1%)
```

## smoke-2026-12-29.txt

```text
> tsx --env-file=.env.local scripts/smoke-test.ts

passed  A signed-out visitor only sees the sign-in page
passed  Office admin adds a customer and an application
passed  A stage is refused while its documents are not verified
passed  Office admin uploads, types and verifies three documents
passed  Office admin records the internal stage but is not offered the official one
passed  Coordinator needs evidence for an official stage, then records it
passed  Coordinator gives the technician a task
passed  Technician does the task on a phone and cannot open office pages
passed  Coordinator checks the finished work and accepts it
passed  Owner sees who did what, and saves a customer message made from recorded facts
passed  Signing out ends the session
11 of 11 steps passed. Added the synthetic customer "Smoke Test hhgcaaba".
```

## walkthrough-local-2026-12-29.txt

```text
Checking http://localhost:3000. This takes about 5 minutes.

Passed      Access: The app answers, and a signed-out visitor only sees the sign-in page
            First answer after 0 s.
Passed      Access: All four roles sign in, and page scripts cannot read the session
Passed      Access: A wrong password is refused
Passed      Access: Pages carry the security settings, and a script that was added to a page does not run
Passed      Office: Office admin adds a customer and an application
Passed      Office: A stage is refused while its documents are not verified
Passed      AI documents: A synthetic bill is uploaded, stored and shown again
Failed      AI documents: Gemini reads the bill
            Two readings failed. The app says: The last reading failed. AI reading is not set up on this server. Type the values by hand.
Passed      AI documents: A fixed rule finds the wrong consumer number, and the bill cannot be verified
            With values typed by hand, because the AI reading did not work.
Passed      AI documents: A person corrects the application, the problem goes away, and the bill is verified
Passed      AI documents: The measured evaluation opens and says what it does not show
Passed      Office: Office admin verifies the identity and bank documents, then records the stage
Passed      Office: Coordinator gives the technician a visit
Passed      Field: Technician opens the visit on a phone and sees the site
Passed      Field: Technician reports the visit as blocked, and the office is told without reloading
            Notice after 8 s.
Passed      Field: Technician continues, adds a photo and finishes
Passed      Field: Coordinator sees the note and photo, and accepts the work
Passed      Office: Coordinator reviews a customer message made from recorded facts
Passed      Management: Owner opens every page
            26 pages.
Passed      Management: Owner sees what needs action, where cases wait and who did what
Passed      Management: The history of the case names everyone who worked on it
Passed      Management: Ask SuryaFlow answers from the records
Passed      Permissions: Technician cannot open any office page or download, also not by direct link
            29 pages and 2 downloads.
Passed      Permissions: Office admin and coordinator cannot open the owner's or the technician's pages
Passed      Permissions: Office admin, coordinator and technician can open all of their own pages
Passed      Permissions: Direct links open the right record, and a link to nothing says so
Passed      Tidy up: Coordinator withdraws the test application
Passed      Access: Signing out ends the session
Passed      Access: The browser reported no errors on any page

28 passed, 1 failed, 0 not tested.
```

## Monitoring rules, summary


Run on 2026-12-29T06:37:28.504Z with 47 synthetic cases. 47 matched exactly.

The same design produced the rules and the expected answers. The result shows that the rules work as written,
not that they suit a real installer's office. Human review time was not measured.

| Measure | Expected | Found | False positives | False negatives | Precision | Recall |
| --- | --- | --- | --- | --- | --- | --- |
| Case flagged at all | 26 | 26 | 0 | 0 | 100% | 100% |
| Case blocked | 7 | 7 | 0 | 0 | 100% | 100% |
| official_deadline | 6 | 6 | 0 | 0 | 100% | 100% |
| document_conflict | 1 | 1 | 0 | 0 | 100% | 100% |
| blocked_task | 2 | 2 | 0 | 0 | 100% | 100% |
| documents_unchecked | 1 | 1 | 0 | 0 | 100% | 100% |
| unresolved_finding | 1 | 1 | 0 | 0 | 100% | 100% |
| rejected_document | 2 | 2 | 0 | 0 | 100% | 100% |
| overdue_task | 3 | 3 | 0 | 0 | 100% | 100% |
| inactive_owner | 1 | 1 | 0 | 0 | 100% | 100% |
| unassigned_task | 2 | 2 | 0 | 0 | 100% | 100% |
| internal_target | 3 | 3 | 0 | 0 | 100% | 100% |
| inactive | 3 | 3 | 0 | 0 | 100% | 100% |
| missing_evidence | 1 | 1 | 0 | 0 | 100% | 100% |
| missing_document | 3 | 3 | 0 | 0 | 100% | 100% |
| unverified_document | 2 | 2 | 0 | 0 | 100% | 100% |

The 47 cases are listed in `handover/evidence/benchmark-results/`, with the raw benchmark files.

## Ask SuryaFlow, rules only

```text
> suryaflow@0.1.0 eval:copilot
> tsx --env-file-if-exists=.env.local scripts/eval-copilot.ts

Fixed phrases recognised 16 of 63 (25.4%) questions, right for 16 of 16 (100.0%)
Expected facts correct: 134 of 134 (100.0%), in 24 cases
GEMINI_API_KEY is not set. Add it to .env.local, or run with: rules
```

---

# Appendix: screenshots

All are **local, automated browser captures** with synthetic data, not the hosted application. Long pages show the top part.

![Sign-in page.](evidence/screenshots/sign-in.png)

*Sign-in page.*

![Overview: deadlines, stages and what needs action (owner).](evidence/screenshots/overview.png)

*Overview: deadlines, stages and what needs action (owner).*

![Application workflow: stage, documents and next action.](evidence/screenshots/application-workspace.png)

*Application workflow: stage, documents and next action.*

![A fixed rule flags a wrong value. Typed by hand: AI had no key in this run.](evidence/screenshots/mismatch-found.png)

*A fixed rule flags a wrong value. Typed by hand: AI had no key in this run.*

![A person has verified the document.](evidence/screenshots/document-verified.png)

*A person has verified the document.*

![Monitoring: reason, next step and responsible person.](evidence/screenshots/monitoring.png)

*Monitoring: reason, next step and responsible person.*

![Customer message reviewed by staff, to be sent by them.](evidence/screenshots/customer-message.png)

*Customer message reviewed by staff, to be sent by them.*

![Ask SuryaFlow answering from records, without an AI summary.](evidence/screenshots/ask-suryaflow.png)

*Ask SuryaFlow answering from records, without an AI summary.*

![AI Evaluation on a local copy: AI-alone results; no timed round in this database.](evidence/screenshots/ai-evaluation.png)

*AI Evaluation on a local copy: AI-alone results; no timed round in this database.*

![Field technician: own tasks only (phone-sized window).](evidence/screenshots/technician-tasks.png)

*Field technician: own tasks only (phone-sized window).*

![Field technician: one task (phone-sized window).](evidence/screenshots/technician-phone.png)

*Field technician: one task (phone-sized window).*

---

# Appendix: Windows desktop experiment

**Not part of the submission to evaluate. Use the web application.** It was built as an extra engineering experiment on
branch `claude/project-thread-412nd3` (`b0c7345`, unmerged).

- Windows x64 only; requires internet; **not offline capable**; not code-signed; no auto-update.
- Built and tried on the developer's machine only. No clean-machine installation.
- **Not suitable for distribution:** it needs the Supabase secret key on the user's computer, which grants access to the
  whole database. The installer alone does not start.

## How it runs

```mermaid
flowchart LR
  subgraph PC["Windows computer"]
    E["Electron window: sandboxed, no Node access"] --> N["Next.js server on 127.0.0.1, free port"]
    K["%APPDATA%\\SuryaFlow\\suryaflow.env (server key)"] --> N
  end
  N --> S[("Supabase, cloud")]
  N --> G["Gemini, cloud"]
```

Pages and server code run locally; data, sign-in, files and AI need the internet. **It is not offline capable.**

The window is sandboxed with context isolation on and Node access off, navigation is held to the local app, and the
server listens on 127.0.0.1 only.

## Built files (developer's computer, not committed)

| File | Bytes | SHA-256 |
| --- | --- | --- |
| `SuryaFlow-Setup.exe` | 128,471,040 | `017c344876d310a36d0c408146caec47ed859ae284fbf5e43f14c3e3033b546e` |
| `SuryaFlow-Portable.exe` | 114,426,072 | `e2d26fa990069501de13b8e491d7d17e3ca8cae1fab1498499812715aea5ae06` |
