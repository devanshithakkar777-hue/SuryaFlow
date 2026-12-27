# Redesign contract: who changes what, and in which order

Owner: the coordination thread. 27 December 2026. Page work starts only when the foundation is handed over (section 4).

## 1. Base and rules

- **Base:** commit `82c3b8d` of `claude/project-thread-9zs1nq`. It is fully checked and stays unchanged as the fallback.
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
| Accessibility and regression | Prepare SuryaFlow release candidate | Tests and reports only. Faults go to the owner |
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

**Needed from the foundation, not in the base:**

1. `AttentionItem`: what happened, why it matters, what to do next, who is responsible, and a link.
2. `SourceTag`: says where a value comes from. Four kinds: official status recorded by staff, internal status, AI
   suggestion, checked by a person.
3. `Tooltip`, toast messages and a skeleton for each layout type.
4. Chart colours that work in light and dark, for Analytics and AI Evaluation.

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
11. Accessibility and regression on the whole product: all roles, 1440, 820 and 390 px, light and dark, keyboard, contrast

A finished workstream can go earlier if the ones before it are late. An unfinished one stays out, and its page keeps the
present layout on the new foundation. So the product can be submitted after any step.

## 7. Handover note for each workstream

Branch and commit, files changed, texts that changed, results of the checks, screenshots at 1440 and 390 px (saved in
`/mnt/project-files/redesign/screens/<letter>/`), each view covered (main, detail, loading, empty, error), and what is not done.
