# Parallel execution contract

Owner: the coordination thread. Change requests go there. Inventory and gaps: `docs/product/capability-inventory.md` and the Phase 0/1 reports.

## Branches and integration
- Integration branch: `claude/project-thread-9zs1nq` on GitHub, starting from Phase 1 (`88ac9ed`). It is the base for everyone: merge it into your branch, never rebase it. It is never `main`.
- One worktree or container per thread. The lead of a workstream uses its `feature/...` branch; other threads keep the review branch they already have. Push only your own branch.
- Report "ready" with a commit hash and your test results. Ready branches are merged one at a time, in dependency order, with the full checks after each merge. Unfinished work stays out.
- Nobody merges to `main`, deploys, or runs SQL on the hosted database.

## Releases
| Release | Content |
|---|---|
| R1, submittable | `main` + Phase 1 + workstream F's security fixes and documents |
| R2, extended | R1 + every branch that is ready: documents, monitoring, messages, field work, tasks, analytics, evaluation, redesigned screens |
| Stretch | Copilot page, notifications beyond the blocked alert, task automation, other operations extensions |

Feature cut-off for R2: 27 December, 14:00 IST. After that, only fixes. R1 never waits for R2.

## File ownership
One owner per path. Others ask, or use the exported interface.

| Owner | Paths |
|---|---|
| Coordination | this file, `docs/PROJECT_CONTEXT.md`, `package.json` + lockfile, `src/components/shell/nav.ts`, `src/lib/supabase/{required-updates,database.types}.ts`, `supabase/update-*.sql`, merges |
| A product experience | `src/app/globals.css`, `src/app/layout.tsx`, `src/components/**` except `nav.ts` and `skip-link.tsx`, sign-in pages, `(office)/overview`, `(office)/customers/**`, `src/modules/{overview,customers}/**` |
| B documents and evaluation | `src/modules/{document-intelligence,benchmark,ai-history}/**`, `(office)/documents`, `(office)/applications/[applicationId]/documents`, `(office)/evaluation`, `api/benchmark`, `api/applications/[applicationId]/documents`, `benchmark/**`, `docs/{benchmark,evaluation-methodology}.md` |
| B monitoring | `src/modules/monitoring/**`, `(office)/monitoring`, `(office)/settings/monitoring`, `monitoring-eval/**` |
| B copilot | `src/modules/copilot/**`, `api/copilot`, `(office)/copilot`, `evaluation/copilot/**`, `docs/copilot.md` |
| C operations engine | `src/modules/{applications,scheme,activity}/**`, `(office)/applications/**` (list, workspace, timeline) except `[applicationId]/documents` |
| C messages | `src/modules/communications/**`, `(office)/communications/**`, `(office)/settings/contact` |
| D field operations | `src/app/field/**`, `src/modules/{tasks,field,notifications}/**`, `(office)/tasks/**`, `api/tasks/**`, `(office)/settings/checklists`, `src/components/shell/field-shell.tsx` content below the header |
| E analytics | `src/modules/{metrics,analytics}/**`, `(office)/analytics/**` |
| F quality | `README.md`, `docs/{setup,deployment,migrations,troubleshooting,smoke-test,architecture,security}*.md`, `next.config.ts`, `render.yaml`, `src/proxy.ts`, `src/lib/supabase/server.ts`, `skip-link.tsx`, end-to-end tests |
| F handover | `docs/{engineering-note,demo-script,live-change-guide,known-limitations,ai-collaboration,submission-checklist}.md` |

Tests belong to the owner of the code. `scripts/seed-demo.ts`: ask the coordination thread; seeds must stay additive. `settings/layout.tsx` and `docs/decisions.md`: append one entry each, nothing else.

Page split: A supplies shared components and tokens. The owner of a page applies them. A makes one visual pass over all pages on the integration branch after R2's merges.

## Migrations
All additive, in this order. A later file must start from the definition in the earlier one. Never edit a file once it is on the integration branch.

