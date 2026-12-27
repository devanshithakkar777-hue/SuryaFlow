# Settings

| Page | Who | What |
| --- | --- | --- |
| Company | Office reads, owner changes | Name, office address and email, people with access |
| Team, and one page per member | Owner | Add a member, access, role, password, history of changes |
| Scheme reference | Office reads, owner changes targets | Official stages and limits (read-only), the company's own targets |
| Checklists | Office | Field checklists |
| AI | Office reads | Whether the server has a key, the last answer and failure, use today, what works without AI |

## Rules the database keeps

- Only an owner changes a role or access. Nobody changes their own, and one active owner always stays.
- Someone moves between the office and the field only when they hold no unfinished task and no active application.
- Every change is in the audit log with the person who made it. A password reset is recorded before the password is set,
  and a failed one gets its own entry. The password itself is never recorded.
- A reset ends the member's other sessions at their next renewal, which can take up to an hour with Supabase's
  standard setting. Turning off access works on the next step.
- A target may be empty (no target) but never later than the official limit. A stored target replaces the scheme
  version's own for that company only, in `application_attention`, so every page that shows reasons follows it.
- Company targets do not cover the loan payment steps.

## AI page

The server answers only yes or no: is `GEMINI_API_KEY` present. The value never leaves the server. Yes does not prove
that the provider answers.
