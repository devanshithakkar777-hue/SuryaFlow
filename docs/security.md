# Security notes

Checked on 27 December 2026 against a **local** Supabase and a production build. Nothing here has been checked on the
hosted project or on Render. Results: [release-report.md](release-report.md).

## What must hold

1. One installer can never read or change another's data.
2. A technician sees only their own tasks and the site details those need.
3. Secret keys stay on the server.
4. AI never sets a status, verifies a document, or decides eligibility.
5. History cannot be rewritten through the app.

## How it is protected

| Area | Protection |
| --- | --- |
| Sign-in | Supabase Auth. The session cookie is hidden from scripts, sent over HTTPS only in production, and limited to this site |
| Access | The database decides. Row-level security covers every table, and signed-out visitors have no table access. Hidden buttons are only a convenience |
| Writing | Signed-in people have almost no direct write access. Database functions check the role, the company and the rules first |
| Company isolation | Every row carries its company. Linked rows must share it, even if server code has a mistake |
| Files | A private bucket with no member access. The server checks access, then gives a link that lasts 15 minutes. It refuses any path that is not in the exact form it creates |
| Uploads | 8 MB limit. The type is read from the content, not the name |
| AI | The model gets one file and has no tools. Its answer must fit a strict format, and long identity and account numbers are cut to four digits. A person decides on every value |
| Errors and logs | People see a plain message. Logs hold one short line without file contents, keys or whole provider replies |
| Headers | HTTPS enforced, no framing, forms only to this site, no type guessing |

## Fixed in this release

| Level | Problem | Fix |
| --- | --- | --- |
| P1 | A member could register a file path that led into another installer's folder, then open the file. It needed three random ids that the app never shows them | The database accepts only the exact path, and the app refuses any other before it opens a file. Tested both ways |
| P1 | A failed AI reading wrote the provider's whole request and reply to the log. No key was found in it | One safe line |
| P2 | Page scripts could read the session cookie, and it was not limited to HTTPS | Both closed |

## Still open

| Level | Risk | Suggested next step |
| --- | --- | --- |
| P1 before real customers | Google may use free Gemini content to improve its products | Use synthetic documents only, or move to a paid plan after a privacy review |
| P1 before real customers | Customer consent is not recorded, and files are never deleted automatically | Add both |
| P2 | No full content security policy for scripts. React escapes text, and a script in a customer name did not run in tests | Add a policy with nonces |
| P2 | No limit on AI readings per person or company | Add a daily limit |
| P2 | An access token that was already copied works until it expires, up to an hour after signing out. Turning off a member's access takes effect at once | Shorten the token life in Supabase |
| P2 | Sign-in limits count the server's address, so one attacker could slow sign-in for everyone | Add a limit per person |
| P2 | Two-step sign-in is not offered | Add it for owners first |
| P3 | Uploaded files are not scanned for viruses | Add a scanner before opening uploads to customers |

Instructions hidden inside a document were not tested against the live model. The protection is in the design: the model
has no tools, its answer is checked, and a person decides.

## Keys

- `SUPABASE_SECRET_KEY` skips the access rules. It is read in one server-only file, `src/lib/supabase/admin.ts`.
- No key was found in the files, the Git history or the code sent to browsers.
- If a key may have leaked, replace it in Supabase or Google first, then update Render and `.env.local`.
