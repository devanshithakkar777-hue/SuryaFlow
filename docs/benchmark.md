# Benchmark: how to run it, and results

A small matched-pair test: 12 synthetic cases in 6 pairs. One case of each pair is done by hand and the other
with AI help. The result is directional. It is not a statistically conclusive production study.

## Before the timed cases

Do not open `benchmark/cases.ts`, `benchmark/v1/` or `benchmark/results/answers-*.json`. They show the cases or
their answers.

1. Set `GEMINI_API_KEY` in `.env.local`.
2. Run `npm run eval:extraction -- practice`. It reads the 2 practice cases and prints every misreading.
   Fix problems with the prompt or rules here.
3. Run `npm run eval:extraction`. It takes about 3 minutes and prints scores only. The first complete run is the
   baseline: commit its files whatever the score.
4. Run `npm run build`, then `npm start`, and sign in as an office member.
5. Practise under **Documents** with the demo customers Jignesh Parmar and Varsha Modi. They are not in the test.

## Keeping the score honest

- The prompt and rules are improved on the practice cases, never on the 12 benchmark cases.
- Technical failures, such as a rejected key or a request limit, may be fixed and the run repeated.
- If a benchmark result does lead to a change to the prompt, rules or model, record it below with the scores
  before and after. The later score is then no longer an independent measurement.

| Date | Change made because of a benchmark result | Before | After |
| --- | --- | --- | --- |
| None yet | | | |

## Deviations in round 1

Written on 27 December 2026, before any score was seen.

- **Case 1 was timed on the earlier version of the screens.** The other 11 use the redesigned ones. The
  documents, form, checklist and clock are the same. Case 1 stays in the results whatever its score. Beside the
  average time saved, also report the average without its pair, so the effect of the change can be seen.
- **Case 1 was saved on a later Submit,** because a database file was missing. The time recorded is from the
  first Submit.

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

One round of 12 cases, finished on 27 December 2026. The unaltered files are
`benchmark/results/suryaflow-benchmark-v1.json` (timed cases) and
`benchmark/results/extraction-2026-12-26T19-16-10-619Z.json` (AI alone). Scoring the timed file again with the
code in this repository gives the same scores.

| | |
| --- | --- |
| Participant | One person, signed in as Demo Owner, who also directed the product |
| Familiarity, as recorded | "New to both" for 11 cases, "Has seen the documents before" for case 3 |
| Model and prompt version | `gemini-3.5-flash-lite`. The prompt version is in the database and not in the downloaded file; the prompt was frozen at `2026-12-26.1` |
| Interrupted or repeated cases | Case 3 (by hand): the participant had opened it before the timed attempt that was saved. No other case was reported |

| Measure | By hand | With AI help | AI alone |
| --- | --- | --- | --- |
| Cases | 6 | 6 | 12 |
| AI time per case | None | 4.6 s average, 3.1 to 6.5 s | 5.8 s average, 3.6 s median, 1.7 to 28.3 s |
| Person's time per case | 181.5 s average, 137.5 to 249.2 s | 23.9 s average, 9.9 to 44.8 s | None |
| Total time per case | 181.5 s | 28.5 s | 5.8 s, with no review |
| Values correct | 67 of 72 | 72 of 72 | 144 of 144 |
| Problems: precision | 4 of 5 | 9 of 9 | 18 of 18 |
| Problems: recall | 4 of 9 | 9 of 9 | 18 of 18 |
| Missing documents: precision | 2 of 2 | 2 of 2 | 4 of 4 |
| Missing documents: recall | 2 of 2 | 2 of 2 | 4 of 4 |
| False positives | 1 | 0 | 0 |
| False negatives | 5 | 0 | 0 |
| AI values the person changed | None | 0 | None |
| Failed AI readings | None | 0 | 0 of 32 documents |

Missing documents are also counted in the problems above them.

**Average time saved per matched pair: 153.0 s, 84.3% of the time by hand,** with the AI's own time counted.
All six pairs were faster with AI help, by 74.7% to 92.4%.

| Average time saved | Seconds | Share |
| --- | --- | --- |
| All six pairs | 153.0 | 84.3% |
| Without the pair of case 1 (earlier screens) | 137.5 | 81.9% |
| Without the pair of case 3 (documents seen before) | 150.4 | 82.9% |
| Person's time only, AI time left out | 157.6 | 86.8% |

The row without case 1 was planned before any score was seen. The row without case 3 was added afterwards.

### Reading the time saved

- **One person did one round of 12 synthetic cases.** This is directional. It does not show what an installer's
  staff would save on real files.
- **The AI made no mistakes in the six assisted cases, so nothing had to be corrected.** The test does not show how
  long a correction takes, or whether a person would notice an AI mistake. The shortest review took 9.9 s.
- Case 3 had been opened earlier. Knowing the documents would tend to make the time by hand shorter, so it is unlikely
  to have raised the time saved. It stays in the average.
- The participant directed the product, so the familiarity recorded as "New to both" may understate it.
- The time covers typing values and marking problems. It leaves out collecting, uploading and following up documents.

### Reading the "AI alone" column

First and only complete run, 27 December 2026, `gemini-3.5-flash-lite`, prompt `2026-12-26.1`. Nothing was
changed because of it.

- **All values correct does not mean the AI is always right.** The documents are synthetic, printed in English and
  follow a few simple layouts. The scans and photos are simulated: 2 clean cases, 4 scans and 6 photos. The team
  that built the product also made the documents. This is not evidence of accuracy on real bills, handwriting,
  Gujarati text or poor photographs, so a person still reviews every value.
- **One case took 28.3 s;** the other 11 took 1.7 to 7.2 s. The cause is not known. It stays in the average.
- The problems are found by fixed rules. They are correct here because every value they compared was read correctly.
- Gemini's paid price for the whole run would be USD 0.0425.
