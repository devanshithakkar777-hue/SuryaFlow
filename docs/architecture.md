# SuryaFlow architecture

Status: 27 December 2026, release 1. What was tested, and where: [release-report.md](release-report.md).

One Next.js application on Render, with Supabase for PostgreSQL, sign-in and private file storage. There is no
separate AI service: extraction runs in a server route. If long documents or queues ever need one, the boundary
is already drawn at `src/modules/document-intelligence`, which takes a file and returns validated JSON.

```mermaid
flowchart TB
  office["Owner, coordinator, office administrator"]
  tech["Field technician on a phone"]
  subgraph render["Render: one Next.js application"]
    proxy["proxy.ts: refreshes the session, sends signed-out visitors to sign-in"]
    pages["Pages and server actions"]
    routes["Server routes: uploads, AI reading, blocked-task alert"]
    checks["Fixed rules: compare the values"]
  end
  subgraph supabase["Supabase"]
    auth["Auth"]
    db[("PostgreSQL: access rules, checked functions, append-only history")]
    files[("Private file storage")]
  end
  gemini["Gemini API"]
  portal["National Portal and DISCOM"]
  office --> proxy
  tech --> proxy
  proxy --> pages
  proxy --> routes
  proxy <--> auth
  pages -- "as the signed-in person" --> db
  routes -- "server key, after an access check" --> files
  routes -- "one file, no tools" --> gemini
  gemini -- "values in a strict format" --> checks
  checks -- "values and problems, for a person to decide" --> db
  office -. "look up the status, then type it in" .-> portal
```

SuryaFlow has no connection to the National Portal or a DISCOM.

### How a request is handled

1. **Sign-in.** Supabase Auth checks the password. The session lives in a cookie that page scripts cannot read.
2. **Role.** Each page and action loads the member's profile. An inactive member gets nothing.
3. **Reading.** Queries run as the signed-in person, so row-level security decides which rows come back.
4. **Writing.** Input is checked with Zod, then passed to a database function. It checks role, company and rules, and
   writes the history in the same transaction.
5. **Files.** The server checks access through the person's own session, then uses the server key to store the file or
   make a 15-minute link.

### How a document is handled

Upload, content check, Gemini copies the values, format check and masking, fixed rules compare, a person accepts or
corrects, a person verifies. If Gemini fails, the person types the values and the rest is the same. If the application changes
after verification, the documents are compared again: see "Rules for keeping records correct".

### Deployment boundary

Render runs the application and holds the secrets. Supabase holds all data. The browser only gets pages, the public
key and short-lived file links. Google receives the document being read and nothing else.

## 1. Database

The full definition is in `supabase/migrations`.

```mermaid
erDiagram
  organisations ||--o{ profiles : employs
  organisations ||--o{ customers : serves
  organisations ||--o{ scheme_intake_status : records
  schemes ||--o{ scheme_versions : has
  scheme_versions ||--o{ scheme_stages : defines
  scheme_versions ||--o{ scheme_document_requirements : defines
  customers ||--o{ applications : has
  scheme_versions ||--o{ applications : "pinned by"
  profiles ||--o{ applications : owns
  applications ||--o{ stage_events : history
  applications ||--o{ tasks : needs
  applications ||--o{ documents : collects
  tasks ||--o{ documents : "site evidence"
  documents ||--o{ stage_events : evidences
  documents ||--o{ extraction_runs : "read by AI"
  extraction_runs ||--o{ extracted_fields : produces
  documents ||--o{ findings : raises
  applications ||--o{ audit_log : traces
  organisations ||--o{ benchmark_trials : measures
```

- **Installer isolation.** Every business row carries `org_id`, and child rows reference `(org_id, id)`. A row
  cannot point at another installer's record, even if server code has a bug.
- **Scheme rules are data.** Stages, deadlines and required documents belong to a numbered scheme version. A
  published version is frozen, and each application stays on the version it was opened with.
- **AI output is separate from human decisions.** `extracted_fields.ai_value` is what the model said and
  `final_value` is what a person decided. A document cannot be `verified` without a named reviewer.
- **History cannot be edited.** `stage_events`, `audit_log` and `scheme_intake_status` reject updates and deletes
  for every API role, including the server key. The project's `postgres` administrator can still remove the
  triggers, so this protects against the application, not against whoever administers the database.
- **Attention is calculated.** `application_attention` returns one row per reason and `attention_queue` one row
  per application. Nothing is stored, so a reason disappears when its cause does.

## 2. Repository and routes

```
src/app/                    routes only: load data, compose components
  login, no-access
  (office)/                 owner, office admin, coordinator
    overview                built
    customers, applications, applications/[applicationId], tasks   built
    applications/[applicationId]/documents, documents, evaluation   built
    settings/{team,scheme,account}   built
  field/                    technician: own tasks with site details, account
src/modules/<name>/         queries, actions, schemas and components of one area
src/components/             shell, states and shared form parts; ui/ is shadcn
src/lib/                    environment, Supabase clients, formatting
supabase/migrations/        the database, in order
tests/                      unit tests and access-rule tests
```

A navigation item is shown only when its page works (`src/components/shell/nav.ts`).

## 3. Environment variables

| Name | Secret | Used for |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | No | All database access |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No | Access as the signed-in person |
| `SUPABASE_SECRET_KEY` | Yes | Creating accounts, signing file links, saving AI results |
| `GEMINI_API_KEY` | Yes | Document extraction |
| `GEMINI_MODEL` | No | Optional. The default is `gemini-3.5-flash-lite` |
| `SEED_PASSWORD` | Yes | Local demo seed only. Do not set it on Render |

