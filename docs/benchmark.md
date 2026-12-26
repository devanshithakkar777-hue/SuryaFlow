# Benchmark: how to run it, and results

A small matched-pair test: 12 synthetic cases in 6 pairs. One case of each pair is done by hand and the other
with AI help. The result is directional. It is not a statistically conclusive production study.

## Before the timed cases

Do not open `benchmark/cases.ts`, `benchmark/v1/` or `benchmark/results/answers-*.json`. They show the cases or
their answers.

1. Set `GEMINI_API_KEY` in `.env.local`.
2. Run `npm run eval:extraction`. It takes about 3 minutes and prints scores only.
3. Run `npm run build`, then `npm start`, and sign in as an office member.
4. Practise under **Documents** with the demo customers Jignesh Parmar and Varsha Modi. They are not in the test.

## The 12 timed cases

1. Open **AI Evaluation**, then **Start a timed case**. The app picks the case and the method.
2. Choose how well you know the documents, then **Start the clock**.
3. By hand: type every value and mark each problem. With AI help: compare every value with the document, correct
   what is wrong, and check the marked problems.
4. **Submit and stop the clock.** You see your time. Scores stay hidden until all 12 are done.
5. Repeat with the same account. Pause only between cases, never while the clock is running.

Both methods use the same documents, form and checklist. The clock starts at **Start the clock** and stops at
**Submit**. With AI help it includes waiting for the AI. Loading the documents is not timed in either method.

If a case is interrupted before you submit, nothing is saved. Reload and do it again, and note it below, because
you will have seen the documents.

## Results

Copy these from the **AI Evaluation** page after case 12. Write only what was measured.
**Download results** gives the same figures as JSON.

| | |
| --- | --- |
| Date, participant, familiarity | Not measured yet |
| Model and prompt version | Not measured yet |
| Interrupted or repeated cases | Not measured yet |

| Measure | By hand | With AI help | AI alone |
| --- | --- | --- | --- |
| Cases | | | |
| AI time per case | None | | |
| Person's time per case | | | None |
| Total time per case | | | |
| Values correct | | | |
| Problems: precision | | | |
| Problems: recall | | | |
| Missing documents: precision | | | |
| Missing documents: recall | | | |
| False positives | | | |
| False negatives | | | |
| AI values the person changed | None | | None |
| Failed AI readings | None | | |

Average time saved per matched pair: not measured yet.
