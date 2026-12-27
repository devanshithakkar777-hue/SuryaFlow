# Redesign contract: who changes what, and in which order

Owner: the coordination thread. 27 December 2026. Page work starts only when the foundation is handed over (section 4).

## The experience every page serves

> An installer opens SuryaFlow in the morning and immediately knows which applications are stuck, why they are stuck, who
> needs to act, what documents are missing, what the field team needs to do, and what can safely be communicated to
> customers. (Devanshi, 27 December 2026)

Each page answers its part of that and links to the next step. Prefer one complete path over more features.

## 1. Base and rules

- **Base:** commit `82c3b8d` of `claude/project-thread-9zs1nq`. It is fully checked and stays unchanged as the fallback.
  The redesign also contains `2a7a7a9`, which fixes planned visits in "Coming up" and in the task lists.
- **Branches:** the redesign is integrated on `claude/redesign-integration`, starting at the base. Each workstream works on
  `claude/redesign-<letter>` (for example `claude/redesign-a2`), starts from the integration branch and pushes only its own.
  Devanshi allowed pushing the redesign's review branches (27 December, 12:40 IST). Merging to `main` and deploying still
  need a separate yes. Never push the redesign to `claude/project-thread-9zs1nq`: the practice app is linked to it.
- **Presentation only.** No migration, no change to server actions, permissions, database functions or rules. A page may
  use an existing query. If a design needs new data, ask first, and leave the item out rather than invent it.
- **Do not touch:** `benchmark/**`, `src/modules/benchmark/**` except its result views (workstream E), the timed case
  screen (`evaluation/trial`, `trial-runner.tsx`), prompts, scoring, checks, `supabase/**`, `src/proxy.ts`,
  `package.json`, `next.config.ts`, `render.yaml`. No new dependency.
- **Tests stay as strict as they are.** Browser tests find things by button name, heading and label. Keep these texts. If
  one must change, name the old and new text in the handover; the coordination thread changes the test.

## 2. File ownership

One owner per path. Nobody else edits it; ask the owner.

| Workstream | Thread | Paths |
| --- | --- | --- |
| Foundation and Overview | Build the SuryaFlow assessment MVP | `src/app/globals.css`, `src/app/layout.tsx`, `src/components/**`, sign-in and no-access pages, `(office)/layout.tsx`, `(office)/overview`, `modules/overview/components`, `docs/product/design-system.md` |
| A1 Applications | Build the SuryaFlow assessment MVP, after Overview | `(office)/applications/**` except `[applicationId]/documents`, `modules/{applications,activity}/components` |
| A2 Customers | Audit SuryaFlow before the next build phase | `(office)/customers/**`, `modules/customers/components` |
| B Documents | Build document intelligence and benchmark | `(office)/documents`, `(office)/applications/[applicationId]/documents`, `modules/document-intelligence/components` |
| C1 Tasks and Action centre | Build field work, tasks and notifications | `(office)/tasks/**`, `(office)/action-centre`, `modules/{tasks,notifications}/components` |
| C2 Monitoring | Build application monitoring workspace | `(office)/monitoring`, `(office)/settings/monitoring`, `modules/monitoring/components` |
| D Messages | Build customer communication workspace | `(office)/communications/**`, `(office)/settings/contact`, `modules/communications/components` |
| E1 Ask SuryaFlow | Build SuryaFlow operational copilot | `(office)/copilot`, `modules/copilot/components` |
| E2 AI Evaluation | Build document intelligence and benchmark, after B | `(office)/evaluation/page.tsx`, `(office)/evaluation/history`, `modules/benchmark/components` except `trial-runner.tsx` |
| F Analytics | Build management analytics workspace | `(office)/analytics`, `modules/analytics/components` |
| G Technician phone view | Build field work, tasks and notifications, after C1 | `src/app/field/**`, `modules/field/components`, content of `field-shell.tsx` below the header |
| H Settings | Audit SuryaFlow before the next build phase, after A2 | `(office)/settings/**` except `monitoring` and `contact` |
| Polish and quality | Prepare SuryaFlow release candidate | Tests and reports during the page work, faults go to the owner. After step 10, any page, for corrections |
| Integration | Coordinate six parallel workstreams | `src/components/shell/nav.ts`, tests that span modules, this file |

