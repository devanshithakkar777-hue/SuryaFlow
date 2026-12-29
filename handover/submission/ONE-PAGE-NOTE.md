# SuryaFlow: one-page note

**Problem, broken down.** A Gujarat installer runs dozens of PM Surya Ghar files in Excel and WhatsApp. Three failures
follow: files get stuck, documents go missing, and customers keep calling. Underneath them: no single record of a
case, nobody named for the next step, documents checked by eye, and status that lives in someone's memory.

**Solution.** A web app for the office and a phone view for technicians, built on one application record.

| Bottleneck | What SuryaFlow does |
| --- | --- |
| Stuck files | Fixed rules flag cases, give the reason, and name the next step and person |
| Missing or wrong documents | A checklist per stage; a stage cannot be recorded until a person verifies its documents |
| Repeated calls | Staff review a message drafted from recorded facts, send it themselves and log the contact |
| Field follow-up | Tasks with checklists and photos, accepted or returned by the office |

**AI automation.** Gemini copies values from electricity bills, identity proofs and bank proofs. Code, not the model,
compares them with the application, and a person accepts or corrects every value. Gemini also suggests a document
type and words summaries and message drafts. It never sends a message, records a status or judges eligibility.

**Measured** (27 December 2026, synthetic documents, `gemini-3.5-flash-lite`):

| Per case, 6 matched pairs | By hand | With AI help |
| --- | --- | --- |
| Time (AI and review included) | 181.5 s | 28.5 s |
| Values correct | 67 of 72 | 72 of 72 |
| Problems found | 4 of 9, 1 false alarm | 9 of 9 |

153 seconds (84%) saved per case. Running alone, the AI read 144 of 144 values correctly on 12 cases. I was the only
participant and I directed the product, the documents are simple and printed, and the AI made no errors to catch.
Treat this as a direction, not proof. The other AI features are not measured.

**Assumptions.** No installer was interviewed; I used MNRE, GERC and DISCOM documents and public material. One
person owns each application, and staff learn official status from the portal or the customer.

**Cuts.** No portal integration (I found no authorised one). No eligibility or subsidy amounts, because a wrong
promise costs more than a missing feature. No automatic WhatsApp, Excel import, offline mode or delay prediction.

**Status.** A practice copy is hosted on free tiers and has had database timeouts. It is not production-ready.

**Next.** A week in a real office to test assumptions and measure real scans; fix database query cost; then Excel
import, offline photo upload and approved WhatsApp sending.
