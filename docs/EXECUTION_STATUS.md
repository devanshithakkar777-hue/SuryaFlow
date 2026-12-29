# Execution status, 29 December 2026

Branch `claude/project-thread-ycu371`: the redesigned version (`claude/redesign-integration`), with the handover
documents and the feature register merged in. Not merged to `main`, not deployed.

## Run today, on a local copy

| Check | Result |
| --- | --- |
| `npm run check` (types, lint, tests, production build) | Pass, 549 of 549 tests |
| `npm run test:smoke` (browser) | 11 of 11 steps |
| `scripts/hosted-check.ts --local` (browser, four roles) | 28 of 29 steps. The failure: no Gemini key here, so no AI reading. The step after it typed the values by hand and passed |
| `npm audit --omit=dev` | No known vulnerabilities |

## Features

332 in [the register](SURYAFLOW_MASTER_CHECKLIST.md), which holds the per-feature evidence. Fully verified 38, built
and awaiting a hosted or manual check 287, partly built 4, not started 1, blocked 2.

| Open | What it needs |
| --- | --- |
| C16 delete a whole customer | Owner's decision. It removes records permanently |
| F01 AI type suggestion | One run with real Gemini. Accuracy is not measured |
| P20, P21 documents and deployment settings | The deployed version |
| S16, S19 walkthrough and stalled case (built, unverified) | To be run once by the presenter on the deployed app |
| S23 submission email | App link, history link, call times |
| S24, S26 AI chat history | Export by Devanshi |
| S25 AI contributions | Devanshi confirms `ai-collaboration.md` |
| S27 live changes | Devanshi practises `live-change-guide.md` |

## Not tested

The hosted app on this version, a real phone, a screen reader, Windows, and the newer AI features with real Gemini.
See [known limitations](known-limitations.md).

## Deployment

On 29 December the practice app answers, but serves an earlier version. To update it, in this order:

1. In the SQL editor of `suryaflow-rehearsal`, run `supabase/update-20261228.sql` once, then `supabase/verify.sql`.
   The earlier version keeps working after this.
2. In Render, set the service's branch to `claude/project-thread-ycu371`, then **Manual Deploy > Deploy latest
   commit**.
3. Run the [hosted check](smoke-test.md#after-a-deployment), and read one bill with AI.

Fallback: set the branch back to `claude/project-thread-9zs1nq`. Never run SQL or seed scripts on the real project,
which holds the timed results.