Components used on another owner's page keep their props: `CustomerMessages`, `CaseSummary`, `TaskSection`,
`ActivityList`, `DocumentSection`. The page owner decides where they sit. The component owner decides how they look.

## 3. Shared components

Pages use these and do not build their own version. The foundation owner confirms the final names and props at handover.

| Need | Component today | Used for |
| --- | --- | --- |
| Page title, trail and main action | `PageHeader` | Every page. One main action at most |
| Titled block | `Section` | Every page |
| Key figures | `MetricStrip`, `Metric` | Overview, lists, analytics. Each figure opens the list behind it |
| Status | `Badge` with a meaning and an icon | All statuses |
| Priority | `PriorityBadge` | Tasks |
| List | `DataTable`, `Pager` | All lists. On phones each row becomes a stacked entry |
| Search and filters | `FilterToolbar`, `SearchInput`, `LinkTabs` | All lists. Filters stay in the address, so a view can be shared |
| Facts of a record | `DetailList` | Case, customer, task, message |
| History | `ActivityTimeline` | Case, customer, task |
| Side panel | `ui/sheet` | Quick detail and filters on phones |
| Confirmation | `ConfirmDialog` | Only for steps that are hard to undo |
| Empty, error, loading | `states`, `RouteError`, `ListLoading` | Every page |

**New in the foundation, all in `src/components`:**

| Component | Used for |
| --- | --- |
| `AttentionItem` | What happened, why it matters, what to do next, who is responsible, and a link |
| `SourceTag` | Where a value comes from: official status recorded by staff, internal status, AI suggestion, checked by a person |
| `StageTrack` | The small stage line of an application, on Overview, Applications and Customers |
| `ui/tooltip`, `ui/toast` | `Tooltip`, and `toast()`. The `Toaster` is already placed in both shells |
| `ListLoading`, `DetailLoading`, `SkeletonSection`, `SkeletonMetrics` | One loading layout per page type |
| `chart-1`, `chart-2`, `chart-3` | Chart colours for light and dark |

## 4. When page work may start

The foundation is ready when tokens, the shell and the shared components above are final, `npm run check` and
`npm run test:smoke` pass, and `design-system.md` shows each component with an example. After that, only its owner changes
tokens or shared components, and only on request.

Because every page inherits tokens and components, unchanged pages must already look right on the new foundation.

## 5. Words and patterns

| Use | For | Not |
| --- | --- | --- |
| Application | The case and its record | Case, file, project (in headings and buttons) |
| Stage | Where the application is | Step, phase |
| Status | Open, on hold, completed, withdrawn | Stage |
| Task, visit | Work for a person. A visit is a field task with a date | Job, ticket |
| Problem | A finding on a document | Error, issue, alert |
| Needs attention, Blocked, On track | The three results of monitoring | Critical, at risk, healthy |
| Verified | A person approved the document | Anything the AI read |
| Read by AI | Values from the AI, before a decision | Verified, confirmed |
| Reviewed, recorded as sent | Customer messages | Delivered, sent by SuryaFlow |

- **Attention:** say what happened, why it matters, what to do next and who is responsible. Wording comes from
  `assessCase()`, not from the page.
- **Official and internal:** an official stage always says that staff recorded it. Nothing suggests a portal connection.
- **AI:** its own surface colour and "Read by AI" or "Suggested by AI" until a person decides.
- **Colour** is never the only signal. Every status has words and an icon. No emojis.
- **Actions:** the main action sits at the top right, or fixed at the bottom on the technician view. Buttons start with a verb.
- **Numbers** come from `modules/metrics` or the existing queries. No trend or percentage without data behind it.
- **Empty states** say what will appear and give the next action. **Errors** say what to do and offer a retry.
- **Phones:** no sideways scrolling at 390 px. Touch targets are at least 44 px on the technician view.

