# Smoke test

Use the demo accounts from [setup.md](setup.md) and synthetic data only. `npm run test:smoke` does the parts marked
**A** automatically, on a local copy. Do the rest by hand.

Start the app for the automatic test **without** `GEMINI_API_KEY`, because it types the values itself. It has 11 steps.

## The automatic check of the practice app

`scripts/hosted-check.ts` goes through the practice app on the internet as all four roles: the office, field, AI document
and management journeys, permissions and direct links. It has 29 steps and needs Chrome or Edge. In the
`suryaflow-rehearsal` folder, run:

```
npx tsx --env-file=.env.local scripts/hosted-check.ts
```

- It refuses any other app, and the project with the timed results. After the first sign-in it also checks which project
  the app itself uses, and stops before adding anything if it is another one.
- It adds one customer called "Hosted Check ..." and withdraws that application at the end. The records stay.
- It uses up to four Gemini readings and one Ask SuryaFlow question.
- `hosted-check-results` gets a result list and a picture per step. The password is not in them.
- A failed step does not stop the others. Steps that depend on it are listed as not tested.

To try it on a local copy, add `--local`. Without a Gemini key, the step "Gemini reads the bill" fails and the rest goes on
with typed values.

## Every role

- [ ] A wrong password shows "Email or password is incorrect." **A**
- [ ] Opening `/overview` while signed out leads to the sign-in page. **A**
- [ ] The Tab key shows a visible outline, and the first stop is "Skip to content".
- [ ] After signing out, `/overview` leads to the sign-in page. **A**

## Owner

- [ ] The overview lists applications with a reason for each.
- [ ] **Settings > Team** lists four people. **A**
- [ ] Add a team member with an invented address, sign in as them in a private window, then turn their access off. Their next click shows "Your account has no access".
- [ ] **Settings > Scheme** shows the scheme status and its source.
- [ ] An application's **History** names who did each step. **A**
- [ ] **AI Evaluation** opens. On the real project it shows the 12 timed cases. Do not start a new one.
- [ ] **Analytics** opens, and its numbers match the application list.
- [ ] Change a limit in **Settings > Monitoring**. The monitoring page uses it.

## Office administrator

- [ ] Add a customer and an application. **A**
- [ ] A second application with the same DISCOM and consumer number is refused.
- [ ] Upload, check and verify a document. **A**
- [ ] A text file renamed to `.pdf` is refused.
- [ ] An internal stage can be recorded. An official one is not offered. **A**
- [ ] A verified document has no **Reopen review**, and **Closed by authority** is not offered.
- [ ] `/settings/team` leads back to the overview. **A** So does `/analytics`.

## Coordinator

- [ ] An official stage without evidence is refused, and accepted with it. **A**
- [ ] Finished field work waits for a check. **Accept work** (**A**) and **Send back** both work.
- [ ] A customer message cannot be saved until you confirm that you read it. **A** Only English is offered.
- [ ] Rejecting a document creates one task for a new file. Uploading the file closes the task.
- [ ] **Monitoring** gives a reason and a next step for each case.
- [ ] **Ask SuryaFlow**: "Which documents are missing?" on a case gives facts with links.
- [ ] A verified document can be reopened with a reason. The history keeps the first decision.
- [ ] After changing the consumer number on an application with a verified bill, the next stage is refused.
- [ ] **Closed by authority** needs a portal screenshot, receipt or DISCOM letter.
- [ ] Withdrawing an application cancels its open tasks.
- [ ] `/settings/team` leads back to the overview.

## Field technician, on a phone

- [ ] Only their own tasks are shown, with the site address.
- [ ] `/overview`, `/customers` and an application's address lead back to **My tasks**. **A**
- [ ] Choose **Start work**, upload a photo, then **Finish and send to office** with a note. **A**
- [ ] **I cannot do this now** with a reason. An office page shows the alert within about 10 seconds.
- [ ] A new task appears under updates. Another technician does not see it.
- [ ] Nothing scrolls sideways.

## One case from start to finish

Write down the result of each step. Use an invented name and number.

| # | Role | Do | Expect |
| --- | --- | --- | --- |
| 1 | Office administrator | Add a customer and an application, with the bill's consumer number typed wrongly by one digit | The application opens at its first stage |
| 2 | Office administrator | Try to record the next stage | Refused. The missing documents are named |
| 3 | Office administrator | Upload a synthetic bill, identity proof and bank proof. Choose **Read with AI**, or type the values | Values appear for review. Nothing is verified yet |
| 4 | Office administrator | Open the bill | The different consumer number is a problem, and **Mark as verified** is disabled |
| 5 | Office administrator | Correct the number with **Edit details**, then check and verify all three | The problem goes away by itself |
| 6 | Office administrator | Record the internal stage | Recorded. The next stage is official and not offered |
| 7 | Coordinator | Record the official stage with a synthetic screenshot | Recorded with date, source and evidence |
| 8 | Coordinator | Add a task for the technician, due today | "Task added." |
| 9 | Technician | Open it on a phone, **Start work**, add a photo, then choose **I cannot do this now** with a reason | The office sees the alert and the reason |
| 10 | Technician, then coordinator | **Resume work** and **Finish and send to office**. The coordinator chooses **Accept work** | The blocked reason goes away |
| 11 | Coordinator | Under **Messages to the customer**, **Write a message**, confirm, save and copy it | Recorded facts only. No promise of approval, dates or money |
| 12 | Owner | Read the application's **History** | Every step, with the person and time |
| 13 | Owner | Withdraw the application with the reason "Smoke test" | Closed. It leaves the list of live applications |

## After a deployment

Do not run `npm run test:smoke` against a hosted app. It refuses. Check by hand:

- [ ] Sign in as each of the four roles.
- [ ] The overview loads without a database message.
- [ ] Open one stored document.
- [ ] Choose **Read with AI** on one synthetic document.
- [ ] Ask **Ask SuryaFlow** one question in your own words. The facts appear, with or without a summary.
- [ ] As the technician, open `/overview`. It leads back to **My tasks**.
- [ ] Do one visit on a real phone: start, checklist, photo, finish.
- [ ] On the real project, **AI Evaluation** shows all 12 timed cases.
- [ ] Close the browser, wait over an hour, and open the app again. You are still signed in.
- [ ] Render's logs contain no names, numbers or keys.
