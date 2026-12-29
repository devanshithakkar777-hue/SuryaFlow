# Demo walkthrough, about 11 minutes

Rehearsed twice in a row, with the reset between, on 27 December 2026 on a local copy of the redesigned version after its
quality pass (`a9b17f1`). A script did the clicking and a stand-in replaced Gemini, so the times are estimates and no AI
wording was seen. Before the call, do it once yourself on the practice app with real Gemini and a clock.

## The day before

1. In the rehearsal folder only, run `npm run seed:demo`, then `npm run seed:documents`.
   **Never reset or seed the real project. It holds the timed results.** [Deployment](deployment.md) explains the two.
2. Do the full demo once, then follow **Reset** below.
3. In **Settings > Team**, check that all four demo accounts are active.
4. Keep the `docs/demo` folder at hand. It holds made-up files to upload, marked as synthetic.

## Ten minutes before

- Open the app, because the free server sleeps when idle.
- Window 1: sign in as `coordinator@demo.suryaflow.test`.
- Window 2, private and phone-sized: sign in as `field@demo.suryaflow.test`.
- Window 3, another browser: sign in as `owner@demo.suryaflow.test` and open **Analytics**.
- Tabs: the diagram at the top of [architecture.md](architecture.md) on GitHub, and [benchmark.md](benchmark.md).
- Check that Varsha has one open application with bank proof "Missing", and that Esha is near the top of **Overview**.
- Do not share a screen that shows passwords or `.env.local`.

## The records

| Record | Role in the story |
| --- | --- |
| Varsha Kanubhai Modi, Surat | The main case. The bill shows consumer number 20387169425 and the application has 20387164925. The bank proof is missing |
| Esha Demo Trivedi, Mehsana, SF-0005 | The stalled case. An official limit is near, a task is overdue, and the agreement and stage evidence are missing |
| Jignesh Harilal Parmar | Backup for Varsha. The bank account belongs to someone else |

## The walkthrough

| Time | Do | Say |
| --- | --- | --- |
| 0:00 | **Overview** | "A small installer has dozens of files in Excel and WhatsApp. This page answers: which files need me today, why, and what do I do next? Fixed rules find these, not AI." |
| 0:30 | **Customers**, **Add customer**: show the form and the fields it checks, then leave without saving | "Onboarding is one short form. The customer can then be picked when an application is started." |
| 0:50 | Search **Varsha** and open the application that is not **Withdrawn** | "Stage, documents, tasks, messages and history on one page. Staff record the stage. We do not read the government portal." |
| 1:10 | **Review documents**, **Electricity bill**, **Read with AI**. Point at the problem and at **Mark as verified**, which is disabled | "Gemini only copies what is printed. It is not told what we expect. A fixed rule then found two swapped digits." |
| 2:00 | Back to the application. Point at the new task "Resolve the problem on the Electricity bill". **Edit details**, change the consumer number to `20387169425`, save | "Nobody had to create that task. The person decides which side is wrong. Here it was our typing." |
| 2:40 | Open the bill again. **Accept values**, then **Mark as verified** | "The check ran again by itself. A person verifies, never the AI." |
| 3:10 | On the application, **Write a message**. Read it, tick the confirmation, **Save as reviewed**, **Copy message** | "It asks for the missing bank proof and promises no dates or money. Staff send it themselves. Hindi and Gujarati are there too." |
| 3:50 | On the application, **Add a task**: "Photograph the electricity meter", Demo Technician, finish by tomorrow. Then open **Overview** | "Now the field team." |
| 4:20 | Window 2: reload, open the task. **I cannot do this now**, "Customer is away", "House locked. Customer is back on Tuesday.", **Report to office** | "Technicians see only their own tasks and those sites. The database enforces that." |
| 4:55 | Window 1: wait up to 10 seconds for the **Task blocked** notice | "The office knows without a phone call." |
| 5:10 | **The stalled case**, below | |
| 7:10 | **Ask SuryaFlow**, "Which applications need attention today?" | "Code picks the facts and links them. Gemini only words the summary. If it fails, the facts stay." |
| 7:40 | Window 3: **Analytics**. Point at **Where to look first**, then click **Active applications** | "For the owner: where files wait and who is overloaded. Every figure opens the records behind it." |
| 8:15 | **AI Evaluation**, or `benchmark.md` if this copy says "Not measured" | "181 seconds by hand, 28 with AI help and review. One person, 12 synthetic cases, so it is a direction, not proof." |
| 9:00 | The architecture diagram | "One Next.js app, with Supabase behind it. Access and stage rules sit in the database, so no screen can bypass them. The AI has no database access. It only returns text, which code checks." |
| 9:40 | Stop | "The limits are written down. Would you like me to change something live?" |

