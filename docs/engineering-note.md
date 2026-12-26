# SuryaFlow: engineering note

> Draft. The results section needs the real benchmark numbers before this is submitted.

**How I broke the problem down.** The brief names three problems: files get stuck, documents go missing and
customers keep calling. Each one is a question the office cannot answer quickly today, so each became a feature.

| Problem | What SuryaFlow does |
| --- | --- |
| Files get stuck | Every application has one recorded stage. The overview lists the ones that need action and says why: a limit is near, a task is overdue, a document is missing or nothing has moved |
| Documents go missing | Each stage has a document checklist. A stage cannot be recorded until its documents are verified |
| Customers keep calling | Staff copy an update written only from recorded facts, check it and send it themselves |

The field team gets a phone view with their own tasks, the site address, notes and photos.

**Where AI helps, and where it does not.** Gemini reads bills, identity proofs and bank proofs into structured
values. Fixed rules, not the model, then compare names, consumer numbers and dates. A person accepts or corrects
each value before a document counts as verified. If the model is unavailable, staff type the values and work goes on.

**Results.** _To be added from `benchmark/results`: time by hand and with AI for matched cases, including review
time, and the accuracy of values and problems found._ The test uses 12 synthetic cases and one participant who
built the product, so it describes this test and not installers in general.

**What I assumed.** I did not interview an installer. I used MNRE, GERC and DISCOM documents and public installer
material. I assumed that a small office has one person looking after each application, that staff can see the
customer's portal status or ask for it, and that seven days without progress is worth a warning. The office can
question each of these, so stages, documents and limits are data and not code.

**What I cut, and why.**

- National Portal connection: there is no authorised one, so staff record each official status with evidence.
- Eligibility and subsidy amounts: a wrong promise costs the installer more than a missing feature.
- Automatic WhatsApp messages: they need business approval and consent. Copying takes seconds.
- Excel import, offline use and delay prediction: useful later, but not needed to prove the workflow.

**What I would build next.** Time with a real office first, to test the assumptions above. Then Excel import so that
a team can start with its existing cases, Gujarati for the customer update and the technician view, WhatsApp
sending with consent, and offline photos for sites with poor signal.
