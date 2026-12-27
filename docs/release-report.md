# Release readiness: redesigned version

27 December 2026. Branch `claude/redesign-integration`, with the quality pass merged. It is not merged into `main` and
not deployed. The fallback is the full version before the redesign,
commit `82c3b8d`. The older, smaller release (`feature/platform-quality`, `3b3422a`) also stays unchanged.

## Recommendation

**Ready for the practice app. Not yet ready to submit as a live app.** No blocking fault is known in the code. What is
missing is proof on hosted Supabase and Render, on a real phone, and with real Gemini for the newer AI features.

**No-go for real customers.** It needs a paid Gemini plan after a privacy review, and consent wording and storage
periods agreed with a lawyer. See [security.md](security.md).

## Passed

On a local Supabase and a production build, with synthetic data. "Stand-in" means a small local server that answers in
place of Gemini.

| Check | Result |
| --- | --- |
| Automated tests, type check, lint, build | 549 of 549 tests, no error |
| All migrations on an empty database, `verify.sql`, both seeds | 6 of 6 rows |
| Office, field, AI document and management journeys, permissions, direct links: `hosted-check.ts --local`, stand-in | 29 of 29 steps |
| All four roles in a browser without a Gemini key: `npm run test:smoke` | 11 of 11 steps |
| Every page, for four roles, light and dark, on desktop and phone, and for the owner on a tablet | 686 views. No sideways scrolling, browser error, repeated id or accessibility rule broken, after the fix of Q-4 |
| Keyboard only: sign in, skip link, 21 page walks, search, Create menu, phone menu | Every stop visible, focus returns after closing |
| A new company without data | 78 views, each with a clear empty state |
| Loading, record not found, database stopped, Try again | The page says what happened and recovers |
| Saving 40 forms without a connection | Nothing typed is lost. Only the tick "I have read this message" is asked for again |
| Reduced motion | No animation runs |
| Known vulnerabilities: `npm audit` | 0 |

The page checks used axe-core, which finds only part of all accessibility problems. The full test and browser runs were
made just before the colour fix of Q-4. After it, 112 affected
views were repeated, and after the merge all tests, the 16-step walkthrough, the smoke test and the build.

## Failed

Nothing fails now. This pass found and fixed these faults:

| No. | Severity | Fault | Proof |
| --- | --- | --- | --- |
| Q-1 | P1 | Saving a form without a connection replaced the page with an error screen, and the typed text was lost | `form-text` test, 40 forms in a browser |
| Q-2 | P2 | Documents counted those of closed applications, so its figure differed from the Overview and Analytics | `document-counts` test |
| Q-3 | P3 | The header said "1 blocked" for tasks while Monitoring counted applications | Both now name what they count |
| Q-4 | P3 | Counts on tabs had three styles. The first fix was too faint in the dark theme | Page check |
| Q-5 | P3 | On a phone the Overview was 7,650 px long and Monitoring 9,300 px | Now 3,900 px and 6,200 px |
| Q-6 | P3 | "Case" and "application" were mixed, filter rows wrapped badly, and some links were small on a phone | Page check |

## Not tested

- This version on hosted Supabase and Render, and `hosted-check.ts` on Windows.
- Real Gemini for the suggested document type, the AI wording of messages, and the changed prompts of Ask SuryaFlow and
  the monitoring summaries. Document reading was measured before, on the same prompt: see [benchmark.md](benchmark.md).
- A database that answers very slowly. The page keeps waiting, without a message of its own.
- Speed with 1,000 applications. It was tested on the first version only.
- Safari and Firefox.

## Requires manual verification

| Check | How |
| --- | --- |
| Practice app | Update it, then run `hosted-check.ts`: [smoke-test.md](smoke-test.md) |
| One technician visit with a photo | On a real phone, with a weak signal if possible |
| A bill, an identity proof and a bank proof | In the practice app, with real Gemini and synthetic files |
| Screen reader | Sign in, open an application, review a document |

## Remaining risks

1. Hosted settings may differ from the local copy, mainly sign-in limits, storage and keys.
2. After the SQL update there is no way back to the smaller release on that database. The fallback `82c3b8d` works with it.
3. The free Render plan sleeps. Open the app before a demonstration.
4. Accuracy and time were measured on synthetic documents, by one person who helped build the product.

Product limits: [known-limitations.md](known-limitations.md). Steps: [deployment.md](deployment.md). Merging, SQL on the
real database and the real deployment each need Devanshi's explicit approval.
