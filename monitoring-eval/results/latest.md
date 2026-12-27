# Monitoring rules: measured result

Run on 2026-12-27T10:34:11.156Z with 47 synthetic cases. 47 matched exactly.

The same design produced the rules and the expected answers. The result shows that the rules work as written,
not that they suit a real installer's office. Human review time was not measured.

| Measure | Expected | Found | False positives | False negatives | Precision | Recall |
| --- | --- | --- | --- | --- | --- | --- |
| Case flagged at all | 26 | 26 | 0 | 0 | 100% | 100% |
| Case blocked | 7 | 7 | 0 | 0 | 100% | 100% |
| official_deadline | 6 | 6 | 0 | 0 | 100% | 100% |
| document_conflict | 1 | 1 | 0 | 0 | 100% | 100% |
| blocked_task | 2 | 2 | 0 | 0 | 100% | 100% |
| documents_unchecked | 1 | 1 | 0 | 0 | 100% | 100% |
| unresolved_finding | 1 | 1 | 0 | 0 | 100% | 100% |
| rejected_document | 2 | 2 | 0 | 0 | 100% | 100% |
| overdue_task | 3 | 3 | 0 | 0 | 100% | 100% |
| inactive_owner | 1 | 1 | 0 | 0 | 100% | 100% |
| unassigned_task | 2 | 2 | 0 | 0 | 100% | 100% |
| internal_target | 3 | 3 | 0 | 0 | 100% | 100% |
| inactive | 3 | 3 | 0 | 0 | 100% | 100% |
| missing_evidence | 1 | 1 | 0 | 0 | 100% | 100% |
| missing_document | 3 | 3 | 0 | 0 | 100% | 100% |
| unverified_document | 2 | 2 | 0 | 0 | 100% | 100% |

## Cases

