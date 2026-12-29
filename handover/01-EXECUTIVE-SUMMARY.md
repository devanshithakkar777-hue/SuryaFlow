# Executive summary

**The problem.** An installer handles subsidy files for dozens of homeowners. Excel holds rows, not work: it does not
say who acts next, or that a bank proof never arrived. WhatsApp holds the documents and promises, but they cannot be
searched as one case. Files stall unnoticed and customers call to ask.

**The product.** One record per application, with its stage, documents, tasks, messages and history. Owners,
coordinators and office administrators work in a web workspace; technicians get a phone view of their own visits.

**Core workflow.** Add the customer and application → collect and check documents → record each stage with evidence →
assign site work → follow what needs attention → message the customer.

**Why it helps.** The morning question, "which files need me and why", is answered by fixed rules. A wrong consumer
number is caught before it reaches a portal. Customer updates start from recorded facts.

**Role of AI.** It reads documents and drafts wording. Rules compare, people decide. Without AI the app still works.

**Measured.** On 12 synthetic cases, checking with AI help took 28.5 s per case against 181.5 s by hand (84% less),
with 72 of 72 values correct against 67 of 72. One participant, who directed the product; not a customer result.

**Status.** Built and tested on a local copy (550 automated tests, browser walkthroughs). A practice copy is hosted
and has had database timeouts. No installer has used it.

**For commercial use** it needs: a pilot with real documents, paid database and AI plans, a privacy and consent
review, retention and erasure rules, backups and monitoring, and code signing if the desktop app is shipped.
