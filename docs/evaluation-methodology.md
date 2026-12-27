# AI evaluation: methodology report

Written on 27 December 2026, with 1 of the 12 timed cases saved and before any timed score was seen. The rules
below are fixed now, so the results cannot influence them. It names no case contents, so it is safe to read before
the timed cases. `docs/benchmark.md` holds the runbook and the results.

**Conclusion:** the existing benchmark is sound enough to keep. Its cases, answers, scoring rules and records stay
as they are. The evaluation page needs extra measures beside the existing ones, none of which changes a score.

## What exists

| Part | State |
| --- | --- |
| Dataset `v1` | 12 synthetic cases in 6 matched pairs, 32 documents, 144 values, 18 problems including 4 missing documents. 2 more practice cases are never scored |
| Answers | Written with the cases, before any AI run. Read only on the server |
| AI alone | `npm run eval:extraction`. One complete run, kept as the baseline |
| Timed cases | One person, 6 cases by hand and 6 with AI help, order balanced. 1 of 12 saved |
| Records | The database only accepts new timed cases. No one can change or delete one through the app |
| Hidden scores | A round shows no score until its 12 cases are done |

## Rules for each measure

### Values

A value is correct when it equals the known answer after this normalisation, for AI and people alike:

| Field | Rule |
| --- | --- |
| Text and numbers | Ignore capitals, spaces and punctuation. Spelling, digits and leading zeros must match |
| Bill date | `4/12/2026`, `04-12-2026` and `2026-12-04` are the same day |
| Sanctioned load | Compared as a number: `3.00 kW` equals `3` |
| Not on the document | Leaving it empty is correct. Any value is wrong |

Accuracy is correct values divided by all values, in total and by document type. Wrong values are split into
**left empty**, **different value** and **not on the document**. A document of the wrong kind has no values to score.

### Problems and missing documents

- Precision: real problems reported, divided by all reported.
- Recall: real problems reported, divided by all real problems.
- Missing documents also get true negatives, because the possible answers are countable: 3 document types in each of
  12 cases make 36 checks, of which 4 are missing. Accuracy is not shown: answering "nothing is missing" every
  time would already score 89%.
- Other problems have no true negatives, because there is no fixed list of things that could be wrong.
- Fixed rules find the problems, using the values the AI read. This measures the AI and the rules together.

### Time

| Measure | Start and stop |
| --- | --- |
| By hand | From **Start the clock** to **Submit** |
| AI processing | From **Start the clock** until the AI answers |
| Review with AI help | From the AI's answer to **Submit** |
| Total with AI help | AI processing plus review |

Two savings are reported for matched pairs only, and never one without the other:

- **Time saved** = (time by hand - total time with AI help) / time by hand x 100. This is the formula in the brief for
  workstream E, with the AI's own time counted as part of the AI-assisted time. It is the main figure, because it is
  the more cautious one.
- **Human effort saved** = (time by hand - review time) / time by hand x 100. This is the formula in the Phase 14
  brief. It holds only if the person does something else while the AI reads.

A percentage is the total saved over all pairs divided by the total time by hand, not an average of percentages. A
negative saving is shown as extra time. The average is also shown as a range, leaving out one pair at a time, to
show how much a single pair matters. AI processing time is never compared with a person's time.

### Rates

- Human correction rate: AI values the person changed, divided by all values the AI showed.
- AI failure rate: documents the AI could not read, divided by all documents it was given.
- Latency: the average time the AI took for a case. The documents of a case are read at the same time.

A rate with nothing to divide by is shown as "Nothing to count", and a figure without data as "Not measured", never
as zero. Results of a round carry a "Small sample" label.

### Human corrections

Each value the AI proposed ends in one of these states: right and kept, wrong and corrected, wrong and missed, or
right and made wrong. The last two show what review does not catch.

### Cost

Token counts are measured. Money is an estimate: tokens multiplied by Google's paid list price, read on
26 December 2026. For `gemini-3.5-flash-lite` that is USD 0.30 per million input tokens and USD 2.50 per million
output tokens. A model without a known price shows "Not measured".

## Issues found

| Issue | Effect | Decision |
| --- | --- | --- |
| "Time saved" includes waiting for the AI | It understates human effort saved | Keep it as the main figure. Add human effort saved beside it |
| Results carry no scoring version | A later rule change could not be told apart | Call the present rules scoring version 1 and record it with every export |
| Only the newest AI run is shown | A poor run could be hidden by repeating it | List every saved run. The first complete one stays the baseline |
| An unread document earns a point for a value that is not on it | Tiny, and only when a reading fails. No effect on the baseline, which had no failures | Leave it in version 1. The correction would need a version 2 |
| Case 1 was timed on earlier screens | May affect one pair | Kept by a rule written before any score. The result without its pair is also reported |
| A person's time is measured in their browser | It relies on an honest participant | Stated as a limit |

A correction to scoring needs Devanshi's approval, a new version number, and both versions shown side by side.
The original records stay.

## Protecting the answers

- The answers are read on the server and never sent to the browser during a timed case.
- Someone partway through a round sees no scores, failure examples or download with answers, even from another
  person's finished round.
- A test fails if any file of dataset `v1` changes. A correction to the cases must become `v2`.
- The evaluation page is for office members of one installer. Technicians and other installers see nothing.
- Anyone with the repository can open the answers. Participants are asked not to.

## Reproducing it

1. Node.js, `npm install`, and a Supabase project set up as in `README.md`.
2. `.env.local` with the Supabase settings and `GEMINI_API_KEY`. `GEMINI_MODEL` is optional.
3. `npm run eval:extraction` for the AI alone. It calls Gemini, takes about 3 minutes, and saves scores and
   answers in `benchmark/results`.
4. The 12 timed cases, as described in `docs/benchmark.md`.
5. `npm test` checks the scoring and that the dataset is unchanged.

A repeated AI run can differ, because the model is not fully deterministic and Google can change it.

## Reading the results

- They describe one person, 6 pairs of cases and one model on synthetic documents. They are directional and do not
  support a claim about a company, a month or real documents.
- The documents are in English with a few simple layouts, and the scans and photos are simulated.
- The same team made the documents, the answers and the product. The participant helped build it, so both methods are
  likely faster than for a new employee.
- With 12 cases, one mistake moves a percentage noticeably. Read the counts beside each percentage.
- The two cases of a pair have the same kind of problem but are not identical.
