# Feature inventory

Source: [the 332-feature register](../docs/SURYAFLOW_MASTER_CHECKLIST.md), recounted from its module table on 29 December.
**Fully verified** means verified with recorded evidence. **Built** means implemented but still awaiting a hosted or manual check.

| Module | Fully verified | Built | Partly | Not started | Blocked |
| --- | --- | --- | --- | --- | --- |
| A. Authentication and role-based access | 0 | 12 | 0 | 0 | 0 |
| B. Executive and operational dashboard | 0 | 14 | 0 | 0 | 0 |
| C. Customer management | 0 | 16 | 1 | 0 | 0 |
| D. Solar application lifecycle | 1 | 19 | 0 | 0 | 0 |
| E. Document management | 0 | 17 | 0 | 0 | 0 |
| F. AI document intelligence | 9 | 14 | 1 | 0 | 0 |
| G. Tasks and team | 0 | 17 | 0 | 0 | 0 |
| H. Field operations | 0 | 14 | 0 | 0 | 0 |
| I. Customer communication | 0 | 18 | 0 | 0 | 0 |
| J. Application monitoring | 0 | 15 | 0 | 0 | 0 |
| K. Ask SuryaFlow | 0 | 15 | 0 | 0 | 0 |
| L. Analytics | 0 | 16 | 0 | 0 | 0 |
| M. Activity history and accountability | 0 | 11 | 0 | 0 | 0 |
| N. Settings and administration | 1 | 8 | 0 | 0 | 0 |
| O. Product UI and UX redesign | 0 | 28 | 0 | 0 | 0 |
| P. Engineering quality and security | 8 | 15 | 0 | 0 | 0 |
| Q. Hosted production verification | 4 | 16 | 0 | 0 | 0 |
| R. AI evaluation and assessment evidence | 14 | 1 | 0 | 0 | 0 |
| S. Novixa handover | 1 | 21 | 2 | 1 | 2 |
| **Total 332** | 38 | 287 | 4 | 1 | 2 |

Few rows are fully verified because most need a check on the hosted system, which has not been done for this version.

## By module

| Module | Business objective | What is implemented | Roles | Depends on | Limitation |
| --- | --- | --- | --- | --- | --- |
| A. Authentication and role-based access | Only the right people see the right data | Email sign-in, four roles, inactive members blocked | All | Supabase Auth, row-level security | No forgot-password email |
| B. Executive and operational dashboard | See what needs action today | Overview, pipeline, deadlines, action centre | Office | Database views | Heavy queries time out on the free database |
| C. Customer management | One record per homeowner | Create, edit, search, notes, consent, contact history | Office | – | A whole customer cannot be erased |
| D. Solar application lifecycle | Track each file to handover | Ordered stages with evidence, status changes, loan dates, equipment | Office | Versioned scheme rules | Official status is typed by staff |
| E. Document management | No lost documents | Upload, checklist, preview, review, reject, reopen, remove file | Office, technician photos | Private storage | 8 MB; three types are read by AI |
| F. AI document intelligence | Less manual checking | Extraction, rule comparison, human review, type suggestion | Office | Gemini | Real documents untested; suggestion accuracy unmeasured |
| G. Tasks and team | Every next step has an owner | Tasks, assignment, automatic tasks, checklists, notifications | All | – | In-app notifications only |
| H. Field operations | Field work without calls | Phone view, visit checklists, photos, office acceptance | Technician, office | – | No offline use |
| I. Customer communication | Answer customers consistently | Drafts, templates, contact log, reminders | Office | Gemini optional | The app sends nothing |
| J. Application monitoring | Catch stalled cases | Rule-based reasons, set aside, escalation, history | Office | Database views | Internal targets are defaults, not rules |
| K. Ask SuryaFlow | Ask about records in plain words | 13 question types with linked facts | Office | Gemini optional | One run, on an earlier prompt |
| L. Analytics | Owner view of the business | Counts and lists that open their records | Owner | – | Descriptive only, no forecasting |
| M. Activity history and accountability | Accountability | Append-only history of changes and AI calls | Office, owner | – | A database administrator can still alter it |
| N. Settings and administration | Configure the workspace | Company, team, contact, checklists, monitoring, AI limits | Owner, self | – | No workflow builder |
| O. Product UI and UX redesign | Daily usability | Shared design system, responsive screens, states | All | – | Not reviewed with a screen reader or real phone |
| P. Engineering quality and security | Safe, maintainable code | Typed modules, tests, access sweep, script policy | Developer | Docker for tests | No automated CI |
| Q. Hosted production verification | Proof on the hosted system | Deployment configuration and hosted check script | Developer | Render, Supabase | Hosted check not run on this version |
| R. AI evaluation and assessment evidence | Evidence for AI claims | Benchmark, monitoring and copilot evaluations | Developer | Gemini for two of them | Small, synthetic |
| S. Novixa handover | Assessment handover | Documents, demo, note | Developer | – | History export and rehearsal outstanding |

**Desktop application** (outside the 332): an Electron window running the same web app on a local server. See [architecture](04-ARCHITECTURE.md).