| Version | Owner | Content | Depends on |
|---|---|---|---|
| 20261226001500 | C | Phase 1 (done, replaces 20261227000001) | main |
| 20261227001000 | B documents | document_list, start_manual_entry | main |
| 20261227001100 | B documents | ai_runs, ai_history | main |
| 20261227002000 | C | application workspace: list view, status history, internal notes | 001500 |
| 20261227003000 | B monitoring | thresholds, acknowledgements, attention views | 001500 |
| 20261227070000 | D | task_work: visits, checklists, review, task_events | 001500 |
| 20261227080000 | D | task_automation | 070000 |
| 20261227090000 | C messages | customer messages | main |
| 20261227100000 | D | notifications | 070000 |
| 20261227110100 | C | full case timeline | 080000 |
| 20261227140000 | D | accept finished work after closure | 070000 |
| 20261227110000 to 119999 | C | operations extensions | 003000, 070000, 090000 |
| 20261227130000 | E | analytics views | 003000, 070000 |

Last owner of shared objects: `application_attention`, `attention_queue`, `application_list`: monitoring. `save_task`, `set_task_status`, `my_task_sites`, `read_documents` policy: D. `record_stage`, `set_application_status`, `application_activity`: C, except that D adds task events to `application_activity` in 070000 and C continues from there. `register_document` and the document review functions: C's Phase 1 version stands; B documents may extend it, keeping the exact path check. Views only add columns at the end.

Lock order: application, then task or document. New tables: `org_id`, same-organisation foreign keys, row-level security, no direct writes by signed-in users.

Threads do not commit `update-*.sql` files or probes. The coordination thread generates one update file for all 20261227 migrations and one probe. Regenerate `database.types.ts` locally if you need it; on conflict it is regenerated, never merged by hand.

## Interfaces
- **Visit**: a visit is a field task with visit date, time window, outcome and observations. There is no visits table. Everyone schedules through `save_task`. Observations are the technician's, never an authority's decision. Office review of finished work is held in separate columns; `task_status` values do not change.
- **Attention**: only monitoring decides why a case needs attention. `application_attention` has one row per reason; `application_list.attention_state` is `on_track`, `needs_attention` or `blocked`. Wording and next action come from `assessCase()` in `src/modules/monitoring/rules.ts`.
- **Events**: `task_events` is append-only and written by a trigger. Notifications read from it, with one row per recipient and event enforced by a unique key. Phase 1's blocked alert stays the immediate signal.
- **AI history**: `recordAiRun()` and `recordAiOutcome()` in `src/modules/ai-history`. No prompts, questions, answers or personal data are stored. Document reading keeps `extraction_runs`. Office members can read it, technicians cannot.
- **Messages**: `CustomerMessages`, `getMessageDraft()` and `composerHref` in `src/modules/communications`. Drafts only; people send.
- **Counts**: operational numbers come from `src/modules/metrics`, for the overview and for analytics.
- **AI provider**: through the existing model interface in `src/modules/document-intelligence/model.ts`. AI never changes a status, submits, sends or decides eligibility.

## Timed benchmark
Devanshi's running copy stays on `83ffc4d` with its current database until all 12 timed cases are saved. No branch changes `benchmark_trials`, saved results, cases, ground truth, scoring, or the frozen prompt and rules. Never quote case contents or answers. All work in containers is safe to continue; switching the running copy or running SQL there is not.

## Definition of done
Every branch: integration branch merged in; type check, lint, tests and build pass; new permissions tested for owner, coordinator, technician and another organisation; failure and empty states work; no invented numbers; short report with files, migrations, actual results and what is unverified. In addition:
- A: phone and desktop widths and keyboard use checked in a browser. B: provider failure and missing key tested; nothing consequential happens without a person. C: valid, invalid and repeated transitions tested, with history. D: a technician sees only assigned work, checked at phone width. E: each number tested against known rows, zero and missing cases included. F: exact commands and results, with each item marked local, hosted or not tested.

## Risks
| Risk | Response |
|---|---|
| Too much to integrate before the deadline | R1 stands alone; fixed cut-off; unfinished work stays out |
| Later migration undoes an earlier fix | One last owner per object; Phase 1's tests run after every merge |
| Old app fails on new attention reasons | Start the new code first, then run the SQL |
| Local results differ on hosted Supabase or Render | F's smoke test after an approved deployment; claimed only then |
| Benchmark spoiled by an update | Running copy frozen until 12 of 12 are saved |
