# Testing and quality report

29 December 2026, Linux container, Node 22, local Supabase, application code `8ccbe52`. Logs: [evidence/test-results](evidence/test-results).

All runs: 29 December 2026 on application code `8ccbe52`, local, unless noted.

| Test group | Result | What it does not show |
| --- | --- | --- |
| `npm run check`: types, lint, unit and database tests, build | 550 tests in 45 files pass | Not 550 verified features |
| `npm run test:smoke`, scripted browser | 11 / 11 | Nothing about hosted speed |
| `scripts/hosted-check.ts --local`, four roles | 28 / 29. AI reading failed: no Gemini key; typed values then passed | A phone-sized window is not a real phone |
| `node --test` in `desktop/` (commit `b0c7345`) | 4 / 4 | Helper functions only |
| `npm run eval:monitoring` | 47 / 47 synthetic rule cases | Rules match prepared answers, not an installer's real work |
| `npm audit --omit=dev` | 0 known vulnerabilities | Not a security audit |
| Desktop packaging | Built on the developer's Windows laptop | Not verified elsewhere |

## Verification matrix

| Area | Status | How verified | Result | Evidence |
| --- | --- | --- | --- | --- |
| Sign-in | Implemented | Tests, browser | Pass locally | walkthrough |
| Authorisation | Implemented | Access tests, sweep of tables and functions, browser | Pass locally | `tests/access-*.test.ts` |
| Database | Implemented | Built from migrations | Pass locally; hosted timeouts | |
| Storage | Implemented | Tests, browser upload | Pass locally | |
| Create and edit records | Implemented | Tests, browser | Pass locally | smoke |
| Stage transitions | Implemented | Tests, browser | Pass locally | smoke |
| AI extraction | Implemented | Benchmark (27 Dec) | See AI report | |
| Ask SuryaFlow | Implemented | Rules evaluation, browser without AI | Pass locally | |
| Notifications | Implemented | Tests, browser | Pass locally | walkthrough |
| Search | Implemented | Tests, browser | Pass locally | |
| Reporting | Implemented | Tests, pages opened | Pass locally | |
| Web build | – | `next build` | Pass | check |
| Hosted web | Partly verified | Direct check: sign-in page and redirect. Developer reported Overview and AI Evaluation load | Monitoring never confirmed; signed-in pages not independently checked | deployment section |
| Hosted AI reading | Not verified | No current reading observed | An earlier version read a document (developer practice run) | |
| Real phone, Safari, Firefox, screen reader | Not verified | – | – | |

The 550 tests are automated code checks, not 550 verified features. Feature status is in [the inventory](03-FEATURE-INVENTORY.md).

## Defect found on 29 December

Page queries exceeded Supabase's 8-second limit on the free database (error `57014`). Locally, one Overview load
spent about 1.3 s planning and 0.3 s running. Mitigations: `supabase/tune-free-plan.sql` and a limit of four parallel
requests. That these cure the hosted case is **not confirmed**.
