# Live change guide

For the walkthrough call. Work on a branch and against a local database, never the hosted one.

## Where things are

| Question | Answer |
| --- | --- |
| Pages | `src/app`. They load data and place components. `(office)` is for office roles and `field` for technicians |
| Business areas | `src/modules/<area>`: `queries.ts` reads, `actions.ts` writes, `schemas.ts` validates, `components/` shows |
| Shared components | `src/components`. Basic controls are in `src/components/ui` |
| Business rules | Database functions in `supabase/migrations`, such as `record_stage` and `set_task_status`. Document checks are in `document-intelligence/checks.ts` |
| Validation | First Zod in `schemas.ts`, on the server. Then constraints and functions in the database |
| Who may do what | `requireMember` in `identity/session.ts` guards pages. Row-level security and `private.require_office()` decide in the database |
| AI request | `api/documents/[documentId]/extract/route.ts` calls `service.ts`, then `pipeline.ts` (time limit, retries, validation), then `gemini.ts`. The prompt is in `prompt.ts` |
| Evaluation | `benchmark/scoring.ts` compares values and problems with the known answers. `benchmark/summary.ts` compares the pairs. `scripts/eval-extraction.ts` measures the AI alone |

**One change, end to end:** form, server action, Zod schema, database function, row-level security, page refresh.

**Migrations:** never edit an applied file. Add a new one with a later number, run `npx supabase migration up` locally,
then `npm run db:types`. For the hosted database, `npm run db:bundle -- <version>` writes an update file for the SQL
editor. Add a check for it in `src/lib/supabase/required-updates.ts`.

**After any change:** `npm run typecheck`, `npm run lint`, the nearest test such as
`npx vitest run tests/case-view.test.ts`, then `npm test`. The full suite needs local Supabase running.

## Five likely exercises

Exercises 1 to 3 were built on a scratch copy of `83ffc4d`, and the type check passed. The SQL for 4 and 5 was run
and rolled back.

### 1. Add a line to the customer update (easiest)

- Change `src/modules/applications/status-message.ts`.
- `tests/case-view.test.ts` compares the full message, so it fails until you add the line there. Say so before you
  run it: the test exists because customers read this text.
- If asked for an AI-written message: explain that a template cannot invent a date or an amount.

### 2. Add a "Due today" tab to Tasks

- `src/modules/tasks/queries.ts`: add `"today"` to `TaskFilters` and a condition using `todayInIndia()`.
- `src/app/(office)/tasks/page.tsx`: add it to `SHOW_LABELS` and `showFilter`.
- No database change. Mention that "today" means today in India, not on the server.

### 3. Add a second phone number to customers

1. New migration: add the column, then **drop** and recreate `save_customer` with the new argument. Creating it without
   dropping leaves two versions, and calls become ambiguous. Repeat its `revoke` and `grant` lines.
2. `npm run db:types`.
3. In `src/modules/customers`: `schemas.ts`, `actions.ts`, `queries.ts` and `components/customer-form.tsx`.
4. `src/app/(office)/customers/[customerId]/page.tsx` passes the value to the form.

An existing phone test fails if the new schema field is required, because it submits no value. Use `.default("")`.

### 4. Require a new document before a stage

- Add it to `document_types`, then create **scheme version 2**: copy the stages and requirements, add the new one and
  publish. The database refuses changes to a published version.
- The checklist, missing-document warning and stage rule then work without code changes.
- Open applications stay on version 1. Say that this is deliberate: a rule change should not alter old cases silently.

### 5. Warn after 3 days instead of 7

- `update organisations set inactivity_threshold_days = 3` for the company. With demo data, the "no progress" cases went from 4 to 9.
- For a proper screen: a database function for owners only, a form under `src/app/(office)/settings`, and an access test.

**If asked to change a document check or the prompt:** the code is in `checks.ts` and `prompt.ts`. Say first that the
published accuracy belongs to the current version, so a change means measuring again and reporting both results.

## Questions to expect

| Question | Short answer |
| --- | --- |
| Why one AI component when we asked for agents? | It removes the most typing, and I could measure it properly |
| Why rules and not AI for mismatches? | They give the same answer every time, cost nothing and can be explained |
| How do you stop one installer seeing another's data? | Row-level security on every table, plus tests that sign in as a second installer |
| Is 100% accuracy believable? | Only for these synthetic documents. Real scans are the first thing I would test |
| What did the AI write and what did you do? | See `ai-collaboration.md` |
