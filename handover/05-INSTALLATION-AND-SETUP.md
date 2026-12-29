# Installation and setup

## Web

Needs Node.js 22, Git, Docker (for a local database) or a Supabase project.

```bash
git clone https://github.com/devanshithakkar777-hue/SuryaFlow.git
cd SuryaFlow
git checkout claude/project-thread-ycu371
npm ci
npx supabase start          # local database; needs Docker
npx supabase db reset       # builds it from supabase/migrations; erases local data
cp .env.example .env.local  # then fill it in
npm run seed:demo           # synthetic installer, 16 applications, four accounts
npm run seed:documents      # sample documents to review
npm run dev                 # http://localhost:3000
```

| Variable | Secret | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Project address; fixed at build time |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No | Access as the signed-in person; fixed at build time |
| `SUPABASE_SECRET_KEY` | Yes | Accounts, file links, saving AI results |
| `GEMINI_API_KEY` | Yes | Optional; without it values are typed by hand |
| `GEMINI_MODEL` | No | Optional, default `gemini-3.5-flash-lite` |
| `SEED_PASSWORD` | Yes | Demo seed only, 10+ characters |

A hosted database is set up with the SQL files in order: [migrations](../docs/migrations.md), [deployment](../docs/deployment.md).

Build and test: `npm run build && npm start`; `npm run check` (types, lint, tests, build; needs the local database);
`npm run test:smoke` (app running without a Gemini key). More: [setup](../docs/setup.md), [troubleshooting](../docs/troubleshooting.md).

