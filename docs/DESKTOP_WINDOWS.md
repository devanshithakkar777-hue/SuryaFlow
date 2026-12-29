# SuryaFlow desktop app for Windows

An extra way to run SuryaFlow for demonstrations. The hosted web app is unchanged.

## How it works

Electron (`desktop/main.mjs`) starts the production Next.js build (`output: "standalone"`) as a child
process on `127.0.0.1` and a free port, waits for `/login` to answer, then shows it in a window.
Pages, server actions and API routes run on this computer. The database, sign-in, files (Supabase)
and document reading (Gemini) still need the internet.

| | Desktop | Render |
| --- | --- | --- |
| Server runs on | This laptop | Render, Singapore |
| Cold start after idle | None | Yes on the free plan |
| Database and files | The same Supabase project | The project set in Render |
| Updates | Rebuild and reinstall | Manual deploy |

A local server removes the Render wait only. A slow or paused Supabase project is just as slow here.

## Prerequisites

Windows 10 or 11 (64-bit), Node.js 22 or later, Git, and the `.env.local` of the Supabase project to
demonstrate with (the rehearsal project).

## Build the installer (PowerShell, in the repository folder)

```powershell
# .env.local must be in this folder first
npm ci
npm run desktop:install
npm run desktop:test
npm run desktop:dist
```

Output:

- `desktop\dist\SuryaFlow-Setup.exe` (installer)
- `desktop\dist\SuryaFlow-Portable.exe` (no installation; slower to open because it unpacks each time)

## Give the installed app its keys (once)

```powershell
New-Item -ItemType Directory -Force "$env:APPDATA\SuryaFlow"
Copy-Item .env.local "$env:APPDATA\SuryaFlow\suryaflow.env"
notepad "$env:APPDATA\SuryaFlow\suryaflow.env"   # delete SEED_PASSWORD and anything else not listed below
```

| Name | Needed |
| --- | --- |
| `SUPABASE_SECRET_KEY` | Yes |
| `GEMINI_API_KEY` | No. Without it, staff type document values by hand |
| `GEMINI_MODEL` | No |
| `NEXT_PUBLIC_SUPABASE_URL` | At build time. If also in this file, it must match the build |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | At build time |

## Other commands

| Command | Does |
| --- | --- |
| `npm run desktop:dev` | Desktop window on `next dev`, using `.env.local` |
| `npm run desktop:build` | Production build copied to `desktop\app-server` |
| `npm run desktop:smoke` | After `desktop:build`: starts it hidden, checks sign-in page, styles and scripts, quits |

The smoke result is also written to `%APPDATA%\SuryaFlow\smoke.json`.

## Test on Windows

1. `npm run desktop:build`, then `npm run desktop:smoke`: `"ok":true`.
2. Install `SuryaFlow-Setup.exe` and open it. Windows may warn about an unknown publisher
   (More info, Run anyway), because the installer is not code-signed.
3. Sign in, open a case, upload a synthetic document, open its preview.
4. Close and reopen: you stay signed in.
5. Close the window, then check Task Manager: no SuryaFlow process remains.

## Security and distribution

- The installer holds the Supabase address and publishable key (public by design). It holds no secret
  key and no Gemini key. The build stops if a secret from `.env.local` appears in the packaged files.
- `suryaflow.env` is plain text in your Windows profile. The secret key in it bypasses row-level
  security, so anyone using your Windows account can read the whole database.
- **Do not send the key file, or a laptop set up with it, to an assessor.** The installer alone does
  not start without a key. Give others the hosted web address instead.
- The window has no Node access, is sandboxed, and stays on the local app. Web, mail and phone links
  open in the Windows default app. The server listens on this computer only.

## Known limitations

Not offline. No auto-update. Not code-signed. Windows x64 only. One copy runs at a time.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Port 3000 is busy | Nothing to do: a free port is chosen each start |
| "Settings file not found" or "SUPABASE_SECRET_KEY is missing" | Create the file above |
| "The local server could not start" or "did not answer" | Read `%APPDATA%\SuryaFlow\server.log`; check antivirus did not block it |
| Sign-in fails or pages time out | Check the internet connection and that the Supabase project is not paused |
| `desktop:dist` fails on a symbolic link | Turn on Windows Developer Mode, or use an administrator PowerShell |
| `desktop:dist` fails on a file in use | Close SuryaFlow and run it again |
