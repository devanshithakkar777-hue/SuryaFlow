# Evidence ledger, 29 December 2026

| Claim | Evidence | Environment | Date | Status | Caveat |
| --- | --- | --- | --- | --- | --- |
| Commits after `8ccbe52` change documents only | `git diff --name-only` | repository | 29 Dec | Verified | A PDF build script is added under `scripts/` |
| 550 tests, build pass | `test-results/check-*` | local | 29 Dec | Passed | |
| Smoke 11/11, walkthrough 28/29 | `test-results/` | local | 29 Dec | Passed, 1 failed | No Gemini key |
| 144/144, 18/18, 32 documents, 5.8 s | `benchmark-results/extraction-*.json` | local, real Gemini | 26 Dec UTC | Recorded | Synthetic |
| 181.5 s, 28.5 s, 67/72, 72/72, 4/9, 9/9 | `benchmark-results/suryaflow-benchmark-v1.json` | rehearsal | 27 Dec | Recalculated from file | One participant |
| Median 3.6 s, range 1.7 to 28.3 | `docs/benchmark.md` | | 27 Dec | Not in raw file | |
| 47/47 monitoring | `benchmark-results/monitoring-*` | local | 29 Dec | Passed | Same author for rules and answers |
| Sign-in page responds | direct request | hosted | 29 Dec | Verified | Signed-in pages not checked |
| Overview, AI Evaluation load | developer's answer | hosted | 29 Dec | Reported | |
| Database updates run | developer's answer | hosted | 29 Dec | Reported | |
| Deployed commit `8ccbe52` | Render screenshot | hosted | 29 Dec 13:16 | Live, deployed 11:05 | A later deploy would change it |
