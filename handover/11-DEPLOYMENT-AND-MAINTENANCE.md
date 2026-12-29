# Deployment and maintenance

## Configured (in `render.yaml` and Supabase)

The Render dashboard itself was not inspected by the author; a developer screenshot taken 29 December at 13:16 IST showed `8ccbe52` live, deployed 11:05 IST.

| | |
| --- | --- |
| Host | Render free web service, Singapore, `render.yaml`, automatic deploys off |
| Branch | `claude/project-thread-ycu371` (set by the developer on 29 December) |
| Build, start | `npm ci --include=dev && npm run build`, `npm run start` |
| Health check | `/login` |
| Database | Supabase free practice project `suryaflow-rehearsal` |
| Variables | `NODE_VERSION`, the two `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY` |

**Migrations:** back up, run new SQL files once and in order, then `supabase/verify.sql`, then deploy.
**Migration status:** the developer reported that `update-20261228.sql` and `verify.sql` ran without errors, all checks true.

**Rollback:** set the branch to `claude/project-thread-9zs1nq` (`82c3b8d`) and deploy. SQL is not undone; that version
ran against the updated database in a local test.
**Logs:** Render **Logs**; Supabase reports.

**Free-tier limits:** the server sleeps when idle; a Supabase project pauses after about a week of inactivity; small
database compute has caused timeouts; Gemini has daily quotas.

## Observed on 29 December

| Time (IST) | Observation | Source |
| --- | --- | --- |
| 10:36 to 10:50 | Page queries cancelled after 8 seconds (`57014`) | Render logs (developer screenshots) |
| about 11:50 | Overview loads after the settings file was run | Developer report |
| 12:11 to 12:13 | 502, no running instance; recovered by itself. Cause unknown | Screenshot and direct checks |
| 12:33 | Sign-in page 200 after a 37-second cold start; signed-out pages redirect to sign-in | Direct check |

## Recommended, not configured

Paid database compute and backups; uptime and error monitoring; CI running `npm run check`; monthly dependency
updates; a signed desktop release with a version bump and new checksums for each build (there is no auto-update).
