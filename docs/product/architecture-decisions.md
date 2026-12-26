# Architecture decisions for the expansion

The approved record is [docs/decisions.md](../decisions.md) (ADR-001 to ADR-022). It is not repeated or changed
here. This file lists which of those decisions limit the expansion, and the new choices the roadmap needs.

**Nothing below marked "Proposed" is approved.** An entry moves to `docs/decisions.md` only when Devanshi accepts it.

## Existing decisions that limit the expansion

| Decision | Limits |
| --- | --- |
| ADR-002 No portal integration | Phases 5, 9 and 12: official status is always recorded by staff, with a source |
| ADR-004 Model extracts, code compares, a person decides | Phases 6 and 12: no AI value becomes final on its own |
| ADR-006 Fixed rules, no predictive model | Phases 3 and 11: attention reasons stay explainable |
| ADR-008 One Next.js application | All: no separate service or queue |
| ADR-011 Template status message | Phase 9: AI-written replies need this decision changed first |
| ADR-016 Append-only history | Phases 4 and 9: corrections are new entries |
| ADR-017 Technicians see assigned work only | Phases 3, 7 and 10 |
| ADR-018 No eligibility decisions or subsidy amounts | Every phase |
| ADR-013 Hide navigation until a page works (proposed) | Phase 2: no entry for an AI workspace or analytics yet |

## Standing rules set by Devanshi, 27 December 2026

- Work happens on a branch per phase. Merging to `main` and deploying need explicit approval. Phase branches may be pushed for review.
- Applied migrations are never edited. Destructive database operations need approval first.
- Benchmark records are preserved.

## New decisions the roadmap needs

| ID | Question | Proposal | Alternatives | Why, and what it costs | Status |
| --- | --- | --- | --- | --- | --- |
| PD-01 | Should an installation be its own record? | Keep it on the application and show installation facts from existing data | Separate `installations` table | Stages, evidence and checks all refer to the application. A split means moving live data and rewriting `record_stage()`. The cost: one site with two subsidy applications repeats its address | Proposed |
| PD-02 | Where do dashboard figures come from? | Calculated from the records on each load, with each definition written beside its query | Stored counters | A count can never disagree with its list. Must be measured if an installer has thousands of live cases | Proposed |
| PD-03 | What is a notification? | First a list calculated from attention reasons and activity; stored read state only if people need it | A notification row per event | No second copy of the truth. The cost: no "unread" at first | Proposed |
| PD-04 | How is customer contact recorded? | Append-only log typed by staff, with an optional follow-up date | Edit in place; automatic sending | Matches the other histories. Staff must type it | Proposed |
| PD-05 | Who owns the rules for "next step"? | One tested function used by the overview, the customer page and the application page | Each page works it out | Three screens cannot disagree. Needs agreement between phases that run in parallel | Proposed |
| PD-06 | Do new screens need new packages? | Use the existing shadcn, Radix and lucide components | Table, chart or state libraries | Less to explain and maintain. Sorting and filters stay in the address and on the server | Proposed |
| PD-07 | In which order do the phases ship? | Deployment and submission documents straight after Phase 1 and the timed cases | Strict number order | They are required deliverables. Later phases then redeploy | Proposed |
| PD-08 | How are browser workflows protected? | One committed Playwright test of the demo path | Many screen tests; none | Protects the path that will be shown. Adds one development dependency | Proposed |

## When to stop and ask

A phase stops and asks Devanshi before it: separates installations from applications, changes sign-in, adds a paid
service, lets AI write to a customer, removes a feature, or runs anything destructive on a database.
