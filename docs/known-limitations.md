# Known limitations

Checked on 27 December 2026 against the full version. Security risks are in [security.md](security.md).

## Government status

- SuryaFlow does not connect to the National Portal or any DISCOM system. Staff type every official status, so it
  is only as current as the last entry.
- It never decides eligibility or subsidy amounts.
- Scheme rules are a small set taken from official documents up to 26 December 2026. A rule change needs a new version.
- Loan cases show no official installation limit, because the date of loan disbursement is not recorded.

## AI and evaluation

- Ask SuryaFlow had [one run](copilot.md) with real Gemini, on synthetic cases by the same author. It recognised 42 of 44 questions;
  the other 2 were failed calls. It showed 12 of 16 summaries: 2 calls failed and the checks stopped 2. All 21 sentences
  shown matched the facts, as compared by Claude, not by an independent person.
- The question that tries to trick Ask SuryaFlow got a failed call in that run, so this is untested with real Gemini.
- **The AI case summaries on the monitoring page are not measured.** Both features show their facts without AI wording
  if Gemini fails.
- Document reading covers electricity bills, identity proofs and bank proofs. A person alone checks agreements,
  certificates and photos.
- Accuracy was measured once, on 12 synthetic cases with 32 documents. They are printed, in English and in a few
  simple layouts, and the scans and photos are simulated. Real bills, handwriting and Gujarati text are untested.
- The timed comparison had one participant, who directed the product. It covers reading, typing and checking only.
- The AI made no mistakes in the six assisted cases. Whether a person would notice one, and how long a correction
  takes, was not tested.
- The team that made the documents also wrote the answers and the checks.
- The model's confidence is not a measured probability.
- Ask SuryaFlow answers nine kinds of question. A question that matches no fixed phrase goes to Gemini as staff typed
  it, so a customer name in it is sent too. Names from the records are not sent for these answers.
- Google may use free-tier content to improve its products, so use only synthetic documents and names. Real customers
  need a paid plan and a privacy review.
- Choosing **Read with AI** in the instant an automatic reading ends reads the document twice. The second reading
  replaces the first on screen, and both stay in the AI history.
- There is no limit on document readings. Questions and case summaries have a limit per person, which a restart clears.

## Product

- SuryaFlow does not send messages. Staff copy them and record how they were sent, so "sent" is their word, not proof.
- Hindi and Gujarati messages use fixed templates that Devanshi checked. Text that staff add is not translated.
  In these two languages the wording check blocks guarantees and subsidy promises. The other checks, such as payment
  promises, know English phrases only, so staff must read each message.
- Notifications appear inside the app only. The blocked-task alert checks every 10 seconds, while the office has the
  app open.
- Customer consent is not recorded yet. It is needed before real customer data is used.
- There is no Excel import, customer login or offline use. A technician needs a signal to save.
- Photos are not checked for location or content.
- Closing an application cancels its unfinished tasks. Reopening it does not bring them back.
- A forgotten password or a wrong role is fixed in Supabase, not in the app.
- Uploaded files have no automatic expiry or deletion.

## Testing and deployment

- All customers and documents are synthetic. No installer has used the product.
- Tests and the browser check run on a developer's computer. Nothing runs automatically on GitHub.
- A practice copy runs on Render with synthetic data. The real deployment has not been done. [release-report.md](release-report.md) lists what was checked.
- The free Render plan sleeps when idle, so the first page can take about a minute.
- The accessibility scan and the test with 1,000 applications were run on the first version only, not on the new screens.
- Not tested: a physical phone or a screen reader.
