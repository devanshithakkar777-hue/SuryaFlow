# Management analytics: metric dictionary and plan


The Analytics page answers three questions for the owner: where cases are stuck, who holds the work, and what waits for review. Every figure is counted from recorded data. No code has been written yet.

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
2. **Typical time is the median, not the average.** One case stuck for 90 days would distort an average of ten. The longest time is shown beside it.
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
| **A3 Need attention.** Cases with a recorded reason to act | Count of distinct applications with at least one attention reason | Open applications | On hold and closed | Now | Reasons are fixed rules. They miss problems nobody recorded |
| **A4 Blocked.** Cases that cannot move until something is fixed | Count of distinct applications the shared rules class as Blocked. Part of A3 | Open applications | On hold and closed | Now | Final conditions come from Phase 11 |
| **A5 No recent progress.** Cases that have gone quiet | Count of open applications whose last recorded progress is older than the company’s limit, 7 days by default. Part of A3 | Open applications | On hold and closed | Now, against the last recorded stage, verified document or finished task | Phone calls and uploads do not count as progress. Moving a stage back does |
| **A6 Completed in the period.** Cases closed successfully | Count of distinct applications that are Completed now and whose latest change to Completed falls in the period | Dated status changes in the audit log | Completed cases with no dated change, shown separately as “date not recorded”. Cases reopened since | Time the status was changed | Follows when staff recorded it, not when the subsidy arrived |
| **A7 Waiting by stage.** Where cases stand and for how long | Open applications per current stage. Days waiting = today minus the date that stage was reached. Shows count, median and longest | Open applications | On hold, counted in a separate column | Now, from the typed stage date | Depends on correct dates. “Waiting for” is whoever acts in the next required stage, so optional stages are not named |
| **A8 Time spent at each stage.** Which steps have been slow | Days from reaching a stage to recording the next one. Shows count, median and longest | Stages left by a normal advance dated in the period | Cases caught up from old records, and stages that were moved back and redone | Typed stage dates | Cases still stuck are not included, so a slow stage can look fast. Read it beside A7. Time on hold is not removed |

## Documents

| Metric and meaning | Exact calculation | Included | Excluded | Time basis | Limits |
| --- | --- | --- | --- | --- | --- |
| **D1 Documents by review state.** How much checking is left | Each current document falls in one group: Awaiting review, Verified, Verified but no longer matching, or Rejected | Current documents of active applications, all types | Replaced documents and closed applications | Now | Verified means our staff checked it. It is not an official approval |
| **D2 Need replacement.** Files the customer or team must send again | Count of distinct application and document type pairs with a rejected file and no verified or waiting file of that type | Active applications | Pairs where a new file has arrived | Now | Two rejected photos of one type count once |
| **D3 Applications with document problems.** Cases held back by paperwork | Count of distinct applications with a D2 pair, or a serious mismatch nobody has dismissed, or an unanswered warning | Active applications | Missing documents, which are an attention reason of their own | Now | One application can have several problems and still counts once |
| **D4 Reviewed in the period.** How much checking was finished | Count of distinct documents with a review decision in the period, split by the last decision in it | Verified and rejected decisions | Replacements made before anyone reviewed the file | Time of the decision | A document reviewed twice counts once |
| **D5 Wait for first review.** How long files sit before someone decides | Time from upload to first decision. Shows count, median and longest | Documents first decided in the period | Files still waiting, counted beside it with the oldest one’s age | System times | Waiting time, not effort. It includes nights and holidays |

## Tasks

| Metric and meaning | Exact calculation | Included | Excluded | Time basis | Limits |
| --- | --- | --- | --- | --- | --- |
| **T1 Unfinished tasks.** Work still to do | Count of tasks with status To do, In progress or Blocked, with the split | Tasks of active applications | Done and cancelled | Now | Counts tasks, not hours |
| **T2 Overdue tasks.** Promises already missed | Count of unfinished tasks whose due date is before today | As T1, with a due date | Tasks due today. Tasks with no date, counted beside it | Now, against the due date | A postponed task stops being overdue |
| **T3 Blocked tasks.** Work someone reported as stuck | Count of tasks with status Blocked | As T1 | Cancelled tasks | Now | Depends on people reporting it |
| **T4 Finished in the period.** Work completed | Count of tasks that are Done with a finish time in the period | All tasks | Cancelled tasks. Tasks reopened since | Finish time | A task finished twice counts at its latest finish |
| **T5 Workload by person.** Who holds what | Per person: unfinished, blocked, overdue, due in the next 7 days, and active applications they are responsible for | Every active member, a “Nobody assigned” row, and former members who still hold work | People with no work and no access | Now | Not a performance measure. Applications and tasks are different units and are never added |
| **T6 Time to finish a task.** How long tasks stay open | Time from creation to finish. Shows count, median and longest | Tasks from T4 | Records whose finish is earlier than their creation, counted as “cannot be measured” | System times | Elapsed time, not working time. Never shown per person |

## Field work

Field tasks are tasks given to a technician. They are part of the task figures above, so the two are never added.

