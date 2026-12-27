# Submission checklist

State on 27 December 2026, 05:45 IST. Candidate: `ef18eae` on `feature/platform-quality`, which is `main` (`83ffc4d`)
plus Phase 1 and the security fixes. It is not merged.
"Done" means checked, with the evidence beside it. Repeat every "Done" check on the commit that you submit.

| Item | State | Evidence, or what is left |
| --- | --- | --- |
| Release version chosen | Open | Recommended: `ef18eae`. Phase 1 is approved, the merge is not |
| Git branch status | Open | Merge the approved branches into `main`. Note the final commit |
| Tests | Done for `ef18eae` | 94 of 94 passed on a local database, and 10 of 10 browser steps |
| Type checking | Done for `ef18eae` | `npm run typecheck`, no errors |
| Lint | Done for `ef18eae` | `npm run lint`, no errors |
| Production build | Done for `ef18eae` | `npm run build` completed |
| Dependency audit | Done for `ef18eae` | `npm audit`, 0 vulnerabilities |
| Secrets | Done for `ef18eae` | No key patterns found in the files or history. `.env.local` is ignored by Git |
| Environment settings | Open | Four values on Render. Never `SEED_PASSWORD` |
| Database files | Open | All files up to `001000` are reported run on the hosted project. Phase 1 adds `update-20261226001500.sql`. Start the new code first, then run it, only after the last timed case |
| Demo data | Open | Works on a fresh local database. Reset the hosted copy after rehearsal |
| Demo accounts | Open | Sign in as all four roles on the deployed app |
| Document extraction | Open | Run "Read with AI" once on the deployed app |
| AI evaluation, AI alone | Done | First full run, 27 Dec. Commit its result files after the last timed case |
| AI evaluation, time saved | Open | 1 of 12 cases saved. Then fill the gap in the note |
| Permissions | Tested locally | Access tests pass. Check the technician account on the deployed app |
| Deployment | Open | Not deployed. Needs approval |
| README and technical documents | Done | See `docs/release-report.md` for results and open risks |
| One-page note | Open | Needs the time result. Read it aloud once: it must sound like you |
| Demo script | Open | Rehearse on the deployed app with the real AI, and time it |
| Live changes | Open | Do exercises 1 and 3 yourself, once each |
| AI history | Open | Export, remove private parts, check, then share |
| Access for Dev | Open | The repository is private. Invite Dev on GitHub or send a ZIP |
| Submission email | Drafted | Fill the gaps, open every link in a private window, then send |

## Preparing the AI history

1. **Do this after the last timed case.** The threads may discuss the benchmark.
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
