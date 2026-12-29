# Security and privacy

Full notes: [docs/security.md](../docs/security.md). These are mechanisms in a prototype, checked by local tests. There was **no external security audit**, and no production or
regulatory compliance is claimed. All data is synthetic.

| Area | State |
| --- | --- |
| Row-level security | On every table; signed-out visitors have no table access |
| Authentication, roles | Supabase Auth; roles checked in the database and again in pages and routes |
| Service key | Server only (`src/lib/supabase/admin.ts`), never in the browser build |
| Files | Private bucket, 15-minute links, type read from content, 8 MB limit |
| Session and scripts | HTTP-only cookie, HTTPS in production, per-request script policy, no framing |
| Logs | No file contents, keys or provider replies |
| AI data | Whole document files go to Google for reading; typed questions may contain names. Summaries use placeholders |
| Secret scan | Pattern search of the submission branches and git history for Google, Supabase and Groq keys: no match |
| Dependencies | `npm audit --omit=dev`: 0. |
| Demo data | Synthetic only; identity and account numbers kept as last four digits |

**Missing:** retention and deletion procedures, backups, monitoring.

**Before real customers:** a legal and privacy review; paid AI plan and privacy review; consent wording and retention agreed with a lawyer;
customer erasure; backups.

**Sharing demo credentials:** send the demo password privately, never in the repository; share only practice
accounts; change the password after the review.
