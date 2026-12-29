# SuryaFlow

*AI-assisted operations for PM Surya Ghar subsidy management*

## Problem
A Gujarat installer tracks dozens of homeowners' subsidy applications in Excel and WhatsApp. Documents go missing,
values are retyped and compared by eye, nobody is clearly named for the next step, follow-ups slip and customers call.

## How I broke it down
Around the life of one application, not a generic CRM: intake → documents collected and verified → stage tracking →
who does what, office and field → what is stuck or near a deadline → what to tell the customer → what the owner sees.

## What I built
One workspace per application with role-based access; document checklists with AI reading, rule-based mismatch checks
and human verification; a monitoring list giving reason, next step and person; a technician phone view; customer
message drafts that staff send themselves; plain-language questions answered from records; an evaluation page.

## AI automation and measured result
Gemini copies values from bills, identity and bank proofs. Fixed rules, not AI, compare them; a person approves. In a
controlled synthetic test, AI-assisted checking took **28.5 s per case against 181.5 s by hand, 84.3% less, including
human review**, with 72/72 values right against 67/72. I timed 6 matched pairs myself, having directed the product, so
this is a direction, not proof. Accuracy on real documents is untested.

## Assumptions
- One installer's office, working in Gujarat.
- Staff read official status from the portal and record it; there is no government or DISCOM connection.
- A person verifies every document.
- Users have internet. Data here is synthetic.
- Free hosting is enough to evaluate a prototype, not to run a business.
- No installer was interviewed; I worked from official documents and public material.

## What I cut, and why
I put the daily core, verification, an audit trail, measurable automation and staff coordination ahead of breadth.
**Portal automation:** I found no authorised route. **Eligibility and subsidy amounts:** a wrong promise costs more than
a missing feature. **Customer portal, payments, automatic messaging, offline use:** not needed to prove the workflow.
**Real customer data and production infrastructure:** they need legal review and paid services first.

**Not finished:** the free hosted database has timed out on some pages, and I have not confirmed the fix on every page.

## What I would build next
1. **Reliability:** fix database performance; backups, monitoring, CI; privacy and retention review; test the AI on
   real Gujarati documents.
2. **Installer workflow:** Excel import, controlled customer messaging, a status page, and a check of what official
   integration is possible.
3. **Operations intelligence:** capacity planning, delay forecasting, multiple branches, more automation where measured
   data justifies it.
