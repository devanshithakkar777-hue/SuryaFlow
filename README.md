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
     [supabase/verify.sql](supabase/verify.sql). Every row should show `ok = true`.
   - **CLI:** `npx supabase link --project-ref <ref>` then `npx supabase db push`
3. In Supabase, turn off **Authentication > Sign In / Providers > Allow new users to sign up**. Owners add
   staff from the Team page.
4. Copy `.env.example` to `.env.local` and fill it in.
5. Create the synthetic demo installer: `npm run seed:demo`
6. Start the app: `npm run dev`

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm test` | Unit and access-rule tests. Needs the local Supabase stack |
| `npx supabase start` | Local Supabase in Docker |
| `npm run db:reset` | Rebuild the local database from the migrations |
| `npm run db:types` | Regenerate TypeScript types after a migration |
| `npm run db:bundle` | Regenerate `supabase/setup.sql` after a migration |

The access-rule tests create accounts and rows, so they refuse to run against anything but localhost.
