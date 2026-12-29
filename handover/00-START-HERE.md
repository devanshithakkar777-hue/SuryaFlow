# SuryaFlow: start here

SuryaFlow helps a rooftop solar installer run PM Surya Ghar applications: which files are stuck and why, which
documents are missing or wrong, what the field team must do, and what can safely be told to a customer. It does not
connect to any government system.

| | |
| --- | --- |
| Web application (practice copy, synthetic data) | https://suryaflow.onrender.com |
| Repository | https://github.com/devanshithakkar777-hue/SuryaFlow (private; access must be granted) |
| Web submission branch | `claude/project-thread-ycu371`, application code `8ccbe52` |
| Desktop branch (unmerged) | `claude/project-thread-412nd3`, `b0c7345` |
| Windows installer | `SuryaFlow-Setup.exe`, see [release manifest](release/RELEASE-MANIFEST.md) |
| Demo accounts | Four roles; the password is sent separately |
| Contact | `<name, email, phone>` |

## Review in this order

1. [One-page note](submission/ONE-PAGE-NOTE.md)
2. [Demo script](14-DEMO-SCRIPT.md)
3. [AI automation and evaluation](08-AI-AUTOMATION-AND-EVALUATION.md)
4. [Testing and quality](09-TESTING-AND-QUALITY-REPORT.md) and [known limitations](12-KNOWN-LIMITATIONS.md)
5. [Architecture](04-ARCHITECTURE.md)

## Know before you open it

- The free hosted database has cancelled slow page queries ("This page could not be loaded"). Settings and a request
  limit were added; Monitoring has not been confirmed to load since. A free server also sleeps when idle.
- The desktop app needs a server key that is **not** shipped. Reviewers should use the web address.
- Use synthetic documents only. Free-tier Gemini may use content to improve Google's products.

## All documents

[Summary](01-EXECUTIVE-SUMMARY.md) · [Assignment](02-ASSIGNMENT-SUBMISSION.md) · [Features](03-FEATURE-INVENTORY.md) ·
[Architecture](04-ARCHITECTURE.md) · [Setup](05-INSTALLATION-AND-SETUP.md) · [User guide](06-USER-GUIDE.md) ·
[Administration](07-ADMINISTRATION-GUIDE.md) · [AI](08-AI-AUTOMATION-AND-EVALUATION.md) ·
[Testing](09-TESTING-AND-QUALITY-REPORT.md) · [Security](10-SECURITY-AND-PRIVACY.md) ·
[Deployment](11-DEPLOYMENT-AND-MAINTENANCE.md) · [Limitations](12-KNOWN-LIMITATIONS.md) · [Roadmap](13-ROADMAP.md) ·
[Demo](14-DEMO-SCRIPT.md) · [Method](15-DEVELOPMENT-METHODOLOGY.md) · [Checklist](16-FINAL-DELIVERY-CHECKLIST.md) ·
[Evidence](evidence/README.md)