The timed results exist only in the real project. A rehearsal copy shows the accuracy of the AI alone, and "Not measured"
for time saved.

### The stalled case, start to finish, 2 minutes

| Step | Do | Say |
| --- | --- | --- |
| 1. Find it | **Monitoring**. Point at **Esha Demo Trivedi**: "Official limit near", with the date it started | "Nobody noticed this in a spreadsheet. Here it is at the top, with a reason, a next step and a name." |
| 2. See why | Open Esha. Read **Needs attention** aloud | "The agreement was never uploaded, a task is late, and no proof is on file." |
| 3. Add the files | **Upload a document**: "Consumer-vendor agreement" with `synthetic-agreement-1.pdf`, then "Stage evidence" with `synthetic-portal-receipt.pdf` | "The task to collect documents has closed by itself." |
| 4. Verify | **Review documents**, the agreement, **Mark as verified** | "AI does not read agreements. A person checks them." |
| 5. Move on | **Record the next stage**: "Agreement uploaded", "Portal screenshot", the receipt as evidence, **Record stage** | "An official stage needs a source and proof. Otherwise the database refuses it." |
| 6. Close | On the overdue task: **Update**, "Done", **Save update**. Open **Monitoring** | "Esha is gone from the list, and the history shows who did what." |

Choose the stage "Agreement uploaded" yourself, because the form starts with the optional "Feasibility recorded".
If time is short, skip the message at 3:10. If asked "what if the coordinator cannot solve it?", open **Escalate to an owner** on any
stalled case. It gives an owner a task and changes no status.

## If something fails

| Problem | Do this |
| --- | --- |
| Gemini is slow or refuses a document | Choose **Type the values by hand** and continue. "The office is never stuck because the AI is down." |
| Gemini fails in Ask SuryaFlow | Nothing to do. The facts and links appear without the summary |
| A daily AI limit is reached | Type the values, or use the facts and the fixed template |
| The consumer number will not save | An older Varsha copy with that number is still open. Withdraw it, then save again |
| "This exact file is already on this application" | Use the next copy of the agreement, 2 or 3. The receipt stays on file, so choose it as evidence |
| Varsha's case was already used | Use Jignesh's bank proof. The account holder is a different person from the customer |
| The hosted app is down | Run it on your computer with the rehearsal database |

## Reset, about 4 minutes

Only on the rehearsal project or a local copy, as the coordinator.

**Varsha**

1. Check that the application shows consumer number `20387169425`. If you stopped the demo early, correct it first.
   Otherwise step 3 finds the old number and adds nothing.
2. Under **Application status**, use **Change status**: **Withdrawn**, with the reason "Demo reset".
3. Run `npm run seed:documents`. It adds a fresh Varsha case with a new SF number and leaves everything else alone.

**Esha**

1. **Move back to an earlier stage**: "Vendor selected", "Our own work", reason "Demo reset".
2. Open the agreement, **Reopen review** with the reason "Demo reset", then **Reject document** with "The signature page is missing."

The second time, Esha's reason is "Rejected, not replaced" instead of "Document missing", and there is no overdue task. Upload
`synthetic-agreement-2.pdf` and skip the receipt and step 6. After three uses, start again with a new rehearsal database.
