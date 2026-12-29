# Security and privacy

Full notes: [docs/security.md](../docs/security.md). Checked locally; no external audit and no compliance certification.

| Area | State |
| --- | --- |
| Row-level security | On every table; signed-out visitors have no table access |
| Authentication, roles | Supabase Auth; roles checked in the database and again in pages and routes |
| Service key | Server only (`src/lib/supabase/admin.ts`), never in the browser build |
| Files | Private bucket, 15-minute links, type read from content, 8 MB limit |
| Session and scripts | HTTP-only cookie, HTTPS in production, per-request script policy, no framing |
| Logs | No file contents, keys or provider replies |
| AI data | Whole document files go to Google for reading; typed questions may contain names. Summaries use placeholders |
| Electron | Context isolation on, Node integration off, sandbox on, navigation held to the local app, only https/mailto/tel open outside, permissions denied except clipboard write, server bound to 127.0.0.1 |
| Desktop key file | The secret key sits in plain text in the user profile |
| Secret scan | Pattern search of the submission branches and git history for Google, Supabase and Groq keys: no match |
| Dependencies | `npm audit --omit=dev`: 0. Electron build tooling not audited |
| Demo data | Synthetic only; identity and account numbers kept as last four digits |

**Before real customers:** paid AI plan and privacy review; consent wording and retention agreed with a lawyer;
customer erasure; backups; do not distribute the desktop app with the secret key.

**Sharing demo credentials:** send the demo password privately, never in the repository; share only practice
accounts; change the password after the review.
