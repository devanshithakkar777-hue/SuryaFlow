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
| Evaluation | In `src/modules/benchmark`: `scoring.ts` compares values and problems with the known answers, and `summary.ts` compares the pairs. `scripts/eval-extraction.ts` measures the AI alone |

**One change, end to end:** form, server action, Zod schema, database function, row-level security, page refresh.

**Migrations:** never edit an applied file. Add a new one with a later number, run `npx supabase migration up` locally,
then `npm run db:types`. For the hosted database, `npm run db:bundle -- <version>` writes an update file for the SQL
editor. Add a check for it in `src/lib/supabase/required-updates.ts`.

**After any change:** `npm run typecheck`, `npm run lint`, the nearest test such as
`npx vitest run tests/case-view.test.ts`, then `npm test`. The full suite needs local Supabase running.

## Five likely exercises

All were tried on a scratch copy of the full version on 27 December 2026. Exercises 1, 2, 3 and 5 were built together:
the type check and lint passed, and the only tests that failed at the end are the two named below. The SQL for 4 ran and was rolled back.

### 1. Add a line to the customer message (easiest)

- Change `src/modules/communications/templates.ts`: add the phrase to the `Phrases` type and to all three languages,
  use it in the right case of `paragraphs`, and raise `TEMPLATE_VERSION`. The type check fails if a language is left out.
- `tests/messages.test.ts` compares a full message, so it fails until you add the line there. Say so before you
  run it: the test exists because customers read this text.
- If asked for an AI-written message: explain that a template cannot invent a date or an amount.

### 2. Add a "Due today" tab to Tasks

- `src/modules/tasks/queries.ts`: add `"due_today"` to `TASK_VIEWS` and a condition using `today`.
- `src/app/(office)/tasks/page.tsx`: add its label to `VIEWS`.
- New migration for the number on the tab: `create or replace view public.task_counts`, with `due_today` as the **last**
  column. Then `npm run db:types`.
- `tests/task-automation.test.ts` compares all the counts, so add the new one there.
- Mention that "today" means today in India, not on the server.

### 3. Add a second phone number to customers

1. New migration: add the column, then **drop** and recreate `save_customer` with the new argument. Creating it without
   dropping leaves two versions, and calls become ambiguous. Repeat its `revoke` and `grant` lines.
2. `npm run db:types`.
3. In `src/modules/customers`: `schemas.ts`, `actions.ts`, `components/customer-form.tsx`, and `getCustomerWorkspace`
   in `workspace.ts`. Leave the list query alone: it reads the view `customer_list`, which does not have the column.
4. `src/app/(office)/customers/[customerId]/page.tsx` passes the value to the form.

Use `.default("")` for the new schema field, because other callers do not send it.

### 4. Require a new document before a stage

- Add it to `document_types`, then create **scheme version 2**: copy the stages and requirements, add the new one and
  publish. The database refuses changes to a published version.
- The checklist, missing-document warning and stage rule then work without code changes.
- Open applications stay on version 1. Say that this is deliberate: a rule change should not alter old cases silently.

### 5. Add a reason why a technician is blocked

- `src/modules/tasks/labels.ts`: add for example `no_power: "No electricity at the site"` to `BLOCKER_LABELS`.
- New migration: drop `tasks_blocker_check` and add it again with the new value. Without this the form offers the
  reason and the database refuses it. This shows why the rule sits in both places.

**If asked to warn after 3 days instead of 7:** no code is needed. An owner changes it in **Settings > Monitoring**.

**If asked to change a document check or the prompt:** the code is in `checks.ts` and `prompt.ts`. Say first that the
published accuracy belongs to the current version, so a change means measuring again and reporting both results.

## Questions to expect

| Question | Short answer |
| --- | --- |
| Where are the agents? | Three narrow uses of Gemini: reading documents, wording answers and wording case summaries. None can act alone, because a wrong status or promise harms a customer |
| Which part did you measure? | Document reading, on 12 synthetic cases, with timing. Ask SuryaFlow had one smaller run: 42 of 44 questions recognised, 12 of 16 summaries shown. The case summaries on the monitoring page are not measured |
| Why does a case need attention? | `src/modules/monitoring/rules.ts`, the only place that decides it |
| Why rules and not AI for mismatches? | They give the same answer every time, cost nothing and can be explained |
| How do you stop one installer seeing another's data? | Row-level security on every table, plus tests that sign in as a second installer |
| Is 100% accuracy believable? | Only for these 12 synthetic cases. Real scans are the first thing I would test |
| What did the AI write and what did you do? | See `ai-collaboration.md` |
