# Engineering decision log

"Approved" means Devanshi accepted it explicitly. "Proposed" means it is in the code or plan and awaits review.
All dates are 2026.

| ID | Context | Decision | Alternatives | Why, and what it costs | Status |
| --- | --- | --- | --- | --- | --- |
| ADR-001 | Scheme rules changed three times this year | Scheme-neutral operations core; PM Surya Ghar is the first scheme, held as versioned data | Hard-code PM Surya Ghar | A rule change becomes a new version. Costs a few more tables | Approved, 26 Dec |
| ADR-002 | There is no authorised portal integration | Staff record official status with source and evidence | Scraping or stored portal logins | Honest and lawful. Status is only as fresh as the last entry | Approved, 26 Dec |
| ADR-003 | No time for installer interviews | Desk research with labelled assumptions | Wait for interviews | Keeps moving. Office habits remain unvalidated | Approved, 26 Dec |
| ADR-004 | Documents vary, but checks must be explainable | A model extracts, code compares, a person decides | Model makes all judgements; rules only | Each part can be measured alone. Review time stays in the process | Approved, 26 Dec |
| ADR-005 | Short deadline, wide scope | One end-to-end slice before breadth | Feature by feature | Something works at every point. Some screens stay thin | Approved, 26 Dec |
| ADR-006 | Files get stuck unnoticed | Fixed rules for inactivity and overdue work | Predictive model | Explainable and needs no history. Does not predict | Approved, 26 Dec |
| ADR-007 | The brief asks for real numbers | Controlled manual versus assisted benchmark, including review time | Estimated savings | Credible. Small sample, one participant | Approved, 26 Dec |
| ADR-008 | 24 to 48 hours to submit | One Next.js application, no separate FastAPI service | FastAPI service, as first planned | One deployment and one language. Long jobs would need a queue later | Approved, 26 Dec |
| ADR-009 | Hosting choice | Render web service | Vercel, as first planned | Devanshi's choice. The free plan sleeps when idle, so open the app before the review call | Approved, 26 Dec |
| ADR-010 | The brief names a field team | Responsive field area in the same application | Native app | Same data and rules. No offline use | Approved, 26 Dec |
| ADR-011 | Customers keep calling about subsidy | Template-based status brief that staff check and copy | Automatic messages; model-written text | Cannot invent facts. Staff still send it | Approved, 26 Dec |
| ADR-012 | Uploaded files are sensitive | No direct file access; the server issues short-lived links | Storage access rules per role | One place to check access. Every view needs a server call | Proposed, 26 Dec |
| ADR-013 | Some navigation pages do not exist yet | Hide a navigation item until its page works | Disabled or "coming soon" items | Nothing pretends to work. The menu grows during the build | Proposed, 26 Dec |
| ADR-014 | The hosted database is set up from the SQL editor | `setup.sql` stays fixed; later changes ship as update files | Regenerate one file each time | Safe to run in order. More than one file to run | Proposed, 26 Dec |
| ADR-015 | Document extraction needs a model provider | Gemini is the primary provider; Groq is optional and never required | Groq first; two required providers | Reads PDFs and images directly. One external dependency, with manual entry if it fails | Approved, 26 Dec |
| ADR-016 | History must be trusted | Activity history is append-only for staff; a correction is a new entry | Editable history | Mistakes stay visible beside their correction | Approved, 26 Dec |
| ADR-017 | Technicians need little customer data | They see only their assigned tasks and the case details those need | Read access to all applications | Less exposure. Needs a dedicated data function | Approved, 26 Dec |
| ADR-018 | Rules are many and changing | Only a small, source-verified set of operating rules. No eligibility decisions or subsidy amounts | Full rules engine | Avoids wrong promises to customers. Staff handle special cases | Approved, 26 Dec |
| ADR-019 | Installers have existing Excel sheets | No bulk Excel import in the MVP | Import tool | Saves time for the core. Existing cases are typed in | Approved, 26 Dec |
| ADR-020 | Accuracy needs a fair reference | Benchmark on synthetic documents with ground truth recorded independently | Real documents; model-checked answers | No personal data. Real scans may be harder | Approved, 26 Dec |
| ADR-021 | Installers already have cases half way through | A "catch up" entry records past stages with a note; evidence is optional and its absence is shown | Require evidence for all past stages | A real office can start using it. Past stages are weaker evidence | Proposed, 26 Dec |
| ADR-022 | An official status affects what customers are told | Only an owner or application coordinator records official stages | Any office member | Fewer wrong entries. An office admin must ask a colleague | Proposed, 26 Dec |
| ADR-023 | A blocked task was invisible until its due date | An in-app alert that checks every 10 seconds, plus an attention reason | Supabase Realtime; email or WhatsApp | No new service or subscription rules. Up to 10 seconds late, and only while SuryaFlow is open | Proposed, 27 Dec |
| ADR-024 | A verified document can stop matching the application | The database refuses the next stage while a serious problem is open or a comparison is outstanding | Warn only; undo the verification automatically | Fails safe and keeps the person's decision. A failed comparison holds the case until it succeeds | Rule approved, design proposed, 27 Dec |
| ADR-025 | A wrong verification could not be corrected | Owner or coordinator reopens it with a reason; the first decision stays in the history | Any office member; delete the document | Accountable. An office admin must ask a colleague | Rule approved, roles proposed, 27 Dec |
| ADR-026 | Closure by the authority needed only a typed reason | Same roles as official stages, and a current portal screenshot, receipt or DISCOM letter | Any document as evidence | Consistent with ADR-022. The proof must be uploaded before closing | Rule approved, roles and types proposed, 27 Dec |
| ADR-027 | Tasks stayed live after an application closed | Cancel them in the same transaction; reopening does not restore them | Refuse to close while tasks are open; restore on reopening | No forgotten visits. Staff reopen the tasks they still need | Rule approved, design proposed, 27 Dec |
