# Management analytics: metric dictionary and plan


The Analytics page answers three questions for the owner: where cases are stuck, who holds the work, and what waits for review. Every figure is counted from recorded data.

## What the owner will see

The page has two parts, so current and historical figures never mix. **Now** shows the state at the moment the page loads. **In this period** shows dated events inside the chosen dates.

| Block | Question it answers | Form |
| --- | --- | --- |
| Applications | How many cases are active, need attention, are blocked or have stalled? | Four figures |
| Waiting by stage | At which stage do cases wait, for how long, and for whom? | Table with a bar for the case count |
| Workload | Who holds the work now? | Table, one row per person |
| Documents | What waits for review or replacement? | One split bar and two figures |
| Field work | What is assigned, blocked, coming up or missing site evidence? | Small table |
| In this period | What was finished, and how long did it take? | Table with the number of records beside every duration |
| Added and completed | Is work arriving faster than it is finished? | One weekly chart |

Four choices to check. Work follows them unless Devanshi says otherwise.

1. **Owner only.** Office admins, coordinators and technicians do not get this page.
2. **Average, typical (median) and longest time are shown together.** One case stuck for 90 days distorts an average of ten, and the other two figures show it.
3. **No duration from fewer than five records.** The page says “3 of 5 records so far”. Five is our own choice, not a standard.
4. **No productivity figure per person.** Workload shows what each person holds now. Finished tasks per person are left out, because tasks differ too much in size.

## Counting rules

These apply to every metric below.

- **One installer.** Only the signed-in owner’s company is counted. The database enforces this.
- **Indian dates.** Days start and end at midnight in India. A period includes its first and last day.
- **Active** means an application is Open or On hold. **Closed** means Completed, Withdrawn or Closed by authority.
- **Unfinished** means a task is To do, In progress or Blocked.
- **Current document** means one that has not been replaced by a newer upload.
- **One record, one count.** An application with four problems counts once under “needs attention”. Two applications of one customer count as two.
- **Overlaps are labelled.** Blocked applications are part of those needing attention, and a task can be both blocked and overdue. The page never adds these together.
- **Typed dates and system times differ.** A stage has the date staff say it happened. Uploads, reviews and tasks have the time SuryaFlow saved them.

## Applications

A3 to A5 use the shared attention rules from Phase 11, so this page, the dashboard and the monitoring page cannot disagree.

| Metric and meaning | Exact calculation | Included | Excluded | Time basis | Limits |
| --- | --- | --- | --- | --- | --- |
| **A1 Active applications.** Cases the company is still responsible for | Count of applications with status Open or On hold | Every scheme and stage | Closed applications | Now | Says nothing about progress |
| **A2 Applications by status.** How the whole book divides | Count per status. Each application has one status, so the parts add up to the total | All applications | None | Now | Lifetime totals, not a conversion rate |
| **A3 Need attention.** Cases with a recorded reason to act | Count of distinct applications with at least one attention reason | Every application the shared rules raise | Closed applications | Now | Reasons are fixed rules. They miss problems nobody recorded |
| **A4 Blocked.** Cases that cannot move until something is fixed | Count of distinct active applications with at least one monitoring reason in the state Blocked. The same rule as `application_list.attention_state`. Part of A3 | Every application the shared rules raise as Blocked | Closed applications | Now | Depends on people reporting what blocks them. A blocked task (T3, F3) is one of the reasons |
| **A5 No recent progress.** Cases that have gone quiet | Count of open applications whose last recorded progress is older than the company’s limit, 7 days by default. Part of A3 | Open applications | On hold and closed | Now, against the last recorded stage, verified document or finished task | Phone calls and uploads do not count as progress. Moving a stage back does |
| **A6 Completed in the period.** Cases closed successfully | Count of distinct applications that are Completed now and whose latest change to Completed falls in the period | Dated status changes in the audit log | Completed cases with no dated change, shown separately as “date not recorded”. Cases reopened since | Time the status was changed | Follows when staff recorded it, not when the subsidy arrived |
| **A7 Waiting by stage.** Where cases stand and for how long | Open applications per current stage. Days waiting = today minus the date that stage was reached. Shows count, average and longest | Open applications | On hold, counted in a separate column | Now, from the typed stage date | Depends on correct dates. “Waiting for” is whoever acts in the next required stage, so optional stages are not named |
| **A8 Time spent at each stage.** Which steps have been slow | Days from reaching a stage to recording the next one. Shows count, average, median and longest | Stages left by a normal advance dated in the period | Cases caught up from old records, and stages that were moved back and redone | Typed stage dates | Cases still stuck are not included, so a slow stage can look fast. Read it beside A7. Time on hold is not removed |
| **A9 Waiting for documents.** Cases that need a file from someone | Count of open applications where a document type required by the next stage is missing, or rejected with no newer file | Open applications | Files uploaded and waiting for our review | Now | Counts from the first day, while an attention reason may allow a few days first |
| **A10 Ready for an official update.** Cases where staff must check outside SuryaFlow and record the result | Count of open applications whose next required stage is official, with every required document verified and still matching | Open applications | Cases still waiting for documents or a recheck | Now | It does not say the official step has happened. SuryaFlow reads no government portal |

