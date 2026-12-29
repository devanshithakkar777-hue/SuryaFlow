# Checks only the developer can do (about 15 minutes)

| # | Step | Pass when |
| --- | --- | --- |
| 1 | Render → `suryaflow` → **Events**: read the live commit. If older than `8ccbe52`, **Manual Deploy → Deploy latest commit** | Live on `8ccbe52` or later |
| 2 | Sign in as coordinator; open Overview, Applications, one application, its documents, Monitoring, Ask SuryaFlow, AI Evaluation | Every page loads, twice |
| 3 | Upload `docs/demo/synthetic-agreement-1.pdf` only if you accept one new record; for AI, choose **Read with AI** on an existing synthetic bill | Values appear (hosted AI verified) |
| 4 | Sign in as `field@demo.suryaflow.test`, on a phone if possible | Only own tasks show |
| 5 | Sign out | Sign-in page returns |

Record the result of each. If a page fails: screenshot the Render log, or set the branch to
`claude/project-thread-9zs1nq` and deploy, then repeat step 2 and say in the message that the older version is hosted.
