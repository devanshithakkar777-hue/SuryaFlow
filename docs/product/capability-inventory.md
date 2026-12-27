# Capability inventory

> This is the starting point, before phases 1 to 16, and it is kept as a record. Much of what it calls missing has been
> built since, such as notifications and analytics. The current state is in [expansion-roadmap.md](expansion-roadmap.md)
> and [known-limitations.md](../known-limitations.md).

Baseline: `main` at `83ffc4d`, 27 December 2026 (India time). Documentation only. This phase changed no application code.

It builds on the [repository audit](https://claude.ai/artifact/2wAJV3Q8TE6HvnJQAX5dR4) of the same commit. Its
findings were checked again against the code before being repeated here.

## How to read the labels

| Label | Meaning |
| --- | --- |
| Fully implemented and verified | Works, and a named test or a run listed below shows it |
| Implemented but needs validation | The code is complete, but the real condition was not exercised |
| Partially implemented | Useful today, with a named part missing |
| Missing | No code or table exists |
| Future enhancement | Deliberately outside the assessment |

A module's label describes its core job. Features inside it can carry a different label.

### Evidence behind "verified"

| Ref | What was run on `83ffc4d` | Result |
| --- | --- | --- |
| T | `npm test`: 76 tests in 9 files, against a local Supabase with every migration applied | 76 passed |
| C | `npm run typecheck`, `npm run lint` and `npm run build` | Passed |
| A | Browser pass over every office page at 1440 and 390 px and every technician page at 390 px, with axe | No violations, page errors or sideways scrolling |
| W | Scripted browser workflow: customer, application, catch-up, stage, status, typed review, reject and replace, recheck after an edit, technician task with photo | Passed. The scripts are not in the repository |
| S | Reading the SQL or TypeScript named beside the claim | Confirmed by reading only |
| R | `npm audit --omit=dev` | 0 known vulnerabilities |

Not exercised here: the hosted Supabase project, Render, a real Gemini reading, a physical phone, a screen reader.

### Phase 1 work in progress

Five workflow gaps are being fixed on `claude/project-thread-yu7ql3`. They are **in progress**, not fixed, until
that branch is reviewed and merged. This document marks them **[Phase 1, in progress]**.

1. A blocked field task raises no attention reason until its due date passes.
2. A verified document with a later serious mismatch still satisfies a stage.
3. A verification cannot be reversed.
4. An office admin can record "closed by authority" with only a typed reason.
5. Unfinished tasks, and uploads, continue after an application closes.

## Summary

| # | Module | Label | Largest gap |
| --- | --- | --- | --- |
| 1 | Authentication and authorisation | Fully implemented and verified | No role change or password reset screen |
| 2 | Tenant isolation | Fully implemented and verified | None found |
| 3 | Application shell and navigation | Fully implemented and verified | Search opens applications only |
| 4 | Dashboard | Partially implemented | No blocked work, upcoming work or personal view |
| 5 | Customers | Partially implemented | The detail page shows applications only |
| 6 | Solar installations | Partially implemented | Held as fields and stages of an application; no scheduled date |
| 7 | Subsidy applications | Partially implemented | Gaps 2 and 4 |
| 8 | Documents | Partially implemented | Queue stops at 200 rows; gap 5 |
| 9 | AI document extraction | Implemented but needs validation | Not run with a real key in this phase |
| 10 | Document review and verification | Partially implemented | Gaps 2 and 3 |
| 11 | Field technician workflows | Partially implemented | Gap 1; no visit time or checklist |
| 12 | Tasks and assignments | Partially implemented | No priority or comments; gap 5 |
| 13 | Customer communication | Partially implemented | One status message; no contact log |
| 14 | Notifications | Missing | No notice of any kind |
| 15 | Activity history and audit logs | Partially implemented | Recorded in full, shown in part |
| 16 | Search and filtering | Partially implemented | No combined search, no sorting |
| 17 | Settings | Partially implemented | No company settings |
| 18 | Analytics | Missing | Overview counts only |
| 19 | AI evaluation | Implemented but needs validation | Timed round unfinished |
| 20 | Deployment | Implemented but needs validation | Never deployed |
| 21 | Tests | Partially implemented | No committed browser tests, nothing automatic |
| 22 | Accessibility and responsiveness | Implemented but needs validation | No real device or screen reader |

Roles below: **owner**, **office admin**, **coordinator**, **technician**. "Office" means the first three.

---

## 1. Authentication and authorisation

**Fully implemented and verified** (T, W). Role change and password reset are **missing**.

- **Existing functionality:** email and password sign-in, sign-out, own password change, four roles, disabled accounts cut off on the next request, always at least one active owner.
- **Routes:** `/login`, `/no-access`, `/settings/team`, `/settings/account`, `/field/account`.
- **Components:** `login-form`, `add-member-form`, `access-button`, `account-panel`, `shell/sign-out-button`.
- **Tables:** `profiles`, `organisations`, Supabase `auth.users`.
- **Server actions and API:** `signIn`, `signOut`, `addMember`, `setMemberActive`, `changePassword`; `src/proxy.ts`; `add_team_member()`.
- **Permissions:** checked in `requireMember`, again in each action, and in the database. Only an owner manages the team.
- **Tests:** `access-rules` roles (4 tests).
- **UX problems:** a forgotten password needs the Supabase dashboard. A wrong role cannot be corrected on screen.
- **Missing:** role change, owner-led password reset, invitation email, sign-in attempt limits of our own.
- **Recommended expansion:** role change and reset for owners. The database already permits an owner to update `role`.
- **Depends on:** nothing.
- **Risk:** low for role change; high for any change to how sign-in works, which needs approval first.

## 2. Tenant isolation

**Fully implemented and verified** (T).

- **Existing functionality:** every business row has `org_id`; child rows reference `(org_id, id)`, so a row cannot point at another installer's record even from server code.
- **Routes and components:** none of its own. It applies everywhere.
- **Tables:** all 19 have row-level security (S). Views use `security_invoker`.
- **Server actions and API:** `private.current_org()`, `private.current_staff_role()`, `private.is_office()`.
- **Permissions:** members hold SELECT only, apart from an owner's update of three `profiles` columns. All other writes go through functions that check the caller.
- **Tests:** `access-rules` isolation (4) and "has no direct write path"; `case-work` and `document-review` repeat it per function.
- **UX problems:** none.
- **Missing:** none found.
- **Recommended expansion:** each new table must join the isolation test in the same change.
- **Depends on:** nothing. Every module depends on it.
- **Risk:** high if altered. Do not rebuild.

## 3. Application shell and navigation

**Fully implemented and verified** (A, W).

- **Existing functionality:** collapsible sidebar, phone menu, technician bottom bar, application search in the header, loading, empty, error, not-found and missing-database-file states.
- **Routes:** `(office)/layout`, `field/layout`, `error.tsx`, `not-found.tsx`, `loading.tsx` files.
- **Components:** `components/shell/*`, `page-header`, `section`, `states`, `route-error`, `database-gate`, `brand`.
- **Tables:** `profiles`, `organisations` for name and role.
- **Server actions and API:** `signOut`.
- **Permissions:** separate office and technician layouts. Settings hides owner-only tabs.
- **Tests:** none for components. Browser pass only.
- **UX problems:** seven flat menu items with no grouping; no account menu; pages for a missing record answer with status 200 because the page has started streaming.
- **Missing:** notification entry point, breadcrumbs beyond one level.
- **Recommended expansion:** grouped navigation and an account menu (Phase 2). A notification entry only when something real feeds it.
- **Depends on:** 1, 14.
- **Risk:** low, but shared styles also reach the timed screens, which are frozen until the 12 cases are saved.

## 4. Dashboard

**Partially implemented** (T, A).

- **Existing functionality:** four live counts, the ten most urgent applications with reasons, live applications per stage, eight recent activities.
- **Routes:** `/overview`.
- **Components:** `stat-card`, `attention-list`, `reason-list`, `pipeline`, `activity-list`.
- **Tables:** views `attention_queue`, `application_attention`, `application_list`, `application_activity`; `tasks`, `documents`.
- **Server actions and API:** queries `getOverviewCounts`, `listApplicationsNeedingAction`, `getPipeline`.
- **Permissions:** office only. A technician is sent to `/field`.
- **Tests:** `access-rules` attention queue (2), `attention` (3).
- **UX problems:** the same page for every role; reasons do not name the next action; the overdue count includes tasks of closed applications **[Phase 1, in progress]**; on-hold cases never appear as needing attention.
- **Missing:** blocked work **[Phase 1, in progress]**, rejected documents as their own reason (they read as "missing" today), upcoming work, personal view, quick actions beyond "New application".
- **Recommended expansion:** Phase 3 brief, on Phase 1's attention reasons.
- **Depends on:** 7, 8, 10, 12, 15.
- **Risk:** medium. The app rejects attention reasons it does not know, so new code must start before new SQL runs.

## 5. Customers

**Partially implemented** (T, W).

- **Existing functionality:** list, search, create, edit, question before saving a repeated mobile number, applications of a customer, automatic document recheck after a name change.
- **Routes:** `/customers`, `/customers/new`, `/customers/[customerId]`.
- **Components:** `customer-form`, `data-table`, `search-form`, `pager`.
- **Tables:** `customers`, view `customer_list`.
- **Server actions and API:** `saveCustomer`; `save_customer()`.
- **Permissions:** office reads and writes. A technician sees only the site details of their own unfinished tasks.
- **Tests:** `case-work` "lets office staff create and edit, and nobody else"; `case-view` phone formats.
- **UX problems:** answering "where is my subsidy?" needs the application page; no filters; contact edits are audited but no screen shows them.
- **Missing:** documents, tasks, activity and outstanding issues on the customer page. No test covers the repeated-number question.
- **Recommended expansion:** Phase 4 brief, using existing tables.
- **Depends on:** 7, 8, 12, 15. Communication history depends on 13.
- **Risk:** low without schema changes.

## 6. Solar installations

**Partially implemented** (T). There is no separate installation record.

- **Existing functionality:** size in kWp, site address, DISCOM and consumer number on the application; stages for installed, installation submitted and meter installed; site photos through technician tasks.
- **Routes:** `/applications/[applicationId]` and its `/edit`.
- **Components:** `application-form`, `stage-section`.
- **Tables:** `applications`, `stage_events`, `tasks` (`is_field_task`), `documents`.
- **Server actions and API:** `createApplication`, `updateApplication`, `recordStage`.
- **Permissions:** as for applications.
- **Tests:** covered through the application and stage tests.
- **UX problems:** "when is the installation, and who is going?" has no direct answer. A field task's due date is the nearest fact.
- **Missing:** scheduled date, visit time, equipment and inverter details, installation notes.
- **Recommended expansion:** present installation facts from existing data first. Add a visit date to tasks later if needed.
- **Depends on:** 7, 11, 12.
- **Risk:** high for a separate table, because stages, evidence and checks all hang on the application. Low for a visit date.

## 7. Subsidy applications

**Partially implemented** (T, W), because of gaps 2 and 4. Stage recording itself is fully implemented and verified.

- **Existing functionality:** create, edit, search, filter; 15 ordered stages; official stages with date, outside source and evidence; move back with a note; catch-up for cases already under way; status changes with a reason; one live application per electricity connection.
- **Routes:** `/applications`, `/new`, `/[applicationId]`, `/[applicationId]/edit`.
- **Components:** `stage-section`, `stage-form`, `status-form`, `status-badge`, `document-section`, `application-form`.
- **Tables:** `applications`, `stage_events`, `schemes`, `scheme_versions`, `scheme_stages`, `scheme_document_requirements`, `utilities`.
- **Server actions and API:** `createApplication`, `updateApplication`, `recordStage`, `changeStatus` and their database functions.
- **Permissions:** office writes; official stages for owner and coordinator only. Official closure is not limited yet **[Phase 1, in progress]**.
- **Tests:** `case-work` applications (4) and stages (3); `access-rules` history (7); `case-view` shared rules.
- **UX problems:** the main action sits below 15 stages on a phone; reasons and next step are separate.
- **Missing:** one clear next step, sort choices, loan disbursement date. Without that date no official installation limit is raised for loan cases, and the app says nothing about it.
- **Recommended expansion:** Phase 5 brief: next step first, finished stages folded.
- **Depends on:** 8, 10, 12.
- **Risk:** medium. `record_stage` is the most important function in the product.

## 8. Documents

**Partially implemented** (T, W).

- **Existing functionality:** upload of PDF, JPEG, PNG and WebP up to 8 MB, checked by content; private storage; links that expire after 15 minutes; checklist per application; replacement keeps the earlier version; the same file twice is refused.
- **Routes:** `/documents`, `/applications/[applicationId]/documents`.
- **Components:** `document-upload`, `document-preview`, `document-section`.
- **Tables:** `documents`, `document_types`, `scheme_document_requirements`; storage bucket `documents`.
- **Server actions and API:** `POST /api/applications/[applicationId]/documents`; `register_document()`.
- **Permissions:** office for all types; a technician only for field types on their own unfinished task. No member reads storage directly.
- **Tests:** `document-review` upload (3); `access-rules` "no direct access to stored files".
- **UX problems:** the queue stops at 200 rows without saying so; no filters or paging.
- **Missing:** refusal of uploads to a closed application **[Phase 1, in progress]**, expiry dates, retention and deletion.
- **Recommended expansion:** filters and paging; rejected documents waiting for replacement as a view.
- **Depends on:** 2, 7.
- **Risk:** low for lists, medium for the upload path.

## 9. AI document extraction

**Implemented but needs validation.** The pipeline is verified with a stand-in model (T). Devanshi reports a real baseline run elsewhere in the project; its result files are not on `main`.

- **Existing functionality:** Gemini reads three document types into a strict schema. Absent values are null. Identity and account numbers are cut to four digits. Unusable answers are retried once and busy responses retried, within a time limit. Typed entry works when AI does not.
- **Routes:** `/applications/[applicationId]/documents`.
- **Components:** `reading-actions`, `document-upload`.
- **Tables:** `extraction_runs`, `extracted_fields`.
- **Server actions and API:** `POST /api/documents/[documentId]/extract`, `startManualEntry`; `start_extraction()`, `complete_extraction()`.
- **Permissions:** office only. The key is read on the server only. Results are saved with the server key, not by the member.
- **Tests:** `extraction-pipeline` (6), `extraction-contract` (5), `document-review` extraction runs (1).
- **UX problems:** the wait shows only "Reading…".
- **Missing:** a usage cap per company.
- **Recommended expansion:** a daily cap before real use. No new document types before submission.
- **Depends on:** 8, Gemini.
- **Risk:** medium. Any change to prompt or checks ends the current benchmark baseline.

## 10. Document review and verification

**Partially implemented** (T, W), because of gaps 2 and 3.

- **Existing functionality:** AI and final values kept apart; accept, correct or reject each value; code compares documents with each other and with the application; findings confirmed or dismissed with a reason; a document is verified by a named person only.
- **Routes:** `/applications/[applicationId]/documents`.
- **Components:** `field-review`, `finding-review`, `document-decision`, `document-preview`.
- **Tables:** `extracted_fields`, `findings`, `documents`.
- **Server actions and API:** `reviewFields`, `reviewFinding`, `reviewDocument`; matching database functions; `refreshFindings`.
- **Permissions:** office only.
- **Tests:** `document-review` review (3); `document-checks`; `access-rules` "refuses to mark a document verified without a named reviewer".
- **UX problems:** a long page. Frozen until the 12 timed cases are saved.
- **Missing:** reversing a verification **[Phase 1, in progress]**, stopping a stage on a later mismatch **[Phase 1, in progress]**.
- **Recommended expansion:** side-by-side evidence after the freeze.
- **Depends on:** 8, 9.
- **Risk:** high until the timed round ends, then medium.

## 11. Field technician workflows

**Partially implemented** (T, W on an emulated phone).

- **Existing functionality:** own unfinished tasks with address, call and map links; photo upload; start, block with a reason, finish with a note; ten latest finished tasks.
- **Routes:** `/field`, `/field/tasks/[taskId]`, `/field/account`.
- **Components:** `field-shell`, `field-nav`, `task-status-form`, `document-upload`.
- **Tables:** `tasks`, `documents`; `my_task_sites()`.
- **Server actions and API:** `updateTaskStatus`, the upload route.
- **Permissions:** own assigned tasks only. Site details disappear when the task is finished.
- **Tests:** `case-work` tasks (2), `document-review` "limits a technician to field documents".
- **UX problems:** the document type is a list the technician must set; status is a list, not buttons; tasks are not grouped by day.
- **Missing:** the office hearing about a block at once **[Phase 1, in progress]**, visit time, checklist. Offline use is a **future enhancement**.
- **Recommended expansion:** three large buttons and the right photo type chosen in advance.
- **Depends on:** 8, 12.
- **Risk:** low for the screen, medium for schema changes.

## 12. Tasks and assignments

**Partially implemented** (T, W).

- **Existing functionality:** create, assign, due date, instructions, five statuses, reopen; team list with unfinished, overdue and done views and a person filter.
- **Routes:** `/tasks`, `/applications/[applicationId]`.
- **Components:** `task-section`, `task-form`, `task-status-form`, `task-badge`, `due-date`.
- **Tables:** `tasks`.
- **Server actions and API:** `saveTask`, `updateTaskStatus`; `save_task()`, `set_task_status()`.
- **Permissions:** office manages all; a technician starts, blocks or finishes their own.
- **Tests:** `case-work` tasks (2), `case-view` "lets a technician finish, start or block".
- **UX problems:** a task can be created or changed only from its application; a new note replaces the last one on screen (earlier ones stay in `audit_log`).
- **Missing:** closing tasks with the application **[Phase 1, in progress]**, priority, comments, "my tasks", tasks for a customer without an application.
- **Recommended expansion:** "mine" and "blocked" views first; priority only with a clear rule for its use.
- **Depends on:** 7.
- **Risk:** low for views, medium for priority and comments because they need columns or tables.

## 13. Customer communication

**Partially implemented** (T).

- **Existing functionality:** a status message built from recorded facts by a fixed template. Staff check, edit and copy it. SuryaFlow sends nothing and uses no AI here.
- **Routes:** `/applications/[applicationId]`.
- **Components:** `status-message`.
- **Tables:** none.
- **Server actions and API:** none; `buildStatusMessage` is a pure function.
- **Permissions:** office only.
- **Tests:** `case-view` status message (3), including "never promises a date for a step someone else does".
- **UX problems:** nobody can see what a customer was last told.
- **Missing:** contact log, follow-up dates, Gujarati and Hindi. AI drafts are deferred by decision; sending by WhatsApp or SMS is a **future enhancement**.
- **Recommended expansion:** an append-only contact log typed by staff.
- **Depends on:** 5, 7. Needs a new table.
- **Risk:** medium. Wording must not suggest that SuryaFlow sent anything.

## 14. Notifications

**Missing.** No table, screen, email or push message exists.

- **Existing functionality:** attention reasons show what needs work, but only when someone opens the overview.
- **Routes, components, tables, server actions, permissions, tests:** none.
- **UX problems:** nobody learns about a change made by a colleague unless they look.
- **Missing:** everything, including read and unread state. A blocked-task alert in the header is part of **[Phase 1, in progress]**.
- **Recommended expansion:** a list calculated from existing records before any stored notification. Email and push are **future enhancements**.
- **Depends on:** 4, 12, 15.
- **Risk:** medium. Stored notifications can disagree with the records behind them.

## 15. Activity history and audit logs

**Partially implemented** (T).

- **Existing functionality:** append-only stage history and audit log for ten tables with the actor, before and after; an activity feed for the company and per application.
- **Routes:** `/overview`, `/applications/[applicationId]`.
- **Components:** `activity-list`.
- **Tables:** `audit_log`, `stage_events`, view `application_activity`.
- **Server actions and API:** database triggers; `listActivity`.
- **Permissions:** office reads entries linked to an application; only an owner reads the rest.
- **Tests:** `access-rules` "append-only even for the server key", which tries updates and deletes.
- **UX problems:** blocked and restarted tasks, assignment changes and customer edits are recorded but not shown.
- **Missing:** those entries in the feed, an audit screen for owners.
- **Recommended expansion:** extend the view, not the storage.
- **Depends on:** 7, 8, 12.
- **Risk:** low. Do not rebuild the storage. The database administrator can still remove the triggers.

## 16. Search and filtering

**Partially implemented** (T, W).

- **Existing functionality:** customers by name, mobile or email; applications by name, mobile, consumer number, SF number, portal number or city, with status, stage, person and attention filters; tasks by view and person. Filters live in the address.
- **Routes:** `/customers`, `/applications`, `/tasks`, header search.
- **Components:** `search-form`, `pager`, `link-tabs`.
- **Tables:** `search_text` in `application_list` and `customer_list`.
- **Server actions and API:** `lib/search-params.ts`; list queries.
- **Permissions:** the member's own rows only, through the views.
- **Tests:** `case-view` "treats wildcards in a search as text".
- **UX problems:** a filter needs a click on Search; header search ignores customers without an application.
- **Missing:** combined results, sorting, document filters.
- **Recommended expansion:** customers and applications in one result page; sorting by last progress.
- **Depends on:** 5, 7, 8.
- **Risk:** low. Speed at thousands of rows has not been measured; attention is calculated per row.

## 17. Settings

**Partially implemented** (T for team rules, A).

- **Existing functionality:** team, scheme reference with sources, scheme intake status with evidence, own account.
- **Routes:** `/settings/team`, `/settings/scheme`, `/settings/account`.
- **Components:** `settings-tabs`, `intake-form`, `add-member-form`, `account-panel`.
- **Tables:** `profiles`, `scheme_*`, `scheme_intake_status`, `organisations`.
- **Server actions and API:** `addMember`, `setMemberActive`, `recordIntakeStatus`, `changePassword`.
- **Permissions:** team for owners; intake status for office.
- **Tests:** `access-rules` roles; none for `record_intake_status()`.
- **UX problems:** the stalled-case limit (`inactivity_threshold_days`) exists but cannot be seen or changed.
- **Missing:** company name and limit, role change, password reset.
- **Recommended expansion:** a company tab for owners.
- **Depends on:** 1.
- **Risk:** low.

## 18. Analytics

**Missing** as a module. The overview shows current counts, which are not analytics.

- **Existing functionality:** none over time. The dates needed exist in `stage_events`, `tasks` and `documents`.
- **Routes, components, server actions, tests:** none.
- **Tables:** none of its own.
- **Permissions:** would be owner first.
- **UX problems:** an owner cannot see where cases wait longest.
- **Missing:** time per stage, workload per person, completed per month.
- **Recommended expansion:** time spent per stage, with the number of cases beside every figure.
- **Depends on:** 7, 15 and enough real history. With demo data it would describe invented cases.
- **Risk:** medium. The danger is misleading figures, not the code.

## 19. AI evaluation

**Implemented but needs validation.** Scoring is verified (T). The results do not exist yet.

- **Existing functionality:** 12 synthetic cases in 6 matched pairs; balanced order; scores hidden until the last case; precision, recall, correction rate, time and cost; download as JSON.
- **Routes:** `/evaluation`, `/evaluation/trial`.
- **Components:** `trial-runner`, `time-comparison`.
- **Tables:** `benchmark_trials`; versioned files in `benchmark/`.
- **Server actions and API:** `submitTrial`, `/api/benchmark/run`, `/results`, `/files/[caseCode]/[documentType]`; `npm run eval:extraction`.
- **Permissions:** office only.
- **Tests:** `benchmark` (7), `document-review` "saves a trial once per position".
- **UX problems:** none to act on while frozen.
- **Missing:** 11 of 12 timed cases as last reported, committed result files.
- **Recommended expansion:** finish the round before anything else.
- **Depends on:** 9, 10.
- **Risk:** high if a screen, prompt or check changes during the round.

## 20. Deployment

**Implemented but needs validation.** Configuration only.

- **Existing functionality:** `render.yaml` for one web service in Singapore, secrets entered by hand, health check at `/login`; missing database files are named on screen.
- **Routes:** `/login` as health check.
- **Components:** `database-gate`.
- **Tables:** none.
- **Server actions and API:** `required-updates.ts`; `npm run build`, `npm start`.
- **Permissions:** the Render and Supabase account holders.
- **Tests:** `case-work` "covers every update file and finds none missing".
- **UX problems:** the free plan sleeps, so the first visit can be slow.
- **Missing:** a first deployment, a Content-Security-Policy header, error reporting, backups checked by a restore.
- **Recommended expansion:** deploy straight after Phase 1 and the timed cases.
- **Depends on:** 21, hosted Supabase. Needs Devanshi's approval.
- **Risk:** high because it is a first run close to the deadline.

## 21. Tests

**Partially implemented** (T).

- **Existing functionality:** 76 tests over access rules, workflow, review, checks, extraction and scoring. The database tests use the real schema.
- **Routes, components:** none tested directly.
- **Tables:** all tenant tables through `access-rules`.
- **Server actions and API:** database functions are tested; the TypeScript actions and API routes around them are not.
- **Permissions:** the strongest covered area.
- **UX problems:** not applicable.
- **Missing:** committed browser test of the main path, tests of API routes, automatic runs on GitHub.
- **Recommended expansion:** one browser test of the demo path, then a GitHub workflow.
- **Depends on:** a local or CI Supabase.
- **Risk:** low.

## 22. Accessibility and responsiveness

**Implemented but needs validation.** Automated checks pass (A). They find only part of what can go wrong.

- **Existing functionality:** labelled fields, linked errors, skip link, visible focus, keyboard-reachable tables, words beside every status colour, reduced motion, tables that stack on a phone.
- **Routes:** all.
- **Components:** `skip-link`, `form-field`, `data-table`, `states`, `ui/*`.
- **Tables, server actions, permissions:** not applicable.
- **Tests:** no committed test. The axe pass was run by hand.
- **UX problems:** long pages on a phone; the upload controls on the technician screen are smaller than the rest.
- **Missing:** a check with a screen reader, a real phone and a tablet width.
- **Recommended expansion:** include tablet width in the Phase 2 pass; add axe to the browser test.
- **Depends on:** 3, 21.
- **Risk:** low.