## Documents

| Metric and meaning | Exact calculation | Included | Excluded | Time basis | Limits |
| --- | --- | --- | --- | --- | --- |
| **D1 Documents by review state.** How much checking is left | Each current document falls in one group: Awaiting review, Verified, Verified but no longer matching (a serious difference nobody has dismissed), or Rejected | Current documents of active applications, all types | Replaced documents and closed applications | Now | Verified means our staff checked it. It is not an official approval |
| **D2 Need replacement.** Files the customer or team must send again | Count of distinct application and document type pairs with a rejected file and no verified or waiting file of that type | Active applications | Pairs where a new file has arrived | Now | Two rejected photos of one type count once |
| **D3 Applications with document problems.** Cases held back by paperwork | Count of distinct applications with a D2 pair, or a serious mismatch nobody has dismissed, or an unanswered warning | Active applications | Missing documents, which are an attention reason of their own | Now | One application can have several problems and still counts once |
| **D4 Reviewed in the period.** How much checking was finished | Count of distinct documents with a review decision in the period, split by the last decision in it | Verified and rejected decisions | Replacements made before anyone reviewed the file | Time of the decision | A document reviewed twice counts once |
| **D5 Wait for first review.** How long files sit before someone decides | Time from upload to first decision. Shows count, average, median and longest | Documents first decided in the period | Files still waiting, counted beside it with the oldest one’s age | System times | Waiting time, not effort. It includes nights and holidays |

## Tasks

| Metric and meaning | Exact calculation | Included | Excluded | Time basis | Limits |
| --- | --- | --- | --- | --- | --- |
| **T1 Unfinished tasks.** Work still to do | Count of tasks with status To do, In progress or Blocked, with the split | Tasks of active applications | Done and cancelled | Now | Counts tasks, not hours |
| **T2 Overdue tasks.** Promises already missed | Count of unfinished tasks whose due date is before today | As T1, with a due date | Tasks due today. Tasks with no date, counted beside it | Now, against the due date | A postponed task stops being overdue |
| **T3 Blocked tasks.** Work someone reported as stuck | Count of tasks with status Blocked | As T1 | Cancelled tasks | Now | Depends on people reporting it |
| **T4 Finished in the period.** Work completed | Count of tasks that are Done with a finish time in the period | All tasks | Cancelled tasks. Tasks reopened since | Finish time | A task finished twice counts at its latest finish |
| **T5 Workload by person.** Who holds what | Per person: unfinished, blocked, overdue, due in the next 7 days, and active applications they are responsible for | Every active member, a “Nobody assigned” row, and former members who still hold work | People with no work and no access | Now | Not a performance measure. Applications and tasks are different units and are never added |
| **T6 Time to finish a task.** How long tasks stay open | Time from creation to finish. Shows count, average, median and longest | Tasks from T4 | Records whose finish is earlier than their creation, counted as “cannot be measured” | System times | Elapsed time, not working time. Never shown per person |

