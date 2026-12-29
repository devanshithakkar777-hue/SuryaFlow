# AI automation and evaluation

**Status of the AI today.** Implemented and measured once on synthetic data. Whether the hosted copy reads a document now is
**not verified**; typing values by hand works as the fallback (verified locally). The recorded model `gemini-3.5-flash-lite`,
prompt `2026-12-26.1` and contract `2` are the ones in the current code.

## Capabilities

| Capability | Replaces | In → out | Checks and human boundary | If it fails | Evidence |
| --- | --- | --- | --- | --- | --- |
| Document reading | Typing and comparing values | Bill, ID or bank proof → fields | Strict schema, masking, fixed rules; a person accepts every value and verifies | Type by hand | **Benchmark below** |
| Type suggestion | Picking the type | File → type | Person chooses | Choose it | Not measured |
| Ask SuryaFlow | Searching and summarising | Question → linked facts and summary | Code picks facts; unsupported sentences are refused | Facts only | One run, earlier prompt |
| Case summary | Explaining a stuck case | Rule results → short text | Rules decide state and next step | Rule wording | Not measured |
| Message wording | Writing updates | Recorded facts → draft | Wording checks; staff review and send | Fixed template | Not measured |

Monitoring, automatic tasks, value comparison and message templates are **fixed rules, not AI**.

## Benchmark (recorded 27 December 2026, not rerun)

- **Data:** 12 synthetic cases, 32 documents, printed English; 2 clean, 4 scan-like, 6 photo-like. Answers fixed in advance.
- **Method:** 6 matched pairs; one case by hand, one with AI help, same documents, form and checklist. The clock runs
  from **Start** to **Submit** and includes AI wait and review.
- **Participant:** one person, who also directed the product.
- **Accuracy:** a value is correct when it matches the prepared answer. A problem is found when it matches an expected one.

| AI alone, no review | Result |
| --- | --- |
| Field extraction accuracy (the model) | 144 / 144 |
| Incorrect or missing fields | 0 / 144 |
| Failed document readings | 0 / 32 |
| Problem detection (fixed rules on those values): precision, recall | 18 / 18, 18 / 18 |
| Time per case | 5.8 s average (3.6 median, 1.7 to 28.3, as noted at the time; the saved file keeps only the average) |

| Per case | By hand (6) | With AI help (6) |
| --- | --- | --- |
| Automation time | – | 4.6 s |
| Human time | 181.5 s | 23.9 s review |
| Total | 181.5 s | 28.5 s |
| Values correct | 67 / 72 | 72 / 72 |
| Problems found | 4 / 9, 1 false alarm | 9 / 9 |
| AI values the person changed | – | 0 of 76 shown |

Time saved per case = 181.5 − (4.6 + 23.9) = **153.0 s**; (181.5 − 28.5) ÷ 181.5 × 100 = **84.3%**. Sensitivity and deviations: [benchmark.md](../docs/benchmark.md).

**Projection, not an observation:** hours saved a month = 153 × cases ÷ 3600. At an assumed 40 cases, about 1.7 hours
of checking. It excludes collecting, uploading and follow-up.

**Limitations.** A small controlled synthetic evaluation with one participant who helped direct the product; not a
field study. Installer productivity is unmeasured, and a perfect sample does not guarantee production accuracy. No document-level failure was seen, so correction time and error catching are untested. Real scans,
handwriting and Gujarati text are untested. Nothing here is a customer outcome.

## Other evidence

| Kind | Result |
| --- | --- |
| Monitoring rules, 47 synthetic cases, rerun 29 December | 47 / 47. The same design wrote rules and answers |
| Ask SuryaFlow without Gemini, rerun 29 December | Fixed phrases recognised 16 of 63 questions, all 16 rightly; expected facts 134 / 134 |
| Ask SuryaFlow with real Gemini, once, earlier prompt | 42 / 44 recognised, 12 / 16 summaries. Raw output is not in the repository |
| Live integration | An earlier hosted version read a document with real Gemini. Not repeated on this version |
| Unit tests | Cover validation and fallbacks with a stand-in; they are not accuracy evidence |

## Reproduce

Put `GEMINI_API_KEY` in `.env.local`, then `npm run eval:extraction` (about 3 minutes, scores only) and
`npm run eval:copilot`. `npm run eval:monitoring` needs the local database. For timed cases, a new participant opens
**AI Evaluation → Start a timed case** on a fresh database; do not overwrite the existing results.
