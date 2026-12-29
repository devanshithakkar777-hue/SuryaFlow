# Testing and quality report

29 December 2026, Linux container, Node 22, local Supabase, application code `8ccbe52`. Logs: [evidence/test-results](evidence/test-results).

| Command | Result |
| --- | --- |
| `npm run check` (type check, lint, `vitest`, `next build`) | Pass: 550 tests in 45 files |
| `npm run test:smoke` | 11 / 11 browser steps |
| `npx tsx scripts/hosted-check.ts --local` | 28 / 29. Failed: AI reading, no Gemini key here; the next step typed values and passed |
| `node --test` in `desktop/` | 4 / 4 (settings and URL helpers only) |
| `npm audit --omit=dev` | 0 known vulnerabilities |
| Desktop packaging | Not run here (needs Windows). Built on the developer's laptop on 29 December |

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
| Hosted web | Partly verified | Developer reported Overview loads after the fix | Monitoring unconfirmed; hosted check not run | |
| Electron start-up | Implemented | Developer's laptop | Reaches sign-in; developer reported pages load | |
| Installer | Built | Files present, checksummed | – | [manifest](release/RELEASE-MANIFEST.md) |
| Clean-machine install | Not verified | – | – | |
| Real phone, Safari, Firefox, screen reader | Not verified | – | – | |

The 550 tests are automated code checks, not 550 verified features. Feature status is in [the inventory](03-FEATURE-INVENTORY.md).

## Defect found on 29 December

Page queries exceeded Supabase's 8-second limit on the free database (error `57014`). Locally, one Overview load
spent about 1.3 s planning and 0.3 s running. Mitigations: `supabase/tune-free-plan.sql` and a limit of four parallel
requests. That these cure the hosted case is **not confirmed**.
