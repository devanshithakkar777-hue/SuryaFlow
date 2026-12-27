# Demo script: one case, about 9 minutes

Rehearsed twice in a row, with a reset between, on 27 December 2026. This was a local copy of `ef18eae`, the
release 1 candidate, with fresh demo data and a stand-in for Gemini, so run the AI step once with the real key before the call.
The clicks were run by a script. The times below are estimates, so read it aloud once with a clock.

## The day before

1. Run `npm run seed:demo`, then `npm run seed:documents`.
2. Do the full demo once, then follow **Reset** below.
3. In **Settings > Team**, check that all four demo accounts are active.
4. Finish the 12 timed cases first. Until then, AI Evaluation shows no comparison.

## Ten minutes before

- Open the app, because the free server sleeps when idle.
- Window 1: sign in as `coordinator@demo.suryaflow.test`. Keep another tab on Jignesh Harilal Parmar's documents as a backup.
- Window 2, private and phone-sized: sign in as `field@demo.suryaflow.test`.
- Put a photo of any meter with no personal details on your computer.
- Check that Varsha Kanubhai Modi's open application shows "Missing" and "To review".
- Do not share a screen that shows passwords, `.env.local` or the `benchmark` folder.

## The records

| Record | Role in the story |
| --- | --- |
| Varsha Kanubhai Modi, Surat, DGVCL | The main case. The bill shows consumer number 20387169425 and the application has 20387164925. The bank proof is missing |
| Jignesh Harilal Parmar | Backup. The bank account belongs to someone else |
| Esha Demo Trivedi | A stuck file: an official limit is near and a task is overdue |

## The walkthrough

| Time | Do | Say |
| --- | --- | --- |
| 0:00 | **Overview** | "A small installer has dozens of files in Excel and WhatsApp. This page answers one question: which files need me today, and why?" Point at Esha: a limit is near and a task is overdue. "These reasons are calculated from records, not guessed by AI." |
| 1:00 | Search **Varsha** and open the application | "Everything about this case is on one page: stage, documents, tasks and history. Staff record the stage. We do not read the government portal." Point at the missing bank proof |
| 2:00 | **Review documents**, then **Electricity bill**, then **Read with AI** | "Gemini only copies what is printed. It is not told what we expect, and it does not judge." |
| 3:00 | Point at the serious problem | "Two digits are swapped. A fixed rule found it, not the AI. An error like this can stall an application." Show that **Mark as verified** is disabled |
| 3:45 | Compare with the bill. **Edit details**, change the consumer number to `20387169425`, save | "The person decides which side is wrong. Here it was our typing." |
| 4:30 | Return to the bill. The problem is gone. **Accept values**, then **Mark as verified** | "The check ran again by itself. The history shows who changed the number and who verified it." |
| 5:15 | **Add a task**: "Photograph the electricity meter", Demo Technician, due tomorrow | "Now the field team." |
| 5:45 | Window 2: reload, open the task, upload the photo as **Other**. Choose **Blocked** and write "House locked. Customer is back on Tuesday." | "Technicians see only their own tasks and those sites. The database enforces that." |
| 6:45 | Window 1: wait up to 10 seconds for the **1 blocked** alert at the top, then select it | "The office sees the reason without a phone call." |
| 7:15 | Open Varsha's application, **Update for the customer**, **Copy message** | "It asks for the bank proof and promises no dates or money. Staff read it and send it." |
| 7:45 | **Overview**, the pipeline section | "The owner sees where files are piling up." This is a set of counts. Do not call it analytics |
| 8:15 | **AI Evaluation** | "144 of 144 values were right, on synthetic documents. Expect real scans to be harder. This is the time by hand and with AI help, including review." Read the limits aloud |

**If Phase 1 is not in the deployed version:** at 6:45 open **Tasks** yourself, because there is no alert. In the
reset, set the meter task to **Cancelled** before you withdraw the application.

## If something fails

| Problem | Do this |
| --- | --- |
| Gemini is slow or refuses | Choose **Type the values by hand**, enter the six values from the bill and continue. "The office is never stuck because the AI is down." |
| Varsha's case was already used | Use Jignesh's bank proof. The account holder is a different person from the customer |
| The hosted app is down | Run it on your computer against the same database |

## Reset, about 2 minutes

1. Check that Varsha's application now shows consumer number `20387169425`. If you stopped the demo early, correct it
   first. Otherwise step 3 finds the old number and adds nothing.
2. In Varsha's application, **Change status** to **Withdrawn**, with the reason "Demo reset". This also cancels the
   open meter task.
3. Run `npm run seed:documents`. It adds a fresh Varsha case with a new SF number and leaves everything else alone.

The withdrawn copies stay in the list under **Withdrawn**. Lists show open cases by default.
