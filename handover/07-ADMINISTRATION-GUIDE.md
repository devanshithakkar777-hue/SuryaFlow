# Administration guide

**Initial setup.** Set up the database ([migrations](../docs/migrations.md)), turn off public sign-up in Supabase
Authentication, create the first owner with `supabase/create-owner.sql`, then add staff under **Settings → Team**.

| Role | Can |
| --- | --- |
| Owner | Everything, including Analytics, team and settings |
| Coordinator | Office work, including official stages |
| Office administrator | Office work, internal stages only |
| Field technician | Own tasks and those sites only |

Full matrix: [role permissions](../docs/role-permissions.md).

| Topic | How |
| --- | --- |
| Team | **Settings → Team**: add members, set passwords, deactivate |
| Workflow settings | **Settings**: company, contact number, monitoring limits, checklists, AI. Scheme stages are read-only data; a change needs a new scheme version |
| Storage | Private bucket; an owner can remove a file with a reason |
| Database maintenance | Run new update files once, in order, after backing up. Run `ANALYZE` after large changes |
| Slow or failing pages on the free plan | `supabase/tune-free-plan.sql`; undo lines are in the file |
| Demo reset | Follow **Reset** in [the walkthrough](../docs/DEMO_WALKTHROUGH.md). Never seed or reset the project holding benchmark results |
| Monitoring | Render logs and Supabase reports. No external alerting is set up |
| Backups | Not configured. Export with `supabase db dump` and copy storage, or use a paid plan with backups |
| Revoke access | Deactivate the member; it applies on their next request. Rotate keys in Supabase and Google if exposed |

Troubleshooting: [docs/troubleshooting.md](../docs/troubleshooting.md).
