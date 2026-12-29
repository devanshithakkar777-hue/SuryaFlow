# Submission checklist

State on 27 December 2026 for the redesigned version, `claude/redesign-integration` at `a9b17f1`. It is not merged or deployed.
See [execution status](EXECUTION_STATUS.md) for the checks run on 29 December.
The submission date is **29 December**, agreed with Dev by email on 27 December. The fallback is `claude/project-thread-9zs1nq` at `82c3b8d`.
"Done" means checked, with the evidence beside it. **Repeat every check on the commit that you submit.**

| Item | State | Evidence, or what is left |
| --- | --- | --- |
| Submission date | Agreed | 29 December, by email with Dev on 27 December |
| Release version | Chosen | The redesigned version, if the hosted checks pass. Otherwise the fallback |
| Quality pass | Done locally | [release-report.md](release-report.md) and [integration-report.md](integration-report.md) |
| Git branch status | Open | Merging into `main` needs approval. Note the final commit |
| Tests, type check, lint, build | Done locally for `a9b17f1` | 549 of 549 tests |
| Browser checks, four roles | Done locally for `a9b17f1` | The 16-step walkthrough with a stand-in for Gemini, and `npm run test:smoke` without Gemini |
| Dependency audit | Done | `npm audit` reported 0 vulnerabilities. The packages have not changed since |
| Secrets | Open | Search the files and commits again on the final commit |
| Feature register | Open | [SURYAFLOW_MASTER_CHECKLIST.md](SURYAFLOW_MASTER_CHECKLIST.md) must show the final state |
| Practice app | Open | It runs an earlier version. With approval: `update-20261228.sql`, then the new app, then `scripts/hosted-check.ts`. See [smoke-test.md](smoke-test.md) |
| Real project | Open | After a backup and approval: the files and order in [migrations.md](migrations.md), then deploy |
| Environment settings | Open | Never put `SEED_PASSWORD` on Render |
| Demo data | Open | Only `suryaflow-rehearsal` or a local copy may be reset or seeded, **never the real project, which holds the timed results** |
| Demo accounts | Open | Sign in as all four roles on the deployed app |
| Document reading with real Gemini | Measured | 144 of 144 values, AI alone. [benchmark.md](benchmark.md). Run it once on the deployed app |
| Time saved | Measured | 12 of 12 cases, 6 by hand and 6 with AI help. 153.0 s saved per pair |
| Ask SuryaFlow with real Gemini | Measured once, on an earlier prompt | Repeat with `npm run eval:copilot`, or keep the note as it is |
| Suggested type, case summaries, AI wording of messages | Not tried with real Gemini | Try each once on the practice app and read the result |
| Permissions | Tested locally | Check the technician account on the deployed app |
| Real phone | Open | Do one field task on your phone |
| README and technical documents | Written | Read again when the final version is deployed |
| One-page note | Written | Read it aloud once: it must sound like you |
| Demo script | Rehearsed twice locally on `a9b17f1` | Do it yourself on the practice app, with real Gemini and a clock |
| Live changes | Guide tried on `36e0510` | Do exercises 1 and 5 yourself, once each |
| "What I did" | Open | Confirm each line in [ai-collaboration.md](ai-collaboration.md), and name any other AI tool |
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
