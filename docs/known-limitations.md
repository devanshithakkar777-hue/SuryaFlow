# Known limitations

State on 27 December 2026, for the redesigned version (`claude/redesign-integration`). Security risks are in [security.md](security.md).

## What has been checked, and what has not

| Checked on a local copy, with synthetic data | Not checked |
| --- | --- |
| 549 automated tests, type check, lint and build | This version on hosted Supabase and Render |
| The 16-step walkthrough and the browser test of all four roles | A physical phone, Safari, Firefox and a screen reader |
| The AI features, with a stand-in for Gemini | With real Gemini: document type suggestions, AI wording of messages, and the changed prompts of Ask SuryaFlow and the case summaries |

An earlier version runs as a practice copy on Render. There, all four roles signed in and Gemini read a document. The
real deployment has not been done. Nothing runs automatically on GitHub. The automatic accessibility scan covers every
page but finds only part of all problems. The test with 1,000 applications was run on the first version only.

## Government status

- SuryaFlow does not connect to the National Portal or any DISCOM system. Staff type every official status, so it
  is only as current as the last entry.
- It never decides eligibility or subsidy amounts.
- Scheme rules are a small set taken from official documents up to 26 December 2026. A rule change needs a new version.
- Loan limits start only when staff record the loan dates. The bank's own 15 days are shown as our target, because that rule binds the bank.

## AI and evaluation

- **Only document reading was measured properly:** once, on 12 synthetic cases with 32 documents. They are printed, in
  English and in a few simple layouts, and the scans and photos are simulated. Real bills, handwriting and Gujarati text are untested.
- The timed comparison had one participant, who directed the product. It covers reading, typing and checking only.
- The AI made no mistakes in the six assisted cases. Whether a person would notice one, and how long a correction
  takes, was not tested.
- The team that made the documents also wrote the answers and the checks. The model's confidence is not a measured probability.
- Document reading covers electricity bills, identity proofs and bank proofs. A person alone checks agreements,
  certificates and photos.
- Ask SuryaFlow had [one run](copilot.md) with real Gemini, **before its prompt changed**. It recognised 42 of 44 questions and
  showed 12 of 16 summaries. All 21 sentences shown matched the facts, as compared by Claude, not by an independent person.
  The question that tries to trick it got a failed call, so that is untested.
- **Not measured at all:** how often the suggested document type is right, the AI case summaries, and the AI wording of messages.
- Ask SuryaFlow answers 13 kinds of question. A question that matches no fixed phrase goes to Gemini as staff typed
  it, so a customer name in it is sent too. Names from the records are not sent for these answers.
- **Suggest the type** and **Read with AI** send the whole file to Google.
- Google may use free-tier content to improve its products, so use only synthetic documents and names. Real customers
  need a paid plan and a privacy review.
- AI use has daily limits per company and short limits per person. When one is reached, staff work without AI.

## Product

- SuryaFlow does not send messages. Staff copy them and record how they were sent, so "sent" is their word, not proof.
  Calls and visits are typed in by staff too.
- Hindi and Gujarati messages use fixed templates that Devanshi checked. AI wording and the escalation message are English only.
  In these two languages the wording check blocks guarantees and subsidy promises. The other checks, such as payment
  promises, know English phrases only, so staff must read each message.
- The consent record notes what a customer said, when and how. It is not legal advice, and it does not block a message.
- Notifications appear inside the app only. The blocked-task alert checks every 10 seconds, while the office has the
  app open. Follow-up reminders also appear only in the app.
- There is no Excel import, customer login or offline use. A technician needs a signal to save.
- Photos are not checked for location or content. Equipment serial numbers are typed in and not checked against any register.
- Closing an application cancels its unfinished tasks. Reopening it does not bring them back.
- Files never expire by themselves. An owner can remove a stored file with a reason, but not a verified document
  or stage evidence of an open application. The record and its history stay.
- An owner sets a new password for a colleague. There is no "forgot password" email, and an owner who forgets their own
  password needs another owner or Supabase.
- All customers and documents are synthetic. No installer has used the product.