## Field work

Field tasks are tasks given to a technician. They are part of the task figures above, so the two are never added.

| Metric and meaning | Exact calculation | Included | Excluded | Time basis | Limits |
| --- | --- | --- | --- | --- | --- |
| **F1 Assigned field tasks.** Site work under way | Count of unfinished tasks marked as field tasks, split by status | Active applications | Site work nobody is assigned to, which is not marked as field work today | Now | A task becomes a field task through its assignee’s role |
| **F2 Finished field tasks.** Site work completed | T4 for field tasks | As T4 | As T4 | Finish time | No figure per technician |
| **F3 Blocked field tasks.** Site work that needs the office | T3 for field tasks | As T3 | As T3 | Now | As T3 |
| **F4 Field work due soon.** Used in the shared counts | Count of unfinished field tasks due from today to 7 days ahead | Tasks with a due date | Overdue and undated tasks | Now, against the due date | A due date is a deadline. The page shows planned visits instead (V1 to V5) |
| **F5 Site evidence pending.** Photos the case needs next | Count of distinct application and photo type pairs required by the next stage without a verified file. Split into not uploaded, rejected and waiting for review | Open applications, required types a technician can upload | Optional files and later stages | Now | Shows missing evidence, not who failed to send it |

## Planned visits

A visit is a field task with a visit date. Each unfinished field task is in exactly one of V1 to V5, so they add up to F1.

| Metric and meaning | Exact calculation | Included | Excluded | Time basis | Limits |
| --- | --- | --- | --- | --- | --- |
| **V1 Visit date has passed.** Missed visits, or results nobody recorded | Count of unfinished field tasks with a visit date before today | Active applications | Finished, cancelled and office tasks | Now, against the visit date | Cannot tell a missed visit from an unrecorded one |
| **V2 Visits today** | Visit date is today | As V1 | As V1 | Now | A plan, not proof that the visit took place |
| **V3 Visits in the next 7 days** | Visit date from tomorrow to 7 days ahead | As V1 | As V1 | Now | As V2 |
| **V4 Later visits** | Visit date more than 7 days ahead | As V1 | As V1 | Now | As V2 |
| **V5 No visit date yet.** Site work that still needs a date | Unfinished field tasks without a visit date | As V1 | As V1 | Now | Some field tasks need no visit |
| **V6 Waiting for an office check** | Finished field tasks whose office review is still waiting | All applications, closed ones too | Finished work with no review asked for | Now | None |

## Customer messages

SuryaFlow sends nothing. “Sent” is what staff recorded, on the day they entered. It is never proof of delivery.

| Metric and meaning | Exact calculation | Included | Excluded | Time basis | Limits |
| --- | --- | --- | --- | --- | --- |
| **M1 Reviewed by a person** | Count of messages saved after review in the period | All kinds and languages | Drafts nobody saved | Review time | Says nothing about sending |
| **M2 Recorded as sent** | Count of messages whose sending date is in the period | Messages that stand as sent now | Entries that were withdrawn | Date entered by staff | Calls and messages outside SuryaFlow are unknown |
| **M3 Reviewed, not recorded as sent** | Messages from M1 with no sending date now | Copied messages too | Messages from M2 | Review time | Perhaps sent, but not recorded |
| **M4 Customers with a message** | Count of distinct customers in M2 | Customers without an application too | Repeat messages | As M2 | None |
| **M5 Open applications with no message** | Open applications with no message from M2 | Open applications | On hold and closed | Now, against the period | A message about the customer in general does not count |

## Trend

| Metric and meaning | Exact calculation | Included | Excluded | Time basis | Limits |
| --- | --- | --- | --- | --- | --- |
| **W1 Applications added and completed.** Whether work arrives faster than it is finished | Per week: applications by creation date, and A6 by completion date | Whole weeks, Monday to Sunday | The current part-week, and weeks before the first record | System times | Added means entered in SuryaFlow. Old cases typed in together look like a surge |

