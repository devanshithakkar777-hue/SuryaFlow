# Role permissions

Read from the database functions, access rules and page checks at `2a7a7a9`, Customers at `5f85f2b`, and the threads' notes for
Messages `0b91794`, Settings `afc641b` and Documents `66cee75`, on 27 December 2026. The database enforces every
row, so a hidden button is never the only protection. Tests: `access-sweep`, `access-rules`, `case-work`, `customers`, `field-work`.

| Action | Owner | Coordinator | Office administrator | Technician |
| --- | --- | --- | --- | --- |
| See customers, applications, documents, messages, monitoring | Yes | Yes | Yes | No |
| Add or edit customers and applications, add notes | Yes | Yes | Yes | No |
| See who changed contact details, record consent and customer notes | Yes | Yes | Yes | No |
| Record, change or remove equipment, with a reason to remove | Yes | Yes | Yes | No |
| Record an internal stage | Yes | Yes | Yes | No |
| Record an official stage | Yes | Yes | **No** | No |
| Hold, withdraw or reopen an application, with a reason | Yes | Yes | Yes | No |
| Close as decided by the authority, with proof | Yes | Yes | **No** | No |
| Upload documents | Yes | Yes | Yes | Field files, on own open task |
| Review values, verify or reject a document | Yes | Yes | Yes | No |
| Reopen or replace a verified document, with a reason | Yes | Yes | **No** | No |
| Create, assign, edit and accept tasks, edit checklists | Yes | Yes | Yes | No |
| Start, block or finish a task | Yes | Yes | Yes | Own task only |
| Cancel or reopen a task | Yes | Yes | Yes | No |
| Prepare, copy and record customer messages | Yes | Yes | Yes | No |
| Record calls and visits, set a reminder | Yes | Yes | Yes | No |
| Set a monitoring reason aside | Yes | Yes | Yes | No |
| Record whether the official scheme takes applications | Yes | Yes | **No** | No |
| Ask SuryaFlow, AI Evaluation, AI history | Yes | Yes | Yes | No |
| Analytics | Yes | **No** | **No** | No |
| Add staff, turn access off or on, change a role, reset a password | Yes, never their own role or access | **No** | **No** | No |
| Remove a stored document file, with a reason | Yes | **No** | **No** | No |
| Change company details and the company's time targets | Yes | **No** | **No** | No |
| Read the company, scheme reference and AI pages in Settings | Yes | Yes | Yes | No |
| Change monitoring limits and the office phone number | Yes | **No** | **No** | No |

## Nobody can do this in the app

- See or change another company's records.
- Edit or delete history, or rewrite a published scheme version.
- Mark a document as verified without a named reviewer.
- Skip an official stage's evidence and source.
- Let AI verify a document, record a status or send a message.
- Change their own role or access, or leave the company without an active owner.

A technician sees the site address and customer contact only while they hold the open task. After a hand-over or once the
work is finished, only the case number and town remain.
