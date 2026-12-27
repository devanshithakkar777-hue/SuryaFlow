# Demo script: one case, about 9 minutes

Rehearsed twice in a row, with a reset between, on 27 December 2026. This was a local copy of the full version
(`7591ede`) with fresh demo data and a stand-in for Gemini. A script did the clicking, so the times are estimates.
Before the call, do it once yourself with the real key and a clock.

## The day before

1. In the rehearsal folder only, run `npm run seed:demo`, then `npm run seed:documents`.
   **Never reset or seed the real project. It holds the timed results.** [Deployment](deployment.md) explains the two.
2. Do the full demo once, then follow **Reset** below.
3. In **Settings > Team**, check that all four demo accounts are active.

## Ten minutes before

- Open the app, because the free server sleeps when idle.
- Window 1: sign in as `coordinator@demo.suryaflow.test`.
- Window 2, private and phone-sized: sign in as `field@demo.suryaflow.test`.
- Check that Varsha Kanubhai Modi has one open application, with bank proof "Missing" and two documents "To review".
- Do not share a screen that shows passwords or `.env.local`.

## The records

| Record | Role in the story |
| --- | --- |
| Varsha Kanubhai Modi, Surat, DGVCL | The main case. The bill shows consumer number 20387169425 and the application has 20387164925. The bank proof is missing |
| Jignesh Harilal Parmar | Backup. The bank account belongs to someone else |
| Esha Demo Trivedi | A stuck file: an official limit is near and a task is overdue |

## The walkthrough

| Time | Do | Say |
| --- | --- | --- |
| 0:00 | **Overview** | "A small installer has dozens of files in Excel and WhatsApp. This page answers: which files need me today, why, and what do I do next?" Point at Esha. "Fixed rules find these, not AI." |
| 1:00 | Search **Varsha** and open the application that is not marked **Withdrawn** | "Stage, documents, tasks, messages and history on one page. Staff record the stage. We do not read the government portal." Point at the missing bank proof |
| 1:45 | **Review documents**, then **Electricity bill**, then **Read with AI** | "Gemini only copies what is printed. It is not told what we expect, and it does not judge." |
| 2:30 | Point at the problem | "Two digits are swapped. A fixed rule found it, not the AI. An error like this can stall an application." Show that **Mark as verified** is disabled |
| 3:15 | Go back to the application. Point at **Next action** and the new task "Resolve the problem on the Electricity bill" | "Nobody had to create that task." |
| 3:30 | **Edit details**, change the consumer number to `20387169425`, save | "The person decides which side is wrong. Here it was our typing." |
| 4:00 | Return to the bill. The problem is gone. **Accept values**, then **Mark as verified** | "The check ran again by itself. The history shows who did what." |
| 4:45 | On the application, **Add a task**: "Photograph the electricity meter", Demo Technician, finish by tomorrow. Then open **Overview** | "Now the field team." |
| 5:15 | Window 2: reload and open the task. **I cannot do this now**, "Customer is away", "House locked. Customer is back on Tuesday.", **Report to office** | "Technicians see only their own tasks and those sites. The database enforces that." |
| 6:00 | Window 1: wait up to 10 seconds for the **Task blocked** notice, then **Open the application** | "The office knows without a phone call." |
| 6:30 | **Write a message**. Read it, tick the confirmation, **Save as reviewed**, **Copy message** | "It asks for the bank proof and promises no dates or money. Staff read it and send it themselves." |
| 7:15 | **Ask SuryaFlow**, then "Which applications need attention today?" | "Code picks the facts and links them. Gemini only words the summary. In one small test, 12 of 16 summaries were shown and the rest fell back to the plain facts." |
| 7:45 | **AI Evaluation** | "This is the main test: 181 seconds by hand, 28 with AI help and review. One person, 12 synthetic cases, so it is a direction, not proof." |

Optional: sign in as `owner@demo.suryaflow.test` to show **Analytics**, which only owners can open. This was not part of the rehearsal.

## If something fails

| Problem | Do this |
| --- | --- |
| Gemini is slow or refuses a document | Choose **Type the values by hand**, enter the values from the bill and continue. "The office is never stuck because the AI is down." |
| Gemini fails in Ask SuryaFlow | Nothing to do. The facts and links appear without the summary |
| The consumer number will not save | An older Varsha copy with that number is still open. Withdraw it, then save again |
| Varsha's case was already used | Use Jignesh's bank proof. The account holder is a different person from the customer |
| The hosted app is down | Run it on your computer against the same database |

## Reset, about 2 minutes

Only on the rehearsal project or a local copy.

1. Check that Varsha's application now shows consumer number `20387169425`. If you stopped the demo early, correct it
   first. Otherwise step 3 finds the old number and adds nothing.
2. Under **Case status**, use **Change status**: **Withdrawn**, with the reason "Demo reset". This also cancels its open tasks.
3. Run `npm run seed:documents`. It adds a fresh Varsha case with a new SF number and leaves everything else alone.

Search shows the withdrawn copies too, newest first. The fresh case is at the top.
