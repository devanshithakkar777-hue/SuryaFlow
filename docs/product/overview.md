# Overview: what each part counts

The page answers one question: what must be done now, by whom? Everything comes from saved records under the signed-in
member's own row-level security. No figure is a trend, a rate or a forecast.

**Scope.** *Whole company* counts every record of the installer. *My work* counts applications the member is responsible
for and tasks assigned to them. Coordinators start on *My work*, owners and office admins on *Whole company*; everyone can
switch. Technicians do not open this page. Their home is `/field`.

| Part | Data source | Calculation | Role | Intended action |
| --- | --- | --- | --- | --- |
| Active applications | `applications` | Status open or on hold | All office | Open that list |
| Need attention | `attention_queue` | One per application with at least one reason. Open applications only | All office | Work the list below |
| Documents to review | `documents` | Status waiting for review | All office, listed first for office admins | Review the oldest |
| Overdue tasks | `tasks` | Unfinished and due before today in India. Due today is not overdue | All office | Finish or change the date |
| Action required | `attention_queue` | Ten most urgent: rank of the reason, then earliest date, then longest without progress | All office | The next step named on the row |
| Coming up | `tasks` | Unfinished and due from today to seven days ahead. Tasks without a date are not included | All office | Prepare or reassign |
| Applications by stage | `application_list` | Active applications at their current stage. Not a funnel: it does not show conversion | All office | Open that stage |
| Recent activity | `application_activity` | Eight latest entries of the whole company | All office | Open the application |

- **Priority** is urgent for an official limit, a document that no longer matches, a blocked or an overdue task; high for
  our own target or no progress; normal for documents still to collect or review.
- **Next step** is a fixed sentence per reason. It is a suggestion for staff and changes nothing by itself.
- **Responsible** is the person the application is assigned to.
- If one part cannot be loaded, that part says so and the rest of the page still works.

When the monitoring and analytics branches are combined, reasons and next steps come from `src/modules/monitoring` and
the counts from `src/modules/metrics`, so every screen uses one definition.
