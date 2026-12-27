# Release report: release 1

27 December 2026. Branch `feature/platform-quality`. It is `main` (`83ffc4d`), the approved workflow fixes of Phase 1
(`88ac9ed`), the security fixes (`e9600ab`) and the documents. It is not merged and not deployed.

## Recommendation

**Go for merge, once the 12 timed benchmark cases are saved. Go for deployment as a demonstration with synthetic data,
followed at once by the [hosted check](smoke-test.md#after-a-deployment).** No release blocker is open in the code.

**No-go for real customers.** The hosted version is untested, consent is not recorded, and free Gemini use is not
suitable for real documents.

## Results

Run on a local Supabase and a production build of this branch. "Local" is the only level reached so far.

| Check | Command | Result |
| --- | --- | --- |
| Type check, lint, build | `npm run check` | Pass |
| Unit, database and access tests | `npm run check` | 94 of 94 pass |
| Browser journey in all four roles | `npm run test:smoke` | 10 of 10 steps pass |
| Dependencies | `npm audit` | 0 known vulnerabilities |
| Database | `supabase/verify.sql` | 6 of 6 pass |
| Update file on a database with existing data | `update-20261226001500.sql` | Ran cleanly. No rows lost |
| Clean copy with only the two public values | `npm ci --include=dev && npm run build` | Builds, and the sign-in page opens. Run on `main` before these changes |
| Accessibility | axe, 19 pages, desktop and phone widths | No WCAG A or AA problem found. Run before Phase 1 was added |
| Speed with 1,000 applications | Query plans and page timings | Queries 2 to 79 ms, pages 34 to 96 ms on one computer. Run before Phase 1 was added |

One failure came up on the way. The first browser run on the combined version stopped at step 8 of 10, because the test
found the same note from an earlier run. The test was wrong, not the app. It now uses a new note each time, and passed
twice in a row.

## What was tested, and where

| Area | Locally verified | Integration-tested | Hosted | Not yet tested |
| --- | --- | --- | --- | --- |
| Sign-in, sign-out, session refresh, access turned off | Yes | Yes | No | |
| Roles and company isolation | Yes | Yes | No | |
| Files: upload limits, wrong types, foreign paths | Yes | Yes | No | |
| Stages, tasks, history, closing | Yes | Yes | No | |
| AI reading: failures, wrong key, two reads at once | Yes | With a stand-in model | No | |
| AI reading: real answers | Measured once on 12 synthetic cases, before this branch | | No | A real reading on this branch |
| Render configuration | Build and start commands only | | No | The Blueprint itself |
| Real phone, screen reader, weak signal | | | No | All three |
| Hidden instructions in a document, against the real model | | | No | Yes |

## Findings

### P0, release blockers

None open in the code. One condition: **do not merge, deploy or run new SQL until all 12 timed cases are saved.**
Changing the running copy earlier would spoil the comparison.

### P1, important

| Finding | State |
| --- | --- |
| A prepared file path could open another installer's document | Fixed in the database and the app, with tests |
| Failed AI readings wrote whole provider replies to the log | Fixed, with tests |
| A push to `main` could have changed the live app without a decision | Fixed. Deployment is manual |
| Five workflow gaps from the audit, such as unnoticed blocked tasks | Fixed in Phase 1 |
| Nothing is verified on hosted Supabase or Render | Open. Needs an approved deployment |
| Consent, file deletion and a paid Gemini plan | Open. Needed before real customers, not for the demonstration |

### P2, improvements

Fixed: the session cookie is closed to scripts and HTTPS-only in production, oversized uploads are refused early, wrong
file types get a clear message, and the "Skip to content" link is visible.

Open:

- No limit on AI readings, and no full security policy for scripts
- No password reset in the app. An owner must use the Supabase dashboard
- The document list shows 200 items at most, without saying so
- The health check does not test the database
- After a form error, the cursor does not move to the first wrong field
- Tests do not run automatically on GitHub

### P3, future

Two-step sign-in, virus scanning, notifications outside the app, offline use for technicians, and an authorised portal
connection if one becomes available. Security details: [security.md](security.md).

## Remaining risks

1. Hosted settings may differ from the local copy, mainly sign-in limits, storage and keys.
2. The SQL order matters: new app first, then the update. After the SQL there is no way back to the old app.
3. The free Render plan sleeps. Open the app before the demonstration.
4. Accuracy was measured on synthetic documents made by the same team. Real scans will be harder.

Product limits: [known-limitations.md](known-limitations.md).

## Steps to release

Each step marked **approval** needs Devanshi's explicit yes.

1. Save all 12 timed cases and commit the result files.
2. **Approval:** merge this branch into `main`. Run `npm run check` on the merged commit.
3. Back up the hosted database. See [migrations.md](migrations.md).
4. **Approval:** deploy to Render. See [deployment.md](deployment.md).
5. **Approval:** run `update-20261226001500.sql` in Supabase, then `verify.sql`.
6. Do the hosted check with all four accounts.
7. If a check fails, fix forward. Do not start the old version after step 5.
