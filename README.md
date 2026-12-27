# SuryaFlow

An operations workspace for small rooftop solar installers in Gujarat who handle PM Surya Ghar applications for
many homeowners.

**The problem.** An installer's office tracks dozens of applications in spreadsheets and chat messages. Files stall
because a document is missing, a consumer number was typed wrongly, or nobody noticed a blocked site visit. SuryaFlow
shows which applications need attention and why, and keeps the evidence for every step.

**What it is not.** SuryaFlow is the installer's own record. It does not connect to the National Portal or a DISCOM,
stores no portal passwords or OTPs, and never decides eligibility or subsidy. Staff type in every official status.

## Main features

- **Applications and customers:** search, duplicate checks, and one page per case with readiness, notes and a full timeline
- **Stages:** a versioned scheme. An official stage needs a source and evidence
- **Documents:** Gemini copies the values, fixed rules compare them with the application, and a person decides
- **Monitoring:** which cases need attention, why, who should act and what to do next, from fixed rules
- **Field work:** planned visits, checklists, blockers and photos on a phone, checked by the office afterwards
- **Tasks and notifications:** automatic tasks for missing, rejected and mismatched documents, and an action centre.
  Notifications stay inside the app
- **Messages:** English templates filled from recorded facts. Staff check, copy and send them outside SuryaFlow, then
  record that they did
- **Ask SuryaFlow:** nine supported questions, answered from the records with links. It cannot change anything
- **Analytics:** counts, delays and workload, for owners
- **AI Evaluation:** accuracy, and the time taken by hand and with AI help. A history of every AI call

## Roles

| Role | Can do |
| --- | --- |
| Owner | Everything, including the team, analytics, monitoring limits and the office phone number |
| Coordinator | All office work, including official stages, reopening or replacing a verified document, and closure by the authority |
| Office administrator | Customers, applications, documents, tasks, messages and internal stages. No official stages |
| Field technician | Own visits and tasks, the site details they need, checklists and photos. Nothing else |

## How it is built

Next.js 16, React 19, TypeScript and Tailwind in one application. Supabase provides PostgreSQL, sign-in and private
file storage. Render is the intended host. Gemini reads documents and words two short summaries; without it, the app
still works. What it receives: [docs/security.md](docs/security.md#what-gemini-receives).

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

Open http://localhost:3000 and sign in as `owner@demo.suryaflow.test` with the `SEED_PASSWORD` you chose.
`db reset` erases the local database. Never point it at a hosted one.

### Environment variables

| Name | Secret | Needed for |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Everything |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No | Everything |
| `SUPABASE_SECRET_KEY` | Yes | Files, team accounts, AI results and seeding |
| `GEMINI_API_KEY` | Yes | AI reading, free questions in Ask SuryaFlow, and AI summaries. Without it, staff type values and see plain facts |
| `GEMINI_MODEL` | No | Optional. The default is `gemini-3.5-flash-lite` |
| `SEED_PASSWORD` | Yes | Demo accounts, on your computer only |

## Checks

| Command | What it does |
| --- | --- |
| `npm run check` | Type check, lint, tests and build, in that order |
| `npm test` | Unit, database and access-rule tests. Needs the local database |
| `npm run test:smoke` | Walks one case through the running app in a browser, in all four roles. Local only, with the app started without a Gemini key |
| `npm run eval:extraction` | Measures the AI alone on 12 synthetic cases. Uses the real Gemini key |
| `npm run eval:copilot` | Measures Ask SuryaFlow. Makes about 60 Gemini requests. Add `-- rules` to run the part without AI |

Other commands: `db:reset` rebuilds the local database, `db:types` regenerates the TypeScript types, `db:bundle`
writes an update file for the SQL editor, and `benchmark:generate` redraws the synthetic documents.

## Evaluation

Design and limits: [document intelligence](docs/document-intelligence.md). How to run it, and the results:
[benchmark](docs/benchmark.md). In one round of 12 synthetic cases with one participant, a case took 181.5 seconds by
hand and 28.5 seconds with AI help, review included. This is directional, not proof for real installers.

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
| Whether this version is ready | [docs/release-report.md](docs/release-report.md) |
| What it cannot do | [docs/known-limitations.md](docs/known-limitations.md) |
| Why it is built this way | [docs/engineering-note.md](docs/engineering-note.md), [docs/decisions.md](docs/decisions.md) |
| Showing it, or changing it live | [docs/demo-script.md](docs/demo-script.md), [docs/live-change-guide.md](docs/live-change-guide.md) |
| How AI was used to build it | [docs/ai-collaboration.md](docs/ai-collaboration.md) |
| What is left before submission | [docs/submission-checklist.md](docs/submission-checklist.md) |

All customers and documents in this repository are synthetic. Do not upload real ones.
