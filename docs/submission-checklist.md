# Submission checklist

State on 27 December 2026, 12:00 IST, for the full version on `claude/project-thread-9zs1nq`. It is not merged or
deployed. The fallback is `feature/platform-quality` at `3b3422a`. "Done" means checked, with the evidence beside it.
**Repeat every check on the commit that you submit.**

| Item | State | Evidence, or what is left |
| --- | --- | --- |
| Release version | Chosen | Full version, if the gates in [release-report.md](release-report.md) pass by 20:00 IST. Otherwise the fallback |
| Git branch status | Open | Merging into `main` needs approval. Note the final commit |
| Tests | Done for `7591ede` | 381 of 381 passed on a local database |
| Type checking, lint, build | Done for `7591ede` | No errors |
| Browser journey, four roles | Done for `b3f11d0` | 11 of 11 steps, in the release report |
| Dependency audit | Done for `7591ede` | `npm audit`, 0 vulnerabilities |
| Secrets | Done for this branch | No key patterns in the files or in the commits since `main`. `.env.local` is ignored by Git |
| Practice deployment | Open | A second Supabase project and Render: [deployment.md](deployment.md), part 1 |
| Environment settings | Open | Never put `SEED_PASSWORD` on Render |
| Database files | Open | After a backup and approval: start the new code, then `update-20261226001500.sql`, then `update-20261227.sql` |
| Demo data | Open | Works on a fresh local database. Only `suryaflow-rehearsal` may be reset or seeded, **never the real project, which holds the timed results** |
| Demo accounts | Open | Sign in as all four roles on the deployed app |
| Document extraction | Open | Run "Read with AI" once on the deployed app |
| Ask SuryaFlow with real Gemini | Measured once | 42 of 44 questions recognised, 12 of 16 summaries shown, no unsupported sentence among 21. Left: a trick question, which got a failed call |
| AI evaluation, AI alone | Done | 144 of 144 values. [benchmark.md](benchmark.md) |
| AI evaluation, time saved | Done | 12 of 12 cases, 6 by hand and 6 with AI help. 153.0 s saved per pair |
| Permissions | Tested locally | Check the technician account on the deployed app |
| Real phone | Open | Do one field task on your phone |
| README and technical documents | Done | Updated in `9056185` |
| One-page note | Written | Read it aloud once: it must sound like you |
| Demo script | Rehearsed locally | Rehearse on the deployed app with the real AI, and time it |
| Live changes | Open | Do exercises 1 and 5 yourself, once each |
| AI history | Open | Export, remove private parts, check, then share |
| Access for Dev | Open | The repository is private. Invite Dev on GitHub or send a ZIP. It contains the evaluation answers, which is fine now that the round is finished |
| Submission email | Drafted | Fill the gaps, open every link in a private window, then send |

## Preparing the AI history

1. The timed cases are finished, so the threads can be exported now.
2. In Claude on the web, open **Settings > Privacy > Export data**. The emailed link lasts 24 hours.
3. The export covers your whole account. Keep only SuryaFlow conversations. Never forward the original file.
4. Check that the main chat and every thread in the index are there. If any are missing, save those pages as PDF.
5. Do the same for any other tool you used for this project.
6. Save your own screenshots too. The export leaves out uploaded files.
7. Remove the items below, then search the result again before sharing it.

Remove:

- [ ] API keys: search for `AIza`, `gsk_`, `sb_secret_`, `eyJ` and `ghp_`
- [ ] Passwords, including `SEED_PASSWORD` and anything typed as a demo password
- [ ] Access tokens, and links that contain a token
- [ ] Personal information: phone numbers, home address, email threads and other people's names
- [ ] The Supabase project address, and browser tabs or notifications visible in screenshots
- [ ] Unrelated private conversations

If a real key appears anywhere, replace the key as well. Deleting the text is not enough.
Mark each removal as "[removed: key]" so that the history stays honest.
