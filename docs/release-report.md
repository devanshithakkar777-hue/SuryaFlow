# Release report: full version

27 December 2026. Branch `claude/project-thread-9zs1nq`. It is not merged and not deployed. The smaller release,
`feature/platform-quality` at `3b3422a`, stays unchanged as the fallback.

## Recommendation

**Submit the full version if the open gates below pass by 20:00 IST. Otherwise submit the smaller release.** No blocking
fault is known in the code. What is missing is proof on hosted Supabase, Render and a real phone, and the summaries
with real Gemini.

**No-go for real customers.** Consent and file deletion are missing, and free Gemini use is not suitable for real documents.

## Results

"Local" means a local Supabase and a production build. It is the highest level reached so far.

| Check | Commit | Result |
| --- | --- | --- |
| Type check, lint, tests, build: `npm run check` | this commit | Pass, 381 of 381 tests |
| Browser journey in all four roles: `npm run test:smoke` | this commit | 11 of 11 steps pass, without a Gemini key |
| 16-step walkthrough in a browser, stand-in for Gemini | this commit | Pass |
| All SQL files in order on an empty database, then `verify.sql` and both seeds | `b3f11d0` | Pass, 6 of 6 rows |
| Both update files on a database with demo data and made-up timed cases | `662a3e6` | Pass, no record lost |
| Access to every table, view and function: other company, technician, signed out | `662a3e6` | No leak found |
| Known vulnerabilities: `npm audit` | `e44e236` | 0 |

"This commit" is the one that turned on Hindi and Gujarati messages. If any code changes later, these checks are repeated.

The accessibility scan and the speed test with 1,000 applications were run on the first version only, before the new
screens. They have not been repeated.

### AI

| Measure | Result |
| --- | --- |
| Document values, AI alone, real Gemini | 144 of 144 correct on 12 synthetic cases |
| Time per case, one participant, six matched pairs | 181.5 s by hand, 28.5 s with AI help and review |
| Ask SuryaFlow and case summaries, real Gemini | See [copilot.md](copilot.md) for the latest state |

These results are directional. Limits: [benchmark.md](benchmark.md). The documents, answers, prompt and checks are the
same as when they were measured.

## What was tested, and where

| Area | Local | Hosted | Not yet tested |
| --- | --- | --- | --- |
| Sign-in, roles, company isolation, files | Yes | No | |
| Stages, documents, tasks, field work, messages, notifications, analytics, monitoring | Yes | No | |
| Document reading | Measured with real Gemini | No | |
| Render configuration | Build and start commands only | No | The Blueprint itself |
| Phone | Emulated only | No | A real phone, weak signal |
| Screen reader | No | No | Yes |
| Instructions hidden in a document, with real Gemini | No | No | Yes |

## Open gates

| Gate | Needed |
| --- | --- |
| Correctness | All checks, repeated on the final commit |
| Real Gemini | A bill, an identity proof and a bank proof read correctly in the hosted app. Ask SuryaFlow shows no invented fact, or its AI wording is switched off |
| Phone | One technician visit with a photo on a real phone |
| Documents | Every document describes this version |
| Hosted app | The practice run passes, then the same steps on the real project. If this fails, submit as runnable, without a live link |

## Findings

**P0, blocks submission.** None known in the code. The gates above are open.

**P1, important**

| Finding | State |
| --- | --- |
| A prepared file path could open another installer's document | Fixed in the database and the app, with tests |
| Failed AI readings wrote whole provider replies to the log | Fixed, with tests |
| Five workflow gaps from the audit, such as unnoticed blocked tasks | Fixed |
| The document preview reloaded on every save and could interrupt typing | Fixed here. **Still in the smaller release** |
| Nothing is verified on hosted Supabase or Render | Open |
| Consent, file deletion and a paid Gemini plan | Open. Needed before real customers |

**P2, improvements.** Open: no daily limit on document readings, no full security policy for scripts, no password reset
in the app, no automatic tests on GitHub, and a health check that does not test the database. In Hindi and
Gujarati messages, the wording check covers guarantees and subsidy promises only.

**P3, future.** Two-step sign-in, virus scanning, notifications outside the app, offline use and an authorised portal
connection. Security details: [security.md](security.md).

## Remaining risks

1. Hosted settings may differ from the local copy, mainly sign-in limits, storage and keys. The practice run is there to find this.
2. **After `update-20261227.sql` there is no way back** to the smaller release or the old app on that database.
3. The free Render plan sleeps. Open the app before the demonstration.
4. Accuracy and time were measured on synthetic documents, by one person who helped build the product.

Product limits: [known-limitations.md](known-limitations.md).

## Steps to release

Follow [deployment.md](deployment.md): first the practice run on a second Supabase project, then the real one. Merging,
SQL on the real database and the real deployment each need Devanshi's explicit approval.
