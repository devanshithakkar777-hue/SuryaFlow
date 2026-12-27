# Overview: what each part counts

The page answers one question: what must be done now, by whom? Everything comes from saved records under the signed-in
member's own row-level security. No figure is a trend, a rate or a forecast.

**Scope.** *Whole company* counts every record of the installer. *My work* counts applications the member is responsible
for and tasks assigned to them. Coordinators start on *My work*, owners and office admins on *Whole company*; everyone can
switch. Technicians do not open this page. Their home is `/field`.

| Part | Data source | Calculation | Role | Intended action |
| --- | --- | --- | --- | --- |
| Official limits | `attention_queue` | Limits from the scheme rules that are near or passed. How early is set under Settings, Monitoring. Our own targets are not in this strip | All office | Open the application |
| Active applications | `metric_applications` | Status open or on hold | All office | Open that list |
| Need attention | `metric_applications` | One per application with at least one reason. Open applications only | All office | Work the list below |
| Documents to review | `metric_documents` | Waiting for review, in active applications | All office, listed first for office admins | Review the oldest |
| Overdue tasks | `metric_tasks` | Unfinished and due before today in India. Due today is not overdue | All office | Finish or change the date |
| Action required | `attention_queue` | Ten most urgent: rank of the reason, then earliest date, then longest without progress | All office | The next step named on the row |
| Coming up, Overdue | `tasks` | The four longest overdue. The same rule as the figure above | All office | Finish or change the date |
| Coming up | `tasks` | Unfinished, with a due date or a planned visit from today to seven days ahead. The earlier of the two is shown. Tasks with neither date are not included | All office | Prepare or reassign |
| Applications by stage | `application_list` | Active applications at their current stage. Not a funnel: it does not show conversion. Stages stand in groups for reading only | All office | Open that stage |
| Customers to update | `applications`, `customer_message_list` | See below | All office | Write, or send the reviewed message |
| Recently updated applications | `application_worklist` | The five with the latest entry of any kind, each once | All office | Open the application |
| Recent activity | `application_activity` | Six latest entries of the whole company | All office | Open the application |

- **Customers to update** lists open applications whose customer has not been told something. The first of these that fits is
  shown: a rejected document to replace, a document to send, a newly recorded stage. The rules are those of the message page
  (`whyUnavailable`, `draftWarnings`). A customer leaves the list when a message about it, written after it happened, is
  recorded as sent. A reviewed message that nobody has sent is offered first. An official stage without evidence, or with
  a document that no longer matches, is not offered. It is counted in the line below the list, so staff confirm it first.
  SuryaFlow sends nothing.
- **Action required** shows one main reason for each application and only names the others. The application page has all of them.
- **Priority** is urgent for an official limit, a blocked or overdue task and a document problem; high for a missed target
  of our own, no progress, missing evidence or work nobody holds; normal for documents to collect or review.
- **Next step** is a fixed sentence for the most urgent reason nobody has noted. It is a suggestion for staff, opens the
  record it is about and changes nothing by itself.
- **Responsible** is the person named on that reason, or else the person the application is assigned to.
- Applications whose reasons were all noted, with a date to look again, come last.
- If one part cannot be loaded, that part says so and the rest of the page still works.

Counts read the same views as the Analytics page (`metric_applications`, `metric_documents`, `metric_tasks`), so closed
applications are left out everywhere. Reasons, wording and next steps come from `src/modules/monitoring/rules.ts`.
