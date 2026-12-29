# How AI was used

Claude wrote most of this project's code and documents, working from my direction. This page says who did what and
indexes the conversations. Times are India time, taken from the conversations and commits.

**Before sending:** Devanshi confirms every line under "What I did" and deletes any that is not accurate.

## Who did what

| Area | What I did | What Claude did |
| --- | --- | --- |
| Problem and scope | Set the product direction and target user. Chose desk research over interviews. Decided what was in, later and out | Researched, drafted the specification, and pointed out where the plan missed the brief |
| Regulation | Required every rule to be checked against its official source, and supplied two sources on the scheme's pause | Collected and checked the rules, and corrected its own earlier mistakes |
| Architecture | Chose the stack, one application instead of a separate Python service, Render and Gemini | Designed the tables, access rules and module structure |
| Code | Reviewed results and asked for changes. All commits are recorded under Claude's name | Wrote the application, migrations and tests |
| Interface | Rejected the first look and set the visual direction | Designed and built the screens |
| Setup | Created the repository, the Supabase project and the keys. Ran the database files and demo data | Wrote the files and instructions |
| Testing | Used the app on my computer and reported failures with screenshots | Wrote and ran automated tests, and traced the failures |
| Evaluation | Made measured time saving a requirement. Ran the AI test and did all 12 timed cases myself | Wrote the synthetic cases, answers, scoring and evaluation page |

## Moments worth reading

**Where I changed the direction**

- 26 Dec, 19:21: 64 collected rules were not accepted as application data until each was checked at its source.
- 26 Dec, 19:25: time saved, including human review, became a mandatory measurement.
- 26 Dec, 19:33: long specifications stopped, and the separate Python service was dropped.
- 27 Dec, 00:26: the interface was judged too plain and was redesigned.
- 27 Dec, 00:49: building stopped for a read-only audit, which found five workflow gaps.
- 27 Dec, 01:15: the work was split into six parallel workstreams, each on its own branch.
- 27 Dec, 11:38: the full version was chosen after a comparison with the smaller release.
- 27 Dec, 12:38: the submission was held back for a redesign of the whole product.
- 27 Dec, 12:58: all 332 features of the checklist had to be completed, with evidence for each before it counts as proven.

**Where Claude was wrong or challenged the plan**

- It found that the first scope gave the field team and callers no real answer. Both features were then added.
- The first pushed version (`a7a929b`) loaded without styling. Fixed in `b7263af`.
- An early evaluation page showed expected answers during the test. Fixed in `5eea736` before any timed case.
- Three pages failed on my computer because one database file had not been run, and the app did not say so. It now names the missing file (`61c09cd`).
- The first timed case could not be saved, again because of a missing file. It was saved later with its original time, and `b348a1d` records how it is treated.

- The first full version had gaps that its own feature register then listed, such as no consent record, no limit on AI readings and no way to
  remove a file. All three were built on 27 December.

## Index of conversations

All of these are in the Claude project **SuryaFlow - Solar Operations Intelligence**. "Main chat" is the project
chat. The others are threads, listed by title.

