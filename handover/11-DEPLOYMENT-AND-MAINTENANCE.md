# Deployment and maintenance

## Configured now

| | |
| --- | --- |
| Host | Render free web service, Singapore, `render.yaml`, automatic deploys off |
| Branch | `claude/project-thread-ycu371` (set by the developer on 29 December) |
| Build, start | `npm ci --include=dev && npm run build`, `npm run start` |
| Health check | `/login` |
| Database | Supabase free practice project `suryaflow-rehearsal` |
| Variables | `NODE_VERSION`, the two `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY` |

**Migrations:** back up, run new SQL files once and in order, then `supabase/verify.sql`, then deploy.
**Rollback:** set the branch to `claude/project-thread-9zs1nq` (`82c3b8d`) and deploy. SQL is not undone; that version
ran against the updated database in a local test.
**Logs:** Render **Logs**; Supabase reports.

**Free-tier limits:** the server sleeps when idle; a Supabase project pauses after about a week of inactivity; small
database compute has caused timeouts; Gemini has daily quotas.

## Recommended, not configured

Paid database compute and backups; uptime and error monitoring; CI running `npm run check`; monthly dependency
updates; a signed desktop release with a version bump and new checksums for each build (there is no auto-update).
