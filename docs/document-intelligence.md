# Document intelligence

Purpose: reduce the manual work of typing and cross-checking customer documents before an application.
It prepares a file for a person to review. It never decides eligibility, subsidy or approval.

## Flow

1. Staff upload an electricity bill, identity proof or bank proof. The server checks and stores the file.
2. A server route sends that one file to Gemini, which only transcribes it.
3. Zod validates the answer. An invalid answer is retried once and never saved as a result.
4. TypeScript rules compare the documents with each other and with the application. No model is involved.
5. A person accepts, corrects or rejects each value, and confirms or dismisses each problem. A correction runs
   the rules again.
6. Only a person can mark a document verified. The database refuses while a value is unreviewed or a serious
   problem has not been dismissed with a reason.

Reading a photographed bill needs a model. Deciding whether two consumer numbers match does not. Fixed rules
can be tested, cost nothing to run and give the same answer every time.

## Extraction schema

`src/modules/document-intelligence/extraction-contract.ts` is the source.

| Document | Values |
| --- | --- |
| Electricity bill | name, consumer number, service address, electricity company, sanctioned load, bill date |
| Identity proof | name, type of ID, last 4 digits of the number, address |
| Bank proof | account holder, last 4 digits of the account, IFSC, bank |

Each value comes with the quoted text it was read from, the page, and high, medium or low confidence. A value
that is not visible is `null`. The answer also names the kind of document and how legible it is.

- Only the last four digits of identity and account numbers are kept. The model is told to return only those,
  and code masks longer numbers again before saving. The uploaded file itself still shows the full number.
- The model's confidence is not a measured probability. It is one reason to mark a value for a closer look.
  Code adds two more: an unusual format, and quoted text that does not contain the value.
- The identity proof is our own requirement. Bank proof and the consumer number come from the scheme (PMSG-011).

## Rules

| Problem | Level |
| --- | --- |
| Document not uploaded, wrong kind, or unreadable | Serious |
| Name belongs to someone else or is spelled differently | Serious |
| Consumer number differs from the application | Serious |
| Value missing, or invalid format (IFSC, date) | Check |
| Electricity company or PIN code differs from the application | Check |
| Name is a short form | Note |
| Bill older than 90 days (our own target, not an official rule) | Note |

Names are compared without titles, word order, or the endings bhai and ben. A document that was not uploaded has
no row to attach a finding to, so the application checklist shows it.

## Prompt

`prompt.ts` holds it, with a version saved on every run. One document per call, so values cannot leak between
documents. The model is not told the expected values, because that would invite it to agree. Text inside a
document is treated as content, never as instructions. The answer format is generated from the Zod schema.

## When something fails

Files must be PDF, JPEG, PNG or WebP, up to 8 MB, judged by content and not by name.

| Failure | What happens |
| --- | --- |
| No key, rejected key, or refused file | A clear message. Values can be typed by hand |
| Busy, unreachable | Two more tries, then a message and a button to retry |
| Longer than 60 seconds | Stops, with the same choices |
| Unusable answer | One more try, then the same choices |
| Server restarts while reading | The stuck run is closed when someone retries after two minutes |

## Interfaces

| What | Where |
| --- | --- |
| Tables used | `documents`, `extraction_runs`, `extracted_fields`, `findings`, `benchmark_trials`. No new tables or columns |
| Migration | `20261226001000_document_review.sql`: functions and two unique indexes |
| Upload | `POST /api/applications/[applicationId]/documents`, or the `DocumentUpload` component |
| Read with AI | `POST /api/documents/[documentId]/extract` |
| Check again | `refreshFindings(applicationId)` in `service.ts`, after editing a customer or application |
| Review page | `/applications/[applicationId]/documents` |
| Environment | `GEMINI_API_KEY`, optional `GEMINI_MODEL` |
| Another provider | Implement `DocumentModel` in `model.ts` and choose it in `configured-model.ts` |

## Evaluation

How to run it, and the results table: [benchmark.md](benchmark.md).

**Data.** 12 synthetic cases in 6 matched pairs. The two cases in a pair have the same kind of problem and image
quality but different people. Expected answers are written by hand in `benchmark/cases.ts`, before any model
reads the documents.

**AI alone.** `npm run eval:extraction` runs every document through the product's extraction and rules, with no
person. It writes a JSON file with accuracy, precision, recall, false positives and negatives, failed readings,
time, tokens and cost. A document that could not be read counts as wrong.

**By hand compared with AI help.** The AI Evaluation page times both methods with the same form and checklist.
By hand, the form starts empty. With AI help, the clock covers the AI call and the person's review. Each pair is
done once by each method, no case repeats within a round, and both methods have the same average position. The page
records manual, AI and review time, time saved per pair, accuracy, corrections, order and familiarity.

**Limits.**

- A small matched-pair test: directional, not a statistically conclusive production study.
- Synthetic documents in English, simpler than many real ones.
- 12 cases, and probably one participant who built the product.
- Matched pairs are similar, not identical.
- The same team wrote the cases, the answers and the rules.
- A missing document is found by a fixed rule, not by the AI.
- The result describes this test, not installer productivity in general.

## Document workspace

- `/documents` lists documents from the `document_list` view. What the software did (processing) and what a person
  decided (review) are separate columns.
- The review page shows three things apart: what the AI read, how fixed rules compare it with the application, and
  the person's decision. Nothing verifies a document except a person.
- The model's own confidence is not calibrated, so it is never shown as a score. It only marks a value "Needs review".
- A reading that has run for 2 minutes counts as failed. Values can then be typed by hand or read again.
- An incomplete file is refused at upload. Other damage is only noticed when the AI service refuses the file.
- Logs hold the run id, an error code and the error's name, never document contents.
- The history of a document comes from the append-only audit log, the readings and the reviewed values.

## AI history

`ai_history` shows every AI call in daily work, on **AI Evaluation > AI activity**. Document readings come from
`extraction_runs`. Other features call `recordAiRun()` after each call and `recordAiOutcome()` when a person decides.
Prompts, questions, answers and personal data are not stored.

## Limits for AI use

`ai_limits` holds how often a workspace may use each kind of AI: document readings, type suggestions, questions and
summaries, per day (India time) and per five minutes. `claim_ai_use` counts in the database before a model is called, so a
restart or a second server does not reset it. At the limit, the page says so and the values can still be typed by hand.
A second reading of the same document within 10 seconds of a finished one is refused, and the page shows the existing values.

## Suggested document type

Office staff can press "Suggest the type" after choosing a file. This is a separate request with its own prompt version
(`type-suggestion.ts`), so the evaluated reading is unchanged. The answer is one of the known types or "unsure"; a low
confidence counts as unsure. It never changes the choice: a person presses "Use this type" or picks another one. The AI
history records whether the suggestion was used. Its accuracy has not been measured.

## Removing a stored file

Only an owner can delete a stored file, with a reason. The record, the values, the decisions and the reason stay. A document
that waits for review becomes rejected. A verified document, or one used as evidence for a stage, cannot lose its file while
the application is open or on hold. If the storage fails half way, the page offers "Finish removing". A removed file cannot
be restored.
