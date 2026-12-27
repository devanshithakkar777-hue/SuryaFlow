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
| Technicians | They read only their own tasks, the site while the work is open, and their own field photos. After a hand-over, the earlier technician sees none of it |
| Files | A private bucket with no member access. The server checks access, then gives a link that lasts 15 minutes. It refuses any path that is not in the exact form it creates |
| Uploads | 8 MB limit. The type is read from the content, not the name |
| AI | The model has no tools and no access to the database. Every answer must fit a strict format and pass checks in code. A person decides on every document value. See below |
| Messages | SuryaFlow sends nothing. A person confirms that they read the text, copies it and sends it. The database refuses a message with an identity, account or consumer number |
| Errors and logs | People see a plain message. Logs hold one short line without file contents, keys or whole provider replies |
| Headers | HTTPS enforced, no framing, forms only to this site, no type guessing |

## What Gemini receives

Every call comes from the server, asks Google not to store it, and works without a key by falling back to manual entry
or plain facts.

| Feature | Sent | Not sent |
| --- | --- | --- |
| Reading a document | The whole file, when a person uploads one of the three types that are read or chooses **Read with AI** | What the application says, other documents |
| Suggesting a document type, before the upload | The whole file, only when a person chooses **Suggest the type** | Records, other documents |
| Ask SuryaFlow, recognising a question | The typed question, unless it matches a fixed phrase. **It holds a customer's name if staff type one** | Any record |
| Ask SuryaFlow, wording the summary | Stage names, document types, statuses, dates and counts, with `[CUSTOMER_1]` style placeholders | Names, phone numbers, addresses, task titles, notes, the question, documents |
| Wording a customer message | The recorded facts of that message: stage names, dates, names of missing documents | Name, reference, phone numbers, notes, and the fixed sentences about dates and promises |
| Case summary in monitoring | State, reason codes, document types, due dates and days waiting | Names, phone numbers, addresses, task titles, notes |

Code rejects a summary with an unknown number, date or placeholder, or a claim about approval, eligibility or payment.
Staff then see the facts alone. These checks cannot prove that every sentence has the right meaning, so the facts always
stay beside it. Details: [copilot.md](copilot.md).

The AI history keeps the feature, person, time, model, tokens and result code. It never keeps a question, prompt or answer.

## Fixed in this release

| Level | Problem | Fix |
| --- | --- | --- |
| P1 | A member could register a file path that led into another installer's folder, then open the file. It needed three random ids that the app never shows them | The database accepts only the exact path, and the app refuses any other before it opens a file. Tested both ways |
| P1 | A failed AI reading wrote the provider's whole request and reply to the log. No key was found in it | One safe line |
| P2 | Page scripts could read the session cookie, and it was not limited to HTTPS | Both closed. `tests/session-security.test.ts` checks the flags on a renewed session |
| P2 | A script that slipped into a page could run | Each response has its own script policy with a nonce, set in `src/proxy.ts`. The rules are in `src/lib/content-security.ts`. An added script did not run in a browser test |

| P2 | AI limits were kept in memory, and document readings had none | Every use of AI counts against a daily limit per company and a five-minute limit per person, both in the database. At the limit, people type the values, use the template or see the plain facts |

## Still open

| Level | Risk | Suggested next step |
| --- | --- | --- |
| P1 before real customers | Google may use free Gemini content to improve its products | Use synthetic documents only, or move to a paid plan after a privacy review |
| P1 before real customers | Consent can be recorded, but it is not a legal agreement and does not stop any work by itself. An owner can delete a stored file with a reason. A whole customer cannot be erased, and nothing is deleted automatically | Agree the consent text and the storage periods with a lawyer |
| P3 | The policy still allows style attributes, because menus and bars set their size that way. They cannot run code | Move them to classes |
| P2 | An access token that was already copied works until it expires, up to an hour after signing out. Turning off a member's access takes effect at once | Shorten the token life in Supabase |
| P2 | Sign-in limits count the server's address, so one attacker could slow sign-in for everyone | Add a limit per person |
| P2 | Two-step sign-in is not offered | Add it for owners first |
| P3 | Uploaded files are not scanned for viruses | Add a scanner before opening uploads to customers |

Instructions hidden inside a document were not tested against the live model. The protection is in the design: the model
has no tools, its answer is checked, and a person decides. The summary and wording features never receive text that a person
wrote in a record, so hidden instructions there cannot reach the model.

`tests/access-sweep.test.ts` tries every table, view and function as a technician without the task, another company's
owner and a signed-out caller. A new one fails the test until someone decides who may use it.

## Keys

- `SUPABASE_SECRET_KEY` skips the access rules. It is read in one server-only file, `src/lib/supabase/admin.ts`.
- No key was found in the files, the Git history or the code sent to browsers.
- If a key may have leaked, replace it in Supabase or Google first, then update Render and `.env.local`.
