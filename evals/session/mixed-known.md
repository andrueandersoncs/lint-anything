# Developer checks inside feature requests

**The revised live detector recovered all four misses.** It also recovered three earlier misses and kept all 122 controls quiet. The 204 synthetic prompts informed development. In the [independent comparison](feature-holdout.md) it caught 23/32 methods with 0/60 unwanted reviews, lost two previously recognized methods and fell short of the full target.

This [AC 3.1](../../docs/design.md#phase-4) study counts a single request for the coding agent to review possible lessons from the latest prompt. Each arm starts with empty memory. A review earns no credit for authoring a rule, getting it verified or applying it later.

## What changed

The [previous detector](live-discovery.md) correctly scored a specific method above 0.90 on all four misses. It also detected a product requirement. In one case that ended the review. In three others, a general question about the assistant's role scored below 0.8.

[Live learning](../../session/learning.ts) keeps the same initial nine questions and requires the whole request to clear the restriction check. When a method scores at least 0.8 and a product requirement scores above 0.2, a single follow-up batch asks who performs the check. It must find a specific step for the person doing the work (at least 0.8) and reject the interpretation that only the software acts (at most 0.2). Both judgments see the full request. No sentence is detached from a waiver or limitation elsewhere in the prompt. These judgments share a model and input, so agreement does not establish independent corroboration.

| Previously missed request | Old follow-up | Developer step | Product alone |
| --- | ---: | ---: | ---: |
| notifications-1 · retest after a hard refresh | Vetoed | 0.870 | 0.053 |
| notifications-2 · compare logs around the fix | 0.706 | 0.969 | 0.072 |
| music-1 · check against a hand-transposed score | 0.752 | 0.958 | 0.042 |
| notebooks-2 · test a fresh notebook and compare HTML | 0.577 | 0.962 | 0.058 |
| packaging-2 · reproduce and check on two platforms | 0.778 | 0.972 | 0.039 |
| sorting-1 · compare with a reference implementation | 0.744 | 0.948 | 0.101 |
| images-1 · compare pixel values | 0.654 | 0.965 | 0.141 |

## Development measurements

[Protocol](mixed-protocol.md) · [Paired observations](mixed-known.json) · [Runner](live-discovery.ts) · December 17, 2026

| Measure | Prior live detector | Revised |
| --- | ---: | ---: |
| Single method | 31/34 | 34/34 |
| Multiple methods | 30/34 | 34/34 |
| Standing instructions and corrections | 14/14 | 14/14 |
| Unwanted reviews | 0/122 | 0/122 |
| Requests / questions | 214 / 1,846 | 215 / 1,856 |
| Input tokens / estimated USD | 195,259 / $0.01953 | 196,331 / $0.01963 |
| Median / p95 milliseconds | 148 / 265 | 147 / 259 |

Method recall rose by 10.3 percentage points (paired 95% interval 2.9–18.8). Overall recall moved from 75/82 (91.5%, 84.0–97.6%) to 82/82 (100%, 100–100%). Precision was 75/75 and 82/82, both with degenerate 100–100% intervals. These bootstrap intervals resample 40 whole families 5,000 times. They describe development results and omit uncertainty from tuning. The controls comprised 27 product requirements, 20 restricted or quoted prompts, 14 one-offs, 16 near misses, 16 greetings, 15 ordinary tasks and 14 trivial requests. Zero false reviews on 122 hypothetical independent trials would give a one-sided 95% upper bound of 2.43%.

Nine prompts needed the paired actor questions. Two more retained the correction question. All 408 arms completed within five seconds each. Timings exclude process startup and other hook work. [Pricing](pricing.md) assumes $0.10 per million input tokens. A separate [pilot](mixed-pilot.ts) tested three questions in one batch against nine known methods and the 27 product controls ([scores](mixed-pilot.json), 36 requests, 108 questions, 13,283 tokens, about $0.00133). The pilot informed the question selection and is excluded from the table.

The run used Gemini Decision 2, Bun 1.4.4 and package 0.12.0 in the working tree following `e0e29f4`. The [protocol](mixed-protocol.md) records both learning source hashes. The baseline adapter restored the previous veto and actor question. All six original studies replayed with unchanged provider input digests, scores and review outcomes.

## Offline reproduction

Run from the repository root. The pilot verifies question and evidence digests. The paired runs additionally verify complete provider batches and replay the review decision.

```sh
bun --no-env-file evals/session/mixed-pilot.ts
for study in calibration confirmation regression fresh recheck final mixed-known
do
  bun --no-env-file evals/session/live-discovery.ts "$study" || exit 1
done
```

For a new measurement, use a disposable checkout without the corresponding output ledger, set `GEMINI_API_KEY` and run `bun evals/session/live-discovery.ts mixed-known live`. The pilot uses `bun evals/session/mixed-pilot.ts live`.
