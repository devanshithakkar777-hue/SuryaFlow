# Status at a glance

The web application is the deliverable. All data is synthetic. Terms used in this report:

| Area | Status |
| --- | --- |
| Features | Implemented in source code; per-feature status in the repository register |
| Automated tests, build | Passed locally on `8ccbe52` |
| Browser workflows | Verified locally, not on the hosted copy |
| AI benchmark | Recorded 26 and 27 December on synthetic documents; raw files in the repository |
| Hosted sign-in page | Verified directly on 29 December |
| Hosted Overview, AI Evaluation | Reported by the developer |
| Hosted Monitoring and other signed-in pages | Not verified |
| Hosted AI reading | Not verified |
| Hosted deployed commit | `8ccbe52`, deployed 11:05 IST (Render screenshot taken 29 December, 13:16 IST) |
| Hosted database performance | Timeouts seen; fix not verified |

## Database timeouts

Present in the code: a limit of four parallel signed-in queries (`src/lib/supabase/limit-fetch.ts`, unit tested) and
`supabase/tune-free-plan.sql` (longer time limit, less query planning). Verified locally: the walkthrough passes with
them, and planning time fell by about a third with the settings. **Hosted verification: none that is conclusive.** A desktop
run against the hosted database still logged failed counts after the request limit; whether the settings were already
applied then is not known.