| Metric and meaning | Exact calculation | Included | Excluded | Time basis | Limits |
| --- | --- | --- | --- | --- | --- |
| **F1 Assigned field tasks.** Site work under way | Count of unfinished tasks marked as field tasks, split by status | Active applications | Site work nobody is assigned to, which is not marked as field work today | Now | A task becomes a field task through its assignee’s role |
| **F2 Finished field tasks.** Site work completed | T4 for field tasks | As T4 | As T4 | Finish time | No figure per technician |
| **F3 Blocked field tasks.** Site work that needs the office | T3 for field tasks | As T3 | As T3 | Now | As T3 |
| **F4 Upcoming field work.** What is due soon | Count of unfinished field tasks due from today to 7 days ahead | Tasks with a due date | Overdue and undated tasks | Now, against the due date | A due date is a deadline. No visit date is recorded |
| **F5 Site evidence pending.** Photos the case needs next | Count of distinct application and photo type pairs required by the next stage without a verified file. Split into not uploaded, rejected and waiting for review | Open applications, required types a technician can upload | Optional files and later stages | Now | Shows missing evidence, not who failed to send it |

## Trend

| Metric and meaning | Exact calculation | Included | Excluded | Time basis | Limits |
| --- | --- | --- | --- | --- | --- |
| **W1 Applications added and completed.** Whether work arrives faster than it is finished | Per week: applications by creation date, and A6 by completion date | Whole weeks, Monday to Sunday | The current part-week, and weeks before the first record | System times | Added means entered in SuryaFlow. Old cases typed in together look like a surge |

W1 appears once there are four whole weeks of records. Past counts of overdue, blocked or inactive work are not shown, because SuryaFlow does not save daily snapshots of them.

## Communication, AI and figures left out

- **Communication** waits until Phase 9 works. The likely figures are messages prepared, messages staff recorded as sent, and follow-ups due. Each gets a full entry here before it is built.
- **Pending communication review is left out.** Phase 9 saves a message only after a person has reviewed it, so nothing waits.
- **Delivery and reply rates are left out.** SuryaFlow sends nothing, so it cannot know them.
- **AI impact is a labelled link to AI Evaluation, with no copied figures.** Timed scores stay hidden until all 12 cases are done, and a second copy could reveal or contradict them.
- **Installations scheduled is left out.** There is no installation or visit date. F4 is the nearest honest figure.

## Filters, access and empty states

| Filter | Choices | Applies to |
| --- | --- | --- |
| Period | Last 30 days (default), last 90 days, or own dates up to one year | A6, A8, D4, D5, T4, T6, F2 and W1 only |
| Person | Any member, or nobody assigned | Applications and documents by the case’s responsible person. Tasks by the person assigned |
| Status | All active, Open, On hold | Figures under Now, except A2 |
| DISCOM | The companies in use | Everything |

- **Application type is not offered yet.** Only PM Surya Ghar exists, so the filter would have one choice.
- **Access is checked twice.** The page allows only the owner role, and the database function refuses every other caller. Other office roles can still read the underlying cases they already work on.
- **No customer details.** The function returns counts, durations, stage names and staff names. It returns no customer name, phone, address, consumer number or document value.
- **Invalid filters are refused on the server.** Examples are an end before the start, more than one year, or a person from another company.
- **Links open the records behind a figure** only where the list can show exactly the same set.

| Situation | What the page says |
| --- | --- |
| No applications | One message with a link to add the first one, and no zero cards |
| Nothing in the period | “No tasks were finished between these dates” |
| Fewer than five records | “3 of 5 records so far”, with no duration |
| Missing or impossible dates | How many records were left out and why |
| On hold chosen | “Attention is not checked for cases on hold” instead of zero |

## Build plan

1. **Metrics foundation**, once Phase 1 and the Phase 11 rules are on GitHub. One migration, `20261227013000_analytics`, adds database views with one row per application, document and task, plus one owner-only function for the period figures. A new `src/modules/metrics` folder reads them. The dashboard uses the same views, so each definition is written once.
2. **Analytics page** at `/analytics`, once the Phase 2 components are ready. The menu shows it to owners only, after it works.
3. **Communication figures**, once Phase 9 is ready.

No stored totals, new packages or changes to existing records are needed. The migration only adds views and a function, and runs on the hosted database only after all 12 timed cases are saved.

### Today and after

| Part | Today | After this phase |
| --- | --- | --- |
| Figures | Four current counts on Overview, each with its own query | One shared set of definitions |
| History | Dates are saved but nothing reads them | Period figures and one weekly trend |
| Access | Overview is for all office roles | Analytics is for the owner |
| Files | `src/modules/overview/queries.ts` | New `src/modules/metrics/`, `src/modules/analytics/`, `src/app/(office)/analytics/`, one migration and two test files. One new line in the menu |

The phase is accepted when every test below passes, each figure on the page opens its definition, and the owner can see from the first screen which stage holds the most cases and who holds the most work.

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
| Agreement | Dashboard, analytics and list counts match on the same records |
| Size | Load time is measured with 1,000 applications before release |

### Risks

- **Demo data will show several gaps.** Demo tasks were created after their stated finish time, and the completed case has no dated completion. The page will report this instead of inventing a duration.
- **Today’s “Documents to review” figure can change.** It includes files of closed applications, and D1 does not. The dashboard and document list need the same rule.
- **Real use is thin at first.** Durations need weeks of normal recording before they mean anything.
