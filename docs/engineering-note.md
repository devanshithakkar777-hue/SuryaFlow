# SuryaFlow: engineering note

**The problem, broken down.** The brief names three complaints. Each is a question the office cannot answer quickly
from Excel and WhatsApp, so each became one feature on a shared record of the application.

| Complaint | What SuryaFlow does |
| --- | --- |
| Files get stuck | Each application has one recorded stage. The overview lists the ones that need action and says why |
| Documents go missing | Each stage has a document checklist, and cannot be recorded until a person verifies its documents |
| Customers keep calling | Staff copy an update built only from recorded facts, check it and send it themselves |

**Users.** The owner, office admin and application coordinator share the office workspace. Technicians get a phone
view of their own tasks, with the site address, notes and photos, and can see no other cases.

**Architecture.** One Next.js application with Supabase for the database, sign-in and private files. One codebase
suits a small product. Access rules and stage rules sit in the database, so no screen can bypass them. Stages,
limits and required documents are versioned data, because the scheme's rules changed several times this year.

**AI automation.** Gemini reads bills, identity proofs and bank proofs into structured values. Fixed rules, not the
model, then compare names, consumer numbers and dates. A person accepts or corrects every value. I built one AI
component and measured it, rather than several that I could not. If it fails, staff type the values and carry on.

**Evaluation.** 12 synthetic cases with answers fixed in advance, in 6 matched pairs: one of each pair by hand,
one with AI help, with review time included.

- AI alone: 144 of 144 values correct, 18 of 18 problems found, no false alarms, 5.8 seconds per case on average.
- Time saved: **[ADD AFTER CASE 12: average per pair, by hand and with AI help, and the range]**

The documents are synthetic English prints with simulated scans and photos, made by the same team, and I am the
only participant. The results describe this test, not real scans or an office's savings.

**What I assumed.** I interviewed no installer. I used MNRE, GERC and DISCOM documents and public installer
material. I assumed that one person looks after each application, that staff can learn the portal status from the
customer, and that seven days without progress deserves a warning.

**What I cut, and why.**

- National Portal connection: I found no authorised one, so staff record each status with evidence.
- Eligibility and subsidy amounts: a wrong promise costs an installer more than a missing feature.
- Automatic WhatsApp messages: they need business approval and consent. Copying takes seconds.
- Excel import, offline use and delay prediction: useful, but not needed to prove the workflow.

**What I would build next.** First, a week with a real office to test the assumptions and measure real scans. Then
a record of customer consent, Excel import for existing cases, Gujarati for the customer update and technician
view, a log of customer calls, and photos that upload once the signal returns.
