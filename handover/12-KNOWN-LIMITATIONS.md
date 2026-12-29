# Known limitations

Detail: [docs/known-limitations.md](../docs/known-limitations.md).

## Before external production use
- Hosted database performance is not verified: queries timed out on the free plan, and the fix is unconfirmed.
- Current hosted AI reading is not verified.
- AI accuracy on real documents, Gujarati text and handwriting is unknown.
- No production backup or monitoring.
- Retention and erasure are incomplete; a consent record is not a legal agreement.
- Free Gemini may use submitted content; a privacy and legal review and a paid plan are needed.
- The desktop experiment needs the database secret key, so it cannot be distributed.

## Before broad rollout
- Real phone, other browsers, screen reader and accessibility checks.
- No password-reset email; notifications appear inside the app only.
- No CI/CD pipeline.
- Page queries are expensive to plan and need optimisation.

## Future scope (none of this exists)
Excel import, customer portal, sending messages, payment tracking, government or DISCOM integration, forecasting,
offline use.
