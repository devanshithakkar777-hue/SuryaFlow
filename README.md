# SuryaFlow

An operations workspace for small rooftop solar installers in Gujarat who handle PM Surya Ghar applications for
many homeowners.

**The problem.** An installer's office tracks dozens of applications in spreadsheets and chat messages. Files stall
because a document is missing, a consumer number was typed wrongly, or nobody noticed a blocked site visit. SuryaFlow
shows which applications need attention and why, and keeps the evidence for every step.

**What it is not.** SuryaFlow is the installer's own record. It does not connect to the National Portal or a DISCOM,
stores no portal passwords or OTPs, and never decides eligibility or subsidy. Staff type in every official status.

## Main features

- **Customers:** search, duplicate checks, notes, a consent record and a history of contact changes
- **Applications:** one page per case with readiness, next action, equipment, notes and a full timeline
- **Stages:** a versioned scheme. An official stage needs a source and evidence
- **Documents:** Gemini can suggest the type and copies the values, fixed rules compare them with the application, and a person
  decides. An owner can remove a stored file, with a reason
- **Monitoring:** which cases need attention, why, who should act and what to do next, from fixed rules. It keeps a
  history of reasons, tracks loan dates and lets staff escalate to an owner
- **Field work:** planned visits, checklists, blockers and photos on a phone, checked by the office afterwards
- **Tasks and notifications:** automatic tasks for missing, rejected and mismatched documents, and an action centre.
  Notifications stay inside the app
- **Messages:** English, Hindi and Gujarati templates filled from recorded facts, with optional AI wording in English. Staff check, copy
  and send them outside SuryaFlow, then record that they did. Calls, visits and reminders are logged too
- **Ask SuryaFlow:** 13 kinds of question, answered from the records with links. It cannot change anything
- **Analytics:** counts, delays and workload, for owners. Each figure opens the records behind it
- **AI Evaluation:** accuracy, and the time taken by hand and with AI help. A history of every AI call, and
  daily limits
- **Settings:** company, team, roles, password resets, time targets and checklists

## Roles

| Role | Can do |
| --- | --- |
| Owner | Everything, including the team and roles, analytics, company settings, limits and removing a stored file |
| Coordinator | All office work, including official stages, reopening or replacing a verified document, and closure by the authority |
| Office administrator | Customers, applications, documents, tasks, messages and internal stages. No official stages |
| Field technician | Own visits and tasks, the site details they need, checklists and photos. Nothing else |

Every permission, row by row: [docs/role-permissions.md](docs/role-permissions.md).

## State of this version

| | |
| --- | --- |
| Checked on a local copy, 27 December 2026 | 549 tests, type check, lint, build, a 16-step walkthrough with a stand-in for Gemini, and a browser test in all four roles without Gemini |
| Not checked yet | This version on hosted Supabase and Render, a real phone, and its newer AI prompts with real Gemini |

Each feature and its proof: [the feature register](docs/SURYAFLOW_MASTER_CHECKLIST.md).

## How it is built

Next.js 16, React 19, TypeScript and Tailwind in one application. Supabase provides PostgreSQL, sign-in and private
file storage. Render hosts a practice copy of an earlier version; the real deployment has not been done. Gemini reads documents and words
short texts; without it, the app still works. What it receives: [docs/security.md](docs/security.md#what-gemini-receives).

## Quick start

You need Node.js 22 or later, and Docker for a local database.

```
npm ci
npx supabase start
npx supabase db reset
cp .env.example .env.local      # fill it in: see docs/setup.md
npm run seed:demo
npm run seed:documents
npm run dev
```

Open http://localhost:3000 and sign in with the `SEED_PASSWORD` you chose. Each account shows a different role:

| Account | Role | Try |
| --- | --- | --- |
| `owner@demo.suryaflow.test` | Owner | Analytics and Settings |
| `coordinator@demo.suryaflow.test` | Coordinator | Overview, then a case that needs attention |
| `admin@demo.suryaflow.test` | Office administrator | The same work, without official stages |
| `field@demo.suryaflow.test` | Technician | My tasks, on a phone-sized window |

`db reset` erases the local database. Never point it at a hosted one.

### Environment variables

| Name | Secret | Needed for |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Everything |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No | Everything |
| `SUPABASE_SECRET_KEY` | Yes | Files, team accounts, AI results and seeding |
| `GEMINI_API_KEY` | Yes | All AI features. Without it, staff type values, use fixed templates and see plain facts |
| `GEMINI_MODEL` | No | Optional. The default is `gemini-3.5-flash-lite` |
| `SEED_PASSWORD` | Yes | Demo accounts, on your computer only |

## Checks

| Command | What it does |
| --- | --- |
| `npm run check` | Type check, lint, tests and build, in that order |
| `npm test` | Unit, database and access-rule tests. Needs the local database |
| `npm run test:smoke` | Walks one case through the running app in a browser, in all four roles. Local only, with the app started without a Gemini key |
| `npm run eval:extraction` | Measures the AI alone on 12 synthetic cases. Uses the real Gemini key |
| `npm run eval:copilot` | Measures Ask SuryaFlow. Makes about 87 Gemini requests. Add `-- rules` to run the part without AI |

Other commands: `db:reset` rebuilds the local database, `db:types` regenerates the TypeScript types, `db:bundle`
writes an update file for the SQL editor, and `benchmark:generate` redraws the synthetic documents.

## Evaluation

Design and limits: [document intelligence](docs/document-intelligence.md). How to run it, and the results:
[benchmark](docs/benchmark.md). In one round of 12 synthetic cases with one participant, a case took 181.5 seconds by
hand and 28.5 seconds with AI help, review included. This is directional, not proof for real installers.
Only document reading was measured this way. [What is not measured](docs/known-limitations.md#ai-and-evaluation).

## Assumptions, exclusions and what comes next

What was assumed without interviewing an installer, what was left out and why, and what to build next are in the
[engineering note](docs/NOVIXA_ASSESSMENT_NOTE.md).

## Documentation

| For | Read |
| --- | --- |
| Setting up a computer and the demo accounts | [docs/setup.md](docs/setup.md) |
| Practice run and deployment on Render | [docs/deployment.md](docs/deployment.md) |
| Database changes | [docs/migrations.md](docs/migrations.md) |
| Something does not work | [docs/troubleshooting.md](docs/troubleshooting.md) |
| Structure, data flow and rules | [docs/architecture.md](docs/architecture.md) |
| Ask SuryaFlow: design and limits | [docs/copilot.md](docs/copilot.md) |
| Protection, and what is still open | [docs/security.md](docs/security.md) |
| Checking each role by hand | [docs/smoke-test.md](docs/smoke-test.md) |
| Whether this version is ready | [docs/release-report.md](docs/release-report.md), [docs/integration-report.md](docs/integration-report.md) |
| What it cannot do | [docs/known-limitations.md](docs/known-limitations.md) |
| Why it is built this way | [docs/NOVIXA_ASSESSMENT_NOTE.md](docs/NOVIXA_ASSESSMENT_NOTE.md), [docs/decisions.md](docs/decisions.md) |
| Showing it, or changing it live | [docs/DEMO_WALKTHROUGH.md](docs/DEMO_WALKTHROUGH.md), [docs/live-change-guide.md](docs/live-change-guide.md) |
| How AI was used to build it | [docs/ai-collaboration.md](docs/ai-collaboration.md) |
| What is left before submission | [docs/submission-checklist.md](docs/submission-checklist.md) |

All customers and documents in this repository are synthetic. Do not upload real ones.
