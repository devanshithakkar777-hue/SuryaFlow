# SuryaFlow: engineering note

**The problem, broken down.** The brief names three complaints. Each is a question the office cannot answer quickly
from Excel and WhatsApp, so I built the product around those three answers and one shared record of the application.

| Complaint | What SuryaFlow does |
| --- | --- |
| Files get stuck | Fixed rules find stuck cases, say why, and name the next step and the person. Staff can escalate to an owner |
| Documents go missing | Each stage has a document checklist, and cannot be recorded until a person verifies its documents |
| Customers keep calling | Staff check a message drafted from recorded facts, send it themselves, and log calls and reminders |

**Users.** Owner, office admin and coordinator share the office workspace. Technicians get a phone view of their own
visits, with checklists and photos, and see no other cases. The office accepts or returns their work.

**Architecture.** One Next.js application with Supabase for the database, sign-in and private files. One codebase
suits a small product. Access and stage rules sit in the database, so no screen can bypass them. Stages, limits and
required documents are versioned data, because the scheme's rules changed several times this year.

**AI automation.** Gemini reads bills, identity proofs and bank proofs into values. Fixed rules, not the model, then
compare names, numbers and dates, and a person accepts or corrects every value. Gemini also suggests a document's
type and words short answers, case summaries and message drafts. Code picks those facts and works without Gemini. AI
never sends a message, records a status or judges eligibility.

**Evaluation.** 12 synthetic cases with answers fixed in advance, in 6 matched pairs: one of each pair by hand,
one with AI help.

| Average per case | By hand | With AI help |
| --- | --- | --- |
| Time | 181.5 s | 28.5 s, including 23.9 s of review |
| Values correct | 67 of 72 | 72 of 72 |
| Problems found | 4 of 9, with 1 false alarm | 9 of 9 |

That is 153 seconds, or 84%, saved per pair. Alone, the AI read 144 of 144 values correctly on all 12 cases. I was
the only participant and I directed the product, so this is a direction, not proof. The AI made no mistakes in the
assisted cases, so I did not test whether a person would catch one. Real scans will be harder.

An earlier version of Ask SuryaFlow had one smaller run: it recognised 42 of 44 questions and showed 12 of 16
summaries. I have not measured its present version, the type suggestions, the case summaries or the message wording.

**What I assumed.** I interviewed no installer. I used MNRE, GERC and DISCOM documents and public installer material.
I assumed that one person looks after each application and that staff can learn the portal status from the customer.

**What I cut, and why.** A National Portal connection: I found no authorised one. Eligibility and subsidy amounts: a
wrong promise costs more than a missing feature. Automatic WhatsApp: it needs business approval. Excel import, offline
use and delay prediction: not needed to prove the workflow.

**What I would build next.** First, a week with a real office to test the assumptions and measure real scans. Then
Excel import, and photos that upload when the signal returns.
