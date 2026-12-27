# Defect register

Known faults, with how to see each one and what proves the repair. A missing feature is not a fault; those are in the
[master checklist](SURYAFLOW_MASTER_CHECKLIST.md). Security risks without a fault are in [security.md](security.md).
Only the audit thread edits this file. Other threads send new faults to it.

**State on 27 December 2026:** 1 open, only in the smaller release, and 22 fixed locally. No repair is confirmed on
the hosted app yet.

| Severity | Meaning |
| --- | --- |
| P0 | Data loss, a leak, or the core workflow stops |
| P1 | A wrong result, or a user is blocked |
| P2 | Confusing or slow, with a way around it |
| P3 | Small |

## Open

| ID | Severity | Fault | Features | How to see it | Next step |
| --- | --- | --- | --- | --- | --- |
| D-03 | P1, smaller release only | Each save reloads the document preview and can interrupt typing | F09 in `3b3422a` | Edit a value beside the preview, save, go on typing | Fixed in the full version as D-13. The smaller release stays unchanged as a fallback |

## Fixed

"Proof" names the test that would fail if the fault came back.

| ID | Severity | Fault | Features | How it showed | Repair | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| D-01 | P2 | Choosing **Read with AI** in the instant an automatic reading ends read the document twice | F02, F13 | Upload a document, then press the button exactly as the reading ends | `66cee75`, migration `20261228050000` | `document-safety` |
| D-02 | P2 | The limit on questions and case summaries was kept in memory, so a restart cleared it | K14, P23 | Use up the limit, restart the server, ask again | `66cee75`, migration `20261228050000` | `document-safety`, `copilot` |
| D-04 | P1 | A blocked field task did not alert the office | G09, G10, J06 | Technician blocks a visit; the office sees nothing until it opens the task | `88ac9ed` | `operational-correctness`, `notifications` |
| D-05 | P1 | A verified document still counted after it stopped matching the application | D08, E12, J07 | Verify a bill, change the consumer number, record the next stage | `88ac9ed` | `operational-correctness` |
| D-06 | P1 | A wrong verification could not be reversed | E09, E11 | Verify the wrong file; no action takes it back | `88ac9ed` | `operational-correctness` |
| D-07 | P1 | "Closed by authority" needed no proof | D17, M08 | Close a case that way without a file | `88ac9ed` | `operational-correctness` |
| D-08 | P1 | Closing an application left its tasks open | D17, G15 | Withdraw a case; the technician still has the visit | `88ac9ed` | `operational-correctness` |
| D-09 | P1 | A member could register a file path in another installer's folder. It needed three random ids that the app never shows | A09, E03, P11 | Send a changed path to the upload function | `88ac9ed` | `operational-correctness`, `safe-output` |
| D-10 | P1 | A failed AI reading wrote the provider's whole request and reply to the log | F13, P12 | Make a reading fail and read the server log | See [security.md](security.md) | `safe-output` |
| D-11 | P2 | Page scripts could read the session cookie, and it was not limited to HTTPS | A10 | Read `document.cookie` on a signed-in page | See [security.md](security.md) | `session-security` |
| D-12 | P1 | Finished work could not be accepted after its application was closed | G12 | Technician completes, office closes the case, then tries to accept | `ffa4486`, migration `20261227140000` | `field-work` |
| D-13 | P2 | The document preview reloaded on each save and could take the keyboard | F09 | As D-03, on the full version | `662a3e6` | None. Checked in a browser |
| D-14 | P1 | "Coming up" on the Overview missed visits without a due date | B06 | Plan a visit with a day but no due date | `2a7a7a9`. The practice app at `0962e7c` still has the fault | `overview` |
| D-15 | P2 | The technician's Finish button needed a second tap when a photo loaded after the answers were filled in | G17, H09, H13 | Fill in the answers, let a photo finish loading, press Finish once | `2f502f9` | Smoke step 8. It failed in 3 of 4 runs before the repair and passed twice after it |
| D-16 | P3 | Two elements on the application page had the id `status`, so a label could point to the wrong one | D06, O23 | Look for the id `status` in the page | `df450fd` | None |
| D-17 | P3 | Two sections on the customer page had the id `contact`, so a section link could go to the wrong one | C03, O23 | Look for the id `contact` in the page | `2f502f9` | None |
| D-18 | P1 | Saving a form without a connection showed the error screen, and the typed text was lost (Q-1) | C01, O21, P14 | Open **Add customer**, type, cut the connection, save | `96ca57c`, merged in `a9b17f1` | `form-text`, and 40 forms in a browser |
| D-19 | P2 | Documents counted those of closed applications, so its figure differed from the Overview and Analytics (Q-2) | B03, L05 | Close an application with an unread document, compare the three pages | `96ca57c`, merged in `a9b17f1` | `document-counts` |
| D-20 | P3 | The header said "1 blocked" for tasks while Monitoring counted applications (Q-3) | G10 | Block one task on a case with other reasons, compare both figures | `96ca57c`, merged in `a9b17f1` | None. Checked in a browser |
| D-21 | P3 | Counts on tabs had three styles, and the first repair was too faint in the dark theme (Q-4) | O01, O22 | Compare the tabs of Customers, Documents and Tasks | `96ca57c`, merged in `a9b17f1` | None. Page check |
| D-22 | P3 | The Overview was 7,650 px and Monitoring 9,300 px long on a phone (Q-5) | O24, J07 | Open both at 390 px | `96ca57c`, merged in `a9b17f1`. Now 3,900 and 6,200 px | None. Measured in a browser |
| D-23 | P3 | "Case" and "application" were mixed, filters wrapped badly, and some links were small on a phone (Q-6) | O01, O24 | Open the lists at 390 px | `96ca57c`, merged in `a9b17f1` | None. Page check |

## Adding a fault

Give it the next number, a severity, the feature IDs, the steps to see it, and the version. Move it to Fixed only with
the commit and the test that proves it. If no test can prove it, say how it was checked.
