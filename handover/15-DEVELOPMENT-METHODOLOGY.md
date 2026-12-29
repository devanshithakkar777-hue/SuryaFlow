# Development methodology and AI disclosure

Claude (Anthropic) wrote most of the code and documents, directed by the developer, who set the scope, chose the
stack, rejected designs, ran the database and deployment steps, tested on their computer and performed the timed
benchmark. The split, and a dated index of conversations, is in [docs/ai-collaboration.md](../docs/ai-collaboration.md);
**the developer must confirm it before sending.**

| Phase | What happened |
| --- | --- |
| Analysis | Desk research on scheme and regulator documents; no interviews |
| Requirements | The brief broken into stuck files, missing documents and calls |
| Architecture | One application, database-enforced rules; [decisions](../docs/decisions.md) |
| Implementation | Iterative, later in parallel branches merged by one owner |
| Review | Read-only audit, feature register, redesign after developer feedback |
| Testing | Automated tests, scripted browser runs, developer's manual checks |
| Deployment | Render and Supabase practice copy |
| Packaging | Electron wrapper on a separate branch |

Gemini is the AI inside the product. Automated checks were run by the AI assistant; they are not an independent review.
