# Known limitations

Checked on 27 December 2026 against the release 1 candidate, `ef18eae`: `main` at `83ffc4d`, the approved
workflow fixes (Phase 1) and the security fixes. Security risks are in [security.md](security.md).

## Government status

- SuryaFlow does not connect to the National Portal or any DISCOM system. Staff type every official status, so it
  is only as current as the last entry.
- It never decides eligibility or subsidy amounts.
- Scheme rules are a small set taken from official documents up to 26 December 2026. A rule change needs a new version.
- Loan cases show no official installation limit, because the date of loan disbursement is not recorded.

## AI and evaluation

- It reads three document types: electricity bill, identity proof and bank proof. Agreements, certificates and
  photos are checked by a person only.
- Accuracy was measured once, on 12 synthetic cases with 32 documents. They are printed, in English and in a few
  simple layouts, and the scans and photos are simulated. Real bills, handwriting and Gujarati text are untested.
- The timed comparison has one participant, who helped build the product. It is directional, not conclusive.
- The team that made the documents also wrote the answers and the checks.
- A person must review every value. The model's confidence is not a measured probability.
- Google may use free-tier content to improve its products, so only synthetic documents may be uploaded. Real
  customers need a paid plan and a privacy review.
- There is no limit on how many AI readings one company can run.

## Product

- Messages are not sent. Staff copy the update, in English only, into WhatsApp or SMS. Calls are not logged.
- Customer consent is not recorded yet. It is needed before real customer data is used.
- There are no email, SMS or push notifications. The blocked-task alert checks every 10 seconds, only while the
  office has the app open. It is paused on AI Evaluation so that it cannot disturb a timed case.
- Closing an application cancels its unfinished tasks. Reopening it does not bring them back.
- There is no Excel import, customer login or offline use. A technician needs a signal to save.
- Photos are not checked for location or content.
- A forgotten password or a wrong role is fixed in Supabase, not in the app.
- The seven-day "no progress" limit is stored for each company, but there is no screen to change it.
- Uploaded files have no automatic expiry or deletion.

## Testing and deployment

- All customers and documents are synthetic. No installer has used the product.
- Tests cover the rules, access and AI pipeline. The browser test, `npm run test:smoke`, is for local use
  only, and nothing runs automatically on GitHub.
- The app has not been deployed. Its Render build and start commands work locally, but `render.yaml` itself is untested.
- The free Render plan sleeps when idle, so the first page can take about a minute.
- Not tested: a physical phone, a screen reader, or thousands of applications.
