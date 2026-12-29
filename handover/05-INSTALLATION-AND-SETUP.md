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

## Windows desktop

Built for Windows x64; the guide targets Windows 10 and 11. It was run on the developer's Windows laptop only.

1. Run `SuryaFlow-Setup.exe`. It is **not code-signed**: SmartScreen may warn (More info → Run anyway).
2. Verify the file first: `Get-FileHash .\SuryaFlow-Setup.exe -Algorithm SHA256` and compare with the
   [manifest](release/RELEASE-MANIFEST.md).
3. Once, create `%APPDATA%\SuryaFlow\suryaflow.env` with `SUPABASE_SECRET_KEY` (required) and `GEMINI_API_KEY`
   (optional).
4. Open SuryaFlow and sign in. Internet is required.
5. Uninstall from Windows **Installed apps**. Delete `%APPDATA%\SuryaFlow` to remove the key file.

**Not portable to other people as it is.** The installer is built for one Supabase project and needs that project's
secret key, which grants access to the whole database. Do not send it to a reviewer. Building it, and
troubleshooting: `docs/DESKTOP_WINDOWS.md` on branch `claude/project-thread-412nd3`.