The two `NEXT_PUBLIC_` values are fixed when the app is built, so changing them on Render needs a new build.

## 4. Implementation order

| # | Module | Needs | Status |
| --- | --- | --- | --- |
| 1 | Schema, access rules, sign-in, roles, team | | Built |
| 2 | Shell, overview, attention queue, demo data | 1 | Built |
| 3 | Customers and applications: create, search, list | 1 | Built |
| 4 | Application workspace: stage recording, tasks, history | 3 | Built |
| 5 | Upload, extraction, review, benchmark | 1 | Built. Timed benchmark still to do |
| 6 | Field tasks and site evidence | 4, upload from 5 | Built |
| 7 | Customer status brief | 4 | Built |
| 8 | Render deployment, one-page note, AI chat history | all | |

### Rules for recording a stage

`record_stage` holds all of them (newest version in `20261226001500_operational_correctness.sql`), so no screen can get around them.

- Stages are recorded in order. Only optional stages can be passed over.
- An official stage needs an outside source and a current document of the same application as evidence.
- Every document required up to that stage must be verified by a person, and still match the application.
- Only an owner or application coordinator records official stages. An office admin records internal ones.
- The page sends the stage it was showing. If a colleague moved the case meanwhile, the entry is refused.
- "Catch up" records past stages of a case that was already under way. It works only until the case first moves in
  SuryaFlow. Evidence is optional there, and the page says when none is attached.
- Moving back needs a note. Nothing is deleted.

### Rules for keeping records correct

Also in `20261226001500_operational_correctness.sql`.

- **Blocked tasks.** A blocked task needs attention at once, whatever its due date. Every office page checks for
  blocked tasks every 10 seconds while it is open, except the evaluation pages. Nothing is sent outside the app.
- **Verified documents.** A serious problem found after verification stops the next stage and completion until it is
  dismissed with a reason or gone. Changing the consumer number, DISCOM, PIN code or customer name marks the case
  for a new comparison. If that comparison fails, the case waits.
- **Wrong verification.** An owner or coordinator can reopen it with a reason. The first decision stays in the
  history. Recorded stages do not change.
- **Closed by authority.** Only an owner or coordinator records or reverses it. It needs a current portal
  screenshot, receipt or DISCOM letter of the same application.
- **Closing.** Completing, withdrawing or closing an application cancels its unfinished tasks in the same
  transaction, with one history entry each. A closed application takes no new documents, tasks or task updates.
  Reopening it does not bring tasks back.

## 5. Security constraints

1. The database decides access. Pages and actions check roles too, but only for a clear message.
2. Tables start read-only. A module adds a write only through a policy or a function that checks the caller's role.
3. Technicians cannot read customers or applications. `my_task_sites()` returns only
   the site details of their own unfinished tasks.
4. Files have no member access rules at all. The server checks access, then issues a link that expires. The database and
   the server both refuse a file path that is not `company/application/document.extension`.
5. `SUPABASE_SECRET_KEY` is read only in `src/lib/supabase/admin.ts`, which cannot be imported by browser code.
6. Only the last four digits of identity and account numbers are stored as text. Demo files are synthetic.
7. No portal password or OTP is requested or stored. Staff record every official status with its source.
8. Turning off a member's access takes effect on their next request, even in an open session.

What was tested and what is still open: [security.md](security.md).

## 6. Extraction and review contracts

Defined in `src/modules/document-intelligence/extraction-contract.ts` and owned by that module.

1. The model returns `modelExtractionSchema`: document type, legibility, and for each field a value or null, a
   confidence level and the supporting text. Anything outside the schema fails the run.
2. `toStoredExtraction` keeps exactly the expected fields and masks long identity and account numbers.
3. Code, not the model, compares documents and raises findings.
4. A person accepts, corrects or rejects each field and confirms or dismisses each finding. Dismissing or
   rejecting needs a reason.

## 7. Minimum acceptance criteria

| # | Criterion | Status |
| --- | --- | --- |
| 1 | Another installer's data cannot be read or changed | Tested |
| 2 | Each role sees only its own area | Tested |
| 3 | The overview explains why each application needs attention, and reasons clear | Tested |
| 4 | Staff create a customer and application; a duplicate connection is refused | Tested |
| 5 | An official stage needs a date, a source and evidence, and keeps its history | Tested |
| 6 | A document is extracted, reviewed and verified by a person, and works manually if AI fails | Tested. The real model was measured on 12 synthetic cases: [engineering-note.md](engineering-note.md) |
| 7 | A technician completes a task with a photo on a phone | Tested |
| 8 | A status brief uses recorded facts only and is copied by staff | Tested |
| 9 | A real benchmark run reports time and accuracy with its limits | Accuracy measured. Time not finished |
| 10 | The app runs on Render from a clean clone | Clean build tested locally. Not deployed |

## Assumptions to know about

- Official day limits are counted as calendar days from the recorded date. The MNRE memorandum does not state the
  day type, or how it treats applications that were already open on 22 December 2026.
- Loan cases use a different installation limit that starts at loan disbursement. SuryaFlow does not record
  disbursement yet, so it raises no official installation limit for them.
- The seven-day inactivity limit and all "our target" values are SuryaFlow defaults, not rules.
