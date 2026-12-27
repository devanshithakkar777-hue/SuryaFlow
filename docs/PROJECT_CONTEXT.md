# Project context

Read this first, then `docs/parallel-contract.md`. Edited only by the coordination thread; send checkpoints there.
Updated 27 December 2026, 11:45 IST.

## Product
SuryaFlow is an operations platform for small rooftop solar installers in Gujarat, used by owners, coordinators, office staff and field technicians. PM Surya Ghar is its first scheme. It is not a government portal: official statuses are typed in by staff, with evidence. It is an assessment for Novixa Labs, due 27 December, 28 December at the latest. Synthetic data only.

## Architecture
- One Next.js 16 and TypeScript application, Tailwind, small shared components in `src/components`. Pages in `src/app`, business logic in `src/modules/<area>`.
- Supabase for Postgres, sign-in and file storage. Each row belongs to an organisation. Row-level security controls reading; database functions check roles and control writing. History tables are append-only.
- Gemini reads documents. Fixed rules compare the values. A person decides. AI never sets a status, submits, sends or judges eligibility.
- Hosting: Render. Hosted SQL is run by hand from `supabase/update-*.sql`.
- This Next.js version differs from older ones: see `AGENTS.md`.

## On the integration branch
Branch `claude/project-thread-9zs1nq`, never `main` (`83ffc4d`).

| Part | Where | State |
|---|---|---|
| Customers, applications, stages, tasks, documents | `modules/{customers,applications,tasks,document-intelligence}` | working |
| Phase 1: blocked-task alert, document conflicts, reopening, closure evidence, task cancellation | same | working, approved by Devanshi |
| Customer messages: templates, review, copy, history | `modules/communications` | working in English; Hindi and Gujarati templates stay hidden until a fluent reader approves them |
| Design system and shell | `components`, `docs/product/design-system.md` | working; pages adopt it one by one |
| Management analytics, owners only | `modules/{metrics,analytics}` | working |
| Monitoring rules, page and thresholds | `modules/monitoring` | working |
| Copilot, read-only, nine questions, answers with links | `modules/copilot` | working; not measured with real Gemini |
| Field work: visits, checklists, blockers, photos, office review, task history | `modules/{field,tasks}` | working; no offline mode |
| Automatic tasks from three fixed rules; task list | `modules/tasks` | working |
| Case rules: replacing verified copies, closing and reopening | `modules/applications` | working |
| Overview by person or company; customer list and customer page | `modules/{overview,customers}` | working |
| Notifications and action centre, in the app only | `modules/notifications` | working |
| Security fixes: file paths, cookies, headers, safe logs | `src/proxy.ts`, `src/lib` | working |
| Document list, evaluation page, AI history | `modules/{document-intelligence,benchmark,ai-history}` | working |
| Submission documents | `docs/engineering-note.md` and related files | describe release 1 |
| Application workspace: list, readiness, status history, internal notes, full case timeline | `modules/applications` | working |

Checked on 27 December, locally: 380 tests, including access by role and company, type check, lint, build, the 16-step browser walkthrough with a stand-in for Gemini, `npm run test:smoke`, and the SQL update (twelve migrations) on a database with demo data.

Every planned part of the full version is on it.

## Decisions that stay fixed
- The full version (this branch) is the preferred submission. The smaller release (`feature/platform-quality`, `3b3422a`) is the fallback and stays unchanged. The choice is final at 20:00 IST on 27 December.
- A visit is a field task. Only monitoring decides why a case needs attention. Counts come from `modules/metrics`.
- Office admins cannot reopen a verified document. Closing an application cancels its open tasks.
- Customer messages are templates that people send. No portal integration, automatic sending, offline mode or subsidy calculation.
- Review branches may be pushed. `main`, merging to it, deployment and hosted SQL need Devanshi's approval each time.

## Blockers
- Devanshi reports all 12 timed cases complete. They exist only in the hosted table `benchmark_trials`. Until the download is saved in Git: no reset, seed or new SQL on that database, no further timed case, and time saved is "not measured".
- Nothing after `83ffc4d` has been checked on hosted Supabase or Render.

## Installing the update
Only after the timed results are saved, a backup and an approval: start the new code first, then run `update-20261226001500.sql`, then `update-20261227.sql`. The old code cannot show the new attention reasons.

## Local checks
`npx supabase start`, `npx supabase db reset`, then `npm run check`. In cloud containers, set `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.

## Next
1. Save the timed results and correct the documents for the full version.
2. Rehearse on a second Supabase project and Render, with real Gemini and a real phone.
3. Ask Devanshi for the merge, the hosted SQL and the deployment, each separately.
