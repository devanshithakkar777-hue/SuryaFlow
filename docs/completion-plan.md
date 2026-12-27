# Completion plan for all 332 features

Owner: the coordination thread. 27 December 2026, 13:10 IST. Statuses live only in
[SURYAFLOW_MASTER_CHECKLIST.md](SURYAFLOW_MASTER_CHECKLIST.md). This file says who does what, in which order, and what needs Devanshi.

## Where the 332 stand

| Group | Features | What finishes them |
| --- | --- | --- |
| Fully verified | 34 | A repeat after the redesign |
| Built, not fully verified | 233 | The redesign of the page, then the hosted check, and the phone check where it applies |
| Partial | 54 | 27 are the redesign (module O). The other 27 are in the table below |
| Not started | 9 | In the table below, except one in module O |
| Blocked on Devanshi | 2 | The export of the AI chat history, then removing private parts from it |

So most of the remaining work is proof, not building. A feature is verified only with evidence, as the register defines it.

## Step 1. Foundation: done

`e5295da` is merged. 387 tests, type check, lint, build, the 11-step smoke test and the 16-step walkthrough pass.

## Step 2. Pages and missing features, in parallel

Each thread redesigns its pages and builds its features. Each feature has its own commit and tests, including the wrong
roles and another company.

| Workstream | Features to complete | Depends on | Migration range |
| --- | --- | --- | --- |
| Overview (build thread) | B07 deadline alerts, B08 recently updated applications, B14 customers to update today; customers in the header search | Foundation | None expected |
| A1 Applications (build thread, after Overview) | D03 equipment record, M07 previous and new values | C2 for its parts of the case page | `20261228060000` to `069999` |
| A2 Customers (audit thread) | C11 list of messages, C12 notes, C13 timeline with contact changes, C16 consent record, C17 planned installation and technician | D for the message list | `20261228010000` to `019999` |
| B Documents (document thread) | F01 suggested document type, P23 daily limit of AI readings (with fault D-02), fault D-01, C16 removal of a stored file | Foundation | `20261228050000` to `059999` |
| C1 Tasks and Action centre (field thread) | Redesign | Foundation | `20261228080000` to `089999`, only if needed |
| G Technician (field thread, after C1) | H12 office phone number | C1 | None expected |
| C2 Monitoring (monitoring thread) | J11 when a reason first appeared, D13 deadline tracking for loan cases, D15 escalation to a named manager | Foundation | `20261228030000` to `039999` |
| D Messages (communication thread) | I02 incoming contact log, I04 follow-up reminders, I08 escalation template, I14 AI drafts | E1's sentence check for I14 | `20261228020000` to `029999` |
| E1 Ask SuryaFlow (copilot thread) | K04 overdue applications, K05 workload of a named colleague and coming visits | Foundation | None expected |
| E2 AI Evaluation (copilot thread, after E1) | Redesign of the result views | E1 | None |
| F Analytics (analytics thread) | L09 planned visits, L16 message figures and blocked applications | Foundation | `20261228070000` to `079999` |
| H Settings (analytics thread, after F) | N01 company page, N03 role change and password reset, N04 workflow configuration, N06 AI availability | F | `20261228040000` to `049999` |
| Quality (release thread) | P23 script security policy, a test for fault D-11, a hosted check that runs by itself (step 4), then the quality pass for module O | Foundation | None |
| Handover (handover thread) | S16 demo script, S19 stalled case from start to finish, S23 email, S25 | Frozen pages | None |
| Integration (this thread) | Merges, one SQL file `update-20261228.sql`, P20 documents, P21 deployment, demo data for a stalled case and a case that waits for an official status | All | Generates only |

Rules for single features:

- **D13:** use an official limit for loan cases only if the regulatory library has a verified source. Otherwise show our own
  target and say that no verified official limit is recorded.
- **D15:** the manager is an owner of the company. Escalating records who, when and why, and creates a task. It changes no status.
- **C16 consent:** a record of what the customer agreed to, when and how. No legal claim. **File removal:** owners only, with a
  reason. The record and its history stay; only the stored file goes. Never for a verified document of an open application.
- **F01:** a separate request with its own prompt version. The extraction prompt and the saved evaluation stay as they are.
- **I14:** AI words a draft from the template's facts. The same sentence check as Ask SuryaFlow applies, the template is
  always available, and a person reviews. English first; Hindi and Gujarati only with their fixed templates.
- **N03:** the last owner cannot be demoted, nobody changes their own role, and each change is in the audit log.
- **N04:** staff can edit checklists, targets and limits. Official stages stay in published versions and are shown read-only.
- **Migrations** are additive, tested on a database that already has `update-20261227.sql`, and start from the latest definition
  of any function they replace. Run nothing on a hosted database.

## Step 3. Freeze, then the quality pass

Planned freeze: 28 December, 19:00 IST. The release thread then checks every route, role, width and theme, and the four
journeys below. Faults go into the defect register with severity, steps and the test that proves the fix.

1. **Office:** customer, application, documents, verification, technician, monitoring, customer update.
2. **Field:** sign-in, visit, site details, finished or blocked, reason and evidence, office escalation.
3. **AI documents:** synthetic file, Gemini reading, inconsistency, human correction, measured evaluation.
4. **Management:** overview, stalled cases, overdue tasks, bottlenecks, analytics, benchmark results.

## Step 4. What needs Devanshi, in three sessions

| Session | When | What | Features it covers |
| --- | --- | --- | --- |
| 1 | 27 December | The six laptop checks already asked for, on the present practice app | First proof that hosting, sign-in, storage and real Gemini work |
| 2 | 28 December, evening | Yes to redeploying the practice app, one SQL file and the new demo data. Then one automatic check from the laptop, about 20 minutes on a real phone, and a look through the pages | Nearly all hosted and phone columns, module Q, O, H, the real Gemini runs |
| 3 | 29 December | Backup, then a separate yes for each: merge into `main`, SQL on the real project, deployment. Short check, demo rehearsal, email | Module S, final report |

**The automatic check** saves most of the clicking in session 2. A script signs in as all four roles on the practice app and
goes through the workflows. It runs on Devanshi's laptop, where the demo password already is, so the password is never shared. It
refuses to run against the real project.

Only Devanshi can do: the chat history export and clean-up (S24, S26), practising two live changes (S27), confirming "What I did"
(S25), access for Dev, the phone, the approvals and the email.

## Limits to expect

- No government portal connection and no automatic WhatsApp exists. Staff record statuses and send messages themselves.
- Full verification of all 332 depends on sessions 2 and 3. Until then the register shows "hosted verification pending".
- Safari, Firefox and a screen reader are tested only if time allows. The register will say so.