| Case | Situation | Expected | Actual | Explanation built by code |
| --- | --- | --- | --- | --- |
| M01 | Opened today with no documents | on_track | on_track | No attention rule applies to this application. |
| M02 | Opened yesterday with no documents | on_track | on_track | No attention rule applies to this application. |
| M03 | Opened two days ago with no documents | needs_attention, missing_document, missing_document, missing_document | needs_attention, missing_document, missing_document, missing_document | This application needs attention because 3 required documents are missing. |
| M04 | Last document uploaded today, not reviewed yet | on_track | on_track | No attention rule applies to this application. |
| M05 | A document has waited two days for review | needs_attention, unverified_document | needs_attention, unverified_document | This application needs attention because one uploaded document has not been reviewed. |
| M06 | Bank proof rejected and not replaced | blocked, rejected_document | blocked, rejected_document | This application is blocked because one rejected document has not been replaced. |
| M07 | Bank proof rejected, new one uploaded today | on_track | on_track | No attention rule applies to this application. |
| M08 | Bank proof rejected, then a good one verified | on_track | on_track | No attention rule applies to this application. |
| M09 | Uploaded today with a serious problem | blocked, unresolved_finding | blocked, unresolved_finding | This application is blocked because one document has an unresolved serious problem. |
| M10 | The serious problem was dismissed by a person | on_track | on_track | No attention rule applies to this application. |
| M11 | Only a minor warning on a new upload | on_track | on_track | No attention rule applies to this application. |
| M12 | A verified bill stopped matching the application | blocked, document_conflict | blocked, document_conflict | This application is blocked because one verified document no longer matches the application. |
| M13 | Seven days without progress, our step next | needs_attention, inactive | needs_attention, inactive | This application needs attention because no progress has been recorded for a while. |
| M14 | Six days without progress, our step next | on_track | on_track | No attention rule applies to this application. |
| M15 | Ten days without progress, customer's step next | on_track | on_track | No attention rule applies to this application. |
| M16 | Fourteen days without progress, customer's step next | needs_attention, inactive | needs_attention, inactive | This application needs attention because no progress has been recorded for a while. |
| M17 | Applied three days ago, limit in four days | on_track | on_track | No attention rule applies to this application. |
| M18 | Applied four days ago, limit in three days | needs_attention, official_deadline | needs_attention, official_deadline | This application needs attention because an official limit is near. |
| M19 | Applied nine days ago, limit passed | needs_attention, official_deadline | needs_attention, official_deadline | This application needs attention because an official limit has passed. |
| M20 | Loan approved but nothing paid 35 days after vendor selection: no official limit runs yet, our target passed | needs_attention, internal_target | needs_attention, internal_target | This application needs attention because it is behind our own target. |
| M21 | Same dates without a loan: the 30-day limit passed | needs_attention, official_deadline | needs_attention, official_deadline | This application needs attention because an official limit has passed. |
| M22 | Waiting ten days for the DISCOM: behind our target, not inactive | needs_attention, internal_target | needs_attention, internal_target | This application needs attention because it is behind our own target. |
| M40 | Loan not applied for five days after the portal application, limit in two days | needs_attention, official_deadline | needs_attention, official_deadline | This application needs attention because an official limit is near. |
| M41 | Loan not applied for three days after the portal application | on_track | on_track | No attention rule applies to this application. |
| M42 | Loan applied for in time | on_track | on_track | No attention rule applies to this application. |
| M43 | Bank silent for 20 days: our cue to ask, not an official limit on us | needs_attention, internal_target | needs_attention, internal_target | This application needs attention because it is behind our own target. |
| M44 | First loan payment 28 days ago, installation not submitted | needs_attention, official_deadline | needs_attention, official_deadline | This application needs attention because an official limit is near. |
| M45 | Vendor selected 35 days ago, first loan payment 10 days ago: the clock starts at the payment | on_track | on_track | No attention rule applies to this application. |
| M46 | First loan payment 31 days ago, installation already submitted | on_track | on_track | No attention rule applies to this application. |
| M47 | Already installed, but nobody recorded the loan: an old loan limit is not raised | on_track | on_track | No attention rule applies to this application. |
| M23 | Task one day overdue | needs_attention, overdue_task | needs_attention, overdue_task | This application needs attention because one task is overdue. |
| M24 | Task due today | on_track | on_track | No attention rule applies to this application. |
| M25 | Late tasks that are done or cancelled | on_track | on_track | No attention rule applies to this application. |
| M26 | Blocked task that is not due yet | blocked, blocked_task | blocked, blocked_task | This application is blocked because one task is blocked. |
| M27 | Blocked task that is also overdue | blocked, blocked_task, overdue_task | blocked, blocked_task, overdue_task | This application is blocked because one task is blocked. Also, one task is overdue. |
| M28 | Open task with nobody assigned | needs_attention, unassigned_task | needs_attention, unassigned_task | This application needs attention because one task has nobody assigned. |
| M29 | Open task of someone who left | needs_attention, unassigned_task | needs_attention, unassigned_task | This application needs attention because one task has nobody assigned. |
| M30 | Case owner left | needs_attention, inactive_owner | needs_attention, inactive_owner | This application needs attention because its owner no longer has access. |
| M31 | Official stage caught up without evidence | needs_attention, missing_evidence | needs_attention, missing_evidence | This application needs attention because the current official stage has no evidence on file. |
| M32 | Same, but a screenshot was uploaded later | on_track | on_track | No attention rule applies to this application. |
| M37 | Details changed an hour ago, documents never compared | blocked, documents_unchecked | blocked, documents_unchecked | This application is blocked because verified documents have not been compared with the latest details. |
| M38 | Details changed a minute ago, comparison still running | on_track | on_track | No attention rule applies to this application. |
| M39 | A verification from today was reopened | needs_attention, unverified_document | needs_attention, unverified_document | This application needs attention because one uploaded document has not been reviewed. |
| M33 | On hold for a month with nothing uploaded | not assessed | not assessed |  |
| M34 | On hold while an official limit is a day away | needs_attention, official_deadline | needs_attention, official_deadline | This application needs attention because an official limit is near. |
| M35 | Withdrawn long ago | not assessed | not assessed |  |
| M36 | Rejected document, overdue task and no progress | blocked, rejected_document, overdue_task, inactive | blocked, rejected_document, overdue_task, inactive | This application is blocked because one rejected document has not been replaced. Also, one task is overdue and no progress has been recorded for a while. |
