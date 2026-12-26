# SuryaFlow

Operations workspace for rooftop solar installers in Gujarat who manage PM Surya Ghar applications for
many homeowners. It shows which applications need attention, keeps documents and stage evidence together,
and gives field staff their own task view.

SuryaFlow is an installer's own record. It does not connect to the National Portal, does not store portal
passwords or OTPs, and never decides eligibility or subsidy.

Architecture, data model and security rules: [docs/architecture.md](docs/architecture.md).
Decisions: [docs/decisions.md](docs/decisions.md).

## Set up

You need Node.js 22 or later and a Supabase project.

1. Install packages: `npm ci`
2. Create the database, one of:
   - **SQL editor:** paste [supabase/setup.sql](supabase/setup.sql) and run it once, then run
     [supabase/verify.sql](supabase/verify.sql). Every row should show `ok = true`. Then run each update
     file once, in this order: `update-20261226000006.sql`, `update-20261226000008.sql`,
     `update-20261226001000.sql`, `update-20261226001500.sql`.
   - **CLI:** `npx supabase link --project-ref <ref>` then `npx supabase db push`
3. In Supabase, turn off **Authentication > Sign In / Providers > Allow new users to sign up**. Owners add
   staff from the Team page.
4. Copy `.env.example` to `.env.local` and fill it in.
5. Create the first owner, one of:
   - **Demo:** `npm run seed:demo` creates a synthetic installer with 14 applications and four accounts. The
     owner signs in as `owner@demo.suryaflow.test` with your `SEED_PASSWORD`.
   - **Your own company:** follow the steps at the top of [supabase/create-owner.sql](supabase/create-owner.sql).
6. Start the app: `npm run dev`

## Deploy to Render

1. In Render, choose **New > Blueprint** and select this repository. It reads [render.yaml](render.yaml).
2. Enter the four values it asks for: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY` and `GEMINI_API_KEY`. Do not add `SEED_PASSWORD`; run the seed from your computer.
3. Wait for the first deploy, then open the address Render shows and sign in.

The two `NEXT_PUBLIC_` values are built into the app, so redeploy after changing them. The free plan sleeps when
idle and takes about a minute to wake, so open the app before a demonstration.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm test` | Unit and access-rule tests. Needs the local Supabase stack |
| `npx supabase start` | Local Supabase in Docker |
| `npm run db:reset` | Rebuild the local database from the migrations |
| `npm run seed:documents` | Add two synthetic applications with documents, for trying the review screen |
| `npm run eval:extraction` | Measure the AI alone on the 12 benchmark cases. Needs `GEMINI_API_KEY` |
| `npm run benchmark:generate` | Redraw the synthetic documents after a change to `benchmark/cases.ts` |
| `npm run db:types` | Regenerate TypeScript types after a migration |
| `npm run db:bundle -- <version>` | Write an update file for the SQL editor, from that migration on |

The access-rule tests create accounts and rows, so they refuse to run against anything but localhost.

## Document intelligence and benchmark

Design, limits and the evaluation protocol: [docs/document-intelligence.md](docs/document-intelligence.md).

1. Run every `supabase/update-*.sql` file your database does not have yet, in number order.
2. Run `npm run seed:documents`, open **Documents**, choose Jignesh Harilal Parmar and read each document.
3. Run `npm run eval:extraction` and commit the files it writes to `benchmark/results`.
   Do not open `answers-*.json` or `benchmark/cases.ts` before your timed cases.
4. Open **AI Evaluation**, choose **Start a timed case** and do all 12 cases with one account. Then use
   **Download results** and commit that file too.
