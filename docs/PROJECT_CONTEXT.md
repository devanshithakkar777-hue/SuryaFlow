# Project context

Read this first, then `docs/parallel-contract.md`. Edited only by the coordination thread; send checkpoints there.
Updated 27 December 2026, 21:30 IST.

## Product
SuryaFlow is an operations platform for small rooftop solar installers in Gujarat, used by owners, coordinators, office staff and field technicians. PM Surya Ghar is its first scheme. It is not a government portal: official statuses are typed in by staff, with evidence. It is an assessment for Novixa Labs, planned for 29 December. Synthetic data only.

## Architecture
- One Next.js 16 and TypeScript application, Tailwind, small shared components in `src/components`. Pages in `src/app`, business logic in `src/modules/<area>`.
- Supabase for Postgres, sign-in and file storage. Each row belongs to an organisation. Row-level security controls reading; database functions check roles and control writing. History tables are append-only.
- Gemini reads documents. Fixed rules compare the values. A person decides. AI never sets a status, submits, sends or judges eligibility.
- Hosting: Render. Hosted SQL is run by hand from `supabase/update-*.sql`.
- This Next.js version differs from older ones: see `AGENTS.md`.

## On the integration branch
Branch `claude/redesign-integration`, never `main` (`83ffc4d`). It holds the redesigned product with every workstream merged.

| Part | Where |
|---|---|
| Overview, header search, customers with notes, consent and contact changes | `modules/{overview,customers}` |
| Applications, stages, equipment, status history, timeline | `modules/applications` |
| Documents: upload, suggested type, AI reading, review, file removal | `modules/document-intelligence` |
| Tasks, action centre, notifications (in the app only), technician phone view | `modules/{tasks,notifications,field}` |
| Monitoring: fixed rules, history, loan dates, escalation | `modules/monitoring` |
| Messages to customers, contact log, follow-ups, AI wording (English) | `modules/communications` |
| Ask SuryaFlow, read-only, answers with links | `modules/copilot` |
| Analytics for owners, each figure opens its records | `modules/{metrics,analytics}` |
| AI evaluation, AI history, daily AI limits | `modules/{benchmark,ai-history}` |
| Settings: company, team, targets, checklists, AI state | `src/app/(office)/settings` |
| Script policy, cookies, headers, safe logs | `src/proxy.ts`, `src/lib` |

The state of all 332 features is in `docs/SURYAFLOW_MASTER_CHECKLIST.md`, faults in `docs/defect-register.md`, both edited only by the audit thread. The plan is `docs/completion-plan.md`.

Checked locally on 27 December: 549 tests, type check, lint, build, the 16-step walkthrough with a stand-in for Gemini, `npm run test:smoke`, and `update-20261228.sql` on a database with demo data. **Not checked: this version on hosted Supabase or Render, a real phone, Safari, Firefox, a screen reader, and the new AI prompts with real Gemini.**

## Decisions that stay fixed
- The submission waits for the redesign. Fallback: `claude/project-thread-9zs1nq` at `82c3b8d`, which stays unchanged until Devanshi approves a practice update.
- A visit is a field task. Only monitoring decides why an application needs attention. Counts come from `modules/metrics`.
- Office admins cannot reopen a verified document. Closing an application cancels its open tasks.
- No portal integration, automatic sending, offline mode or subsidy calculation.
- Review branches may be pushed. `main`, merging to it, deployment and hosted SQL need Devanshi's approval each time.
- The timed round is finished: 153.0 s saved per pair (84.3%), one participant, synthetic cases, directional only. Do not add a 13th case or change the hosted rows.

## Installing an update
See `docs/migrations.md`. The practice project needs only `update-20261228.sql`, before the new app.

## Local checks
`npx supabase start`, `npx supabase db reset`, then `npm run check`. In cloud containers, set `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.

## Next
1. The quality pass is merged: `docs/release-report.md` and `docs/integration-report.md`.
2. Devanshi's approval to update the practice app, then the hosted check and a real phone.
3. Merge, real SQL and deployment, each with its own approval.