| When | Topic | Conversation | Evidence in the repository |
| --- | --- | --- | --- |
| 21 Dec, 20:56 to 21:24 | Product discovery: vision, standards and ways of working | Main chat | |
| 21 Dec, from 21:24 | Discovery: users, workflow and problems | Map the Gujarat installer business for SuryaFlow | |
| 21 and 26 Dec | Regulatory research and source checks | Build verified Gujarat solar rules library | `scheme_stages` in migration 3 |
| 21 Dec, 21:31, and 26 Dec, 19:15 | Assumptions: target user, no interviews | Main chat | `docs/NOVIXA_ASSESSMENT_NOTE.md` |
| 26 Dec, 19:19 to 19:30 | Scope, the brief and the decision log | Main chat | `docs/decisions.md` |
| 26 Dec, 19:33 | Architecture: move to building | Build the SuryaFlow assessment MVP | `docs/architecture.md` |
| 26 Dec, 19:44 to 19:51 | Database design and review | Main chat, and Build the SuryaFlow assessment MVP | `a7a929b` |
| 26 Dec, 19:43 | First interface direction | Main chat | `b7263af` |
| 26 Dec, 19:33 to 20:20 | Implementation | Build the SuryaFlow assessment MVP | `a7a929b` to `e5ce13f` |
| 26 Dec, 19:43 to 20:15 | AI extraction and benchmark design | Build document intelligence and benchmark | `107363f`, `51ec9df` |
| 26 Dec, 20:19, and 27 Dec, 00:23 | Debugging: owner setup and pages that would not load | Main chat | `e5ce13f`, `61c09cd` |
| 27 Dec, 00:26 | Interface redesign | Main chat, and Build the SuryaFlow assessment MVP | `83ffc4d` |
| 27 Dec, 00:32 to 00:46 | AI evaluation: first timed case, practice and baseline | Main chat, and Build document intelligence and benchmark | `b348a1d` |
| 27 Dec, 00:49 | Testing: read-only audit | Audit SuryaFlow before the next build phase | |
| 27 Dec, from 01:00 | Workflow fixes: alerts, mismatches, reopening, evidence and closing | Audit SuryaFlow before the next build phase | `88ac9ed` |
| 27 Dec, 01:06 to 01:20 | Prompts for the later phases and working rules | Main chat | `docs/parallel-contract.md` |
| 27 Dec | Parallel work: ownership, shared contracts and merging | Coordinate six parallel workstreams | `1d40a63`, `b3f11d0` |
| 27 Dec | Design system, overview and customer pages | Build the SuryaFlow assessment MVP | `400458b`, `780eeed`, `a00ae95` |
| 27 Dec | Application workspace and case rules | Audit SuryaFlow before the next build phase | `f1e22b8`, `3d2b700` |
| 27 Dec | Field visits, automatic tasks and notifications | Build field work, tasks and notifications | `b887e57`, `ecc9fb4` |
| 27 Dec | Customer messages | Build customer communication workspace | `53b868f` |
| 27 Dec | Monitoring rules | Build application monitoring workspace | `0ae7a51`, `84b3c54` |
| 27 Dec | Ask SuryaFlow | Build SuryaFlow operational copilot | `54e8c8f`, `51692d0` |
| 27 Dec | Analytics for owners | Build management analytics workspace | `2f7b6ec` |
| 27 Dec | Document list and evaluation page | Build document intelligence and benchmark | `a6934ec`, `03a9428` |
| 27 Dec, to 11:40 | Timed cases finished and results recorded | Main chat, and Build document intelligence and benchmark | `756c389` |
| 27 Dec, from 11:32 | Choosing the full version, with the smaller release as a fallback | Coordinate six parallel workstreams | `docs/release-report.md` |
| 27 Dec, from 12:38 | Redesign plan, ownership and merging | Coordinate six parallel workstreams | `docs/redesign-contract.md`, `9caaa71`, `139e8ca` |
| 27 Dec | Feature register, role matrix and defect list | Audit SuryaFlow before the next build phase | `dba02b2`, `8387804` |
| 27 Dec | New design foundation, Overview, Applications and equipment | Build the SuryaFlow assessment MVP | `fe310c8`, `f0b5562`, `b92224e` |
| 27 Dec | Customers: notes, consent and contact changes | Audit SuryaFlow before the next build phase | `5f85f2b` |
| 27 Dec | Suggested document type, AI limits and file removal | Build document intelligence and benchmark | `f4eba83`, `7307a5b` |
| 27 Dec | Tasks, Action centre and technician view, redesigned | Build field work, tasks and notifications | `1d15357`, `8251811` |
| 27 Dec | Monitoring history, loan dates and escalation | Build application monitoring workspace | `f43e9f4`, `ca25f4d` |
| 27 Dec | Contact log, reminders and AI wording of messages | Build customer communication workspace | `0b91794` |
| 27 Dec | More questions in Ask SuryaFlow, and the evaluation page | Build SuryaFlow operational copilot | `57a9eb7`, `56c3a28` |
| 27 Dec | Analytics records and Settings | Build management analytics workspace | `cee20a7`, `dd09836` |
| 27 Dec | Script policy and the check of the practice app | Prepare SuryaFlow release candidate | `2294097`, `08a7941` |
| 27 Dec | Release checks and deployment | Prepare SuryaFlow release candidate | `e9600ab`, `ef18eae`. **[ADD DEPLOYMENT IF DONE]** |
| 27 Dec | Final review and handover | Prepare Novixa Labs handover package | This page |
| **[ADD, OR DELETE THIS ROW]** | Conversations in any other tool, such as ChatGPT | **[ADD]** | |