## 6. Integration order

One at a time, with type check, lint, tests and build after each step, and the browser tests after steps 1, 2, 4, 7 and 9.

1. Foundation
2. Overview
3. Customers
4. Applications
5. Documents
6. Monitoring
7. Tasks and Action centre
8. Messages, Ask SuryaFlow, Analytics, AI Evaluation, in any order
9. Technician phone view
10. Settings
11. **Polish and quality pass** on the combined product, by the release candidate thread. It covers every route, all four
    roles, 1440, 820 and 390 px, light and dark, keyboard, focus, contrast, overflow, speed, terminology, and the empty,
    loading and error states. It corrects inconsistencies in the approved direction and does not redesign. It ends with a
    release-readiness report that separates passed, failed, not tested, and requires manual verification.

A finished workstream can go earlier if the ones before it are late. An unfinished one stays out, and its page keeps the
present layout on the new foundation. So the product can be submitted after any step.

**Dates (IST).** Devanshi asked Dev for submission by 29 December; Dev has not confirmed yet. The coordination thread plans:

| When | What |
| --- | --- |
| 28 December, 14:00 | Last workstream handover for merging |
| 28 December, 19:00 | Pages frozen. After that only corrections from the quality pass |
| 29 December | Hosted checks, phone check, demo rehearsal, submission. Deployment and merging need Devanshi's yes |

## 7. Handover note for each workstream

Branch and commit, files changed, texts that changed, results of the checks, screenshots at 1440 and 390 px (saved in
`/mnt/project-files/redesign/screens/<letter>/`), each view covered (main, detail, loading, empty, error), and what is not done.

Send the same note to the thread "Audit SuryaFlow before the next build phase". It is the only editor of the master
completion checklist (`docs/SURYAFLOW_MASTER_CHECKLIST.md`). For each checklist item of your module, say: where it is
implemented, which test or browser check actually ran, what is still open, and what it depends on. A page that renders is
not proof. Before you start, read only your module's section of that checklist.

| Checklist module | Workstream |
| --- | --- |
| B Dashboard | Foundation and Overview |
| C Customers | A2 |
| D Applications, M Activity history | A1 |
| E Documents, F Document intelligence | B |
| G Tasks | C1 |
| H Field operations | G |
| I Customer communication | D |
| J Monitoring | C2 |
| K Ask SuryaFlow | E1 |
| L Analytics | F |
| N Settings | H |
| O Design system | Foundation, then the quality pass |
| R Evaluation | E2 |

## 8. Functional gaps

The audit thread lists critical gaps. The coordination thread gives each one to the owner of the page, who fixes it together
with the redesign, so no page is worked on twice. A gap fix may change behaviour, which section 1 otherwise forbids, but
only with its own commit and test. If it needs a migration, the coordination thread assigns the number first.

Decided on 27 December, from the register's list. Each allowed read is one named, read-only query in the owner's module,
under the signed-in person's own access rules, with a test for the roles that may and may not see the result.

| Gap | Owner | Decision |
| --- | --- | --- |
| 2. Overview does not say which customers can be updated today | Foundation and Overview | One read, using the message categories that already exist |
| 3. Customer page lacks the planned visit, technician and messages | A2 | Allowed. Reuse `CustomerMessages` and the visit fields of the task list |
| 4. Technician sees no office phone number | G | Allowed. Test that a technician reads only their own company's number |
| 5. Contact changes are visible to owners only | None | Left out. Needs a migration; decide after the pages are done |
| 6. Demo data has no rejected file, blocked task or saved message | Coordination | Additive seed, tried locally. Seeding the practice project needs Devanshi's yes |
| 7. Settings do not show whether AI is available | H | Allowed. Show "set up" or "not set up" only, never a key or part of one |
| 8. Header search finds applications only | Foundation and Overview | Allowed for customers, same access rules |
