# Set up SuryaFlow

You need Node.js 22 or later. Use either a local database (needs Docker) or a hosted Supabase project.

## 1. Database

**Local.** This is the one to use for tests.

1. `npm ci`
2. `npx supabase start`
3. `npx supabase db reset`. This erases the local database and builds it from the migrations.
4. `npx supabase status` shows the address and the keys for step 2.

**Hosted.** For a practice project, follow [deployment.md](deployment.md). In short: follow "New hosted database" in [migrations.md](migrations.md). Then turn off **Allow new users to sign
up** under **Authentication > Sign In / Providers**. Owners add staff from the Team page.

## 2. Environment variables

Copy `.env.example` to `.env.local` and fill it in. Git ignores `.env.local`. Never commit it or show it on a shared screen.

| Name | Where to find it | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase, **Project settings > API** | Sent to browsers. Fixed when the app is built |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Project settings > API keys** | Sent to browsers. Fixed when the app is built |
| `SUPABASE_SECRET_KEY` | **Project settings > API keys** | Skips the access rules, so it stays on the server. Never add `NEXT_PUBLIC_` to its name |
| `GEMINI_API_KEY` | Google AI Studio | Optional. Without it, staff type values, and Ask SuryaFlow and monitoring show facts without a summary |
| `GEMINI_MODEL` | | Optional. The default is `gemini-3.5-flash-lite` |
| `SEED_PASSWORD` | You choose it, 10 characters or more | For the demo accounts. Do not set it on Render |

The app does not start without the first two, and names what is missing.

## 3. Demo data and accounts

`npm run seed:demo` creates a synthetic installer with 16 applications and four accounts.
`npm run seed:documents` adds two applications with documents to review. Both add only what is missing.

| Account | Role | Opens |
| --- | --- | --- |
| `owner@demo.suryaflow.test` | Owner | Overview |
| `admin@demo.suryaflow.test` | Office administrator | Overview |
| `coordinator@demo.suryaflow.test` | Coordinator | Overview |
| `field@demo.suryaflow.test` | Field technician | My tasks |

All four use the `SEED_PASSWORD` from the first time you ran the seed. Running it again with another password does not
change them. Give the password to a reviewer privately, never in the repository.

For a real company instead, follow the steps at the top of [create-owner.sql](../supabase/create-owner.sql).

## 4. Start and check

1. `npm run dev`, then open http://localhost:3000.
2. `npm run check` runs the type check, lint, tests and build. The tests need the local database and refuse any other.
3. For the browser test, start the app and run `npm run test:smoke` in a second terminal. Start that app without
   `GEMINI_API_KEY`, because the test types the values by hand. It uses Chrome from your computer. Set `SMOKE_BROWSER` to the path of another Chromium browser, or `SMOKE_URL` for another local port.
   It adds one synthetic customer each time.