W1 appears once there are four whole weeks of records. Past counts of overdue, blocked or inactive work are not shown, because SuryaFlow does not save daily snapshots of them.

## Communication, AI and figures left out

- **Pending communication review is left out.** SuryaFlow saves a message only after a person has reviewed it, so nothing waits.
- **Delivery and reply rates are left out.** SuryaFlow sends nothing, so it cannot know them.
- **AI impact is a labelled link to AI Evaluation, with no copied figures.** Timed scores stay hidden until all 12 cases are done, and a second copy could reveal or contradict them.
- **Installations scheduled is not a figure of its own.** No official installation date is recorded. Planned visits (V1 to V5) are the honest measure.

## Filters, access and empty states

| Filter | Choices | Applies to |
| --- | --- | --- |
| Period | Own dates up to one year. The last 90 days by default | A6, A8, D4, D5, T4, T6, F2, M1 to M5 and W1. Shown under “Over a period” |
| Person | Any member | Applications and documents by the case’s responsible person. Tasks and visits by the person assigned. Messages by the person who reviewed them |
| Status | All active, Open, On hold | Figures under Now, except A2. Not offered under “Over a period” |
| DISCOM | The companies in use | Everything. A message without an application has none |

- **Application type is not offered yet.** Only PM Surya Ghar exists, so the filter would have one choice.
- **Access is checked twice.** The page allows only the owner role, and the database function refuses every other caller. Other office roles can still read the underlying cases they already work on.
- **No customer details in the figures.** `management_analytics()` returns counts, durations, stage names and staff names. Only the list behind a figure names customers, for the owner alone.
- **Invalid filters are refused on the server.** Examples are an end before the start, more than one year, or a person from another company.
- **Every figure opens its records.** `/analytics/records` lists one row for each thing counted, under the same filters, with the definition above it. A zero has nothing to open.

| Situation | What the page says |
| --- | --- |
| No applications | One message with a link to add the first one, and no zero cards |
| Nothing in the period | “No tasks were finished between these dates” |
| Fewer than five records | “3 of 5 records so far”, with no duration |
| Missing or impossible dates | How many records were left out and why |
| On hold chosen | Attention shows only official limits, because monitoring watches nothing else while a case is on hold. Figures that are never checked on hold show “–” |

## How it is built

- `supabase/migrations/20261227130000_analytics.sql` adds six views with one row per record and the owner-only function `management_analytics()`. It changes no record.
- `src/modules/metrics/queries.ts` gives any office page the same current counts.
- `src/modules/analytics/` holds the filters, the rules for durations and “Where to look first”, and the tables.
- The page is `/analytics`. The records are at `/analytics/records`.
- `supabase/migrations/20261228070000_analytics_records.sql` adds A4, V1 to V6, M1 to M5 and `analytics_records()`, which returns the rows behind each figure. It changes no record.

### Tests

| Area | What the test proves |
| --- | --- |
| Calculations | A small set of records with hand-worked answers gives every figure above |
| Dates | Events at 11:59 pm and midnight in India fall on the right day, and both end dates are included |
| Status, person and DISCOM | Each filter changes only the figures it should |
| Empty data | A new company gets “not enough data”, never a false zero duration |
| Isolation | A second company’s records change nothing, and its people cannot be used as a filter |
| Roles | Office admin, coordinator, technician, disabled owner and signed-out caller are all refused |
| Double counting | A case with every problem at once counts once. Groups add up to their totals |
| History | Completed, reopened and completed again counts once. Caught-up and moved-back stages are left out |
| Agreement | The rows behind every figure are as many as the figure says, for each filter. Dashboard counts match too |
| Size | Load time is measured with 1,000 applications before release |

### Risks

- **Demo data will show several gaps.** Demo tasks were created after their stated finish time, and the completed case has no dated completion. The page will report this instead of inventing a duration.
- **Today’s “Documents to review” figure can change.** It includes files of closed applications, and D1 does not. The dashboard and document list need the same rule.
- **Real use is thin at first.** Durations need weeks of normal recording before they mean anything.
