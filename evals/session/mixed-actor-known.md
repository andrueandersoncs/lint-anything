# Verifying who performs a check

**Both regressions and all four original misses reached review.** On 300 development prompts the new detector found 99/100 method requests, 18/18 corrections and standing instructions, and sent no review requests on 182 controls. It retained every previous positive. On [new requests](actor-holdout.md) it found 24/32 methods with 0/60 unwanted reviews and no losses. That comparison missed its full target for recall and cost.

This is the second revision to [live recognition](live-discovery.md) for [AC 3.1](../../docs/design.md#phase-4). A review asks the coding agent to consider a possible lesson. This experiment stops before rule authoring, verification or later application.

## How the decision changed

The [first revision](mixed-known.md) asked whether a requested check was a step for the developer and whether only the software acted. The [first holdout](feature-holdout.md) identified two cases where uncertainty on the second question suppressed a clear instruction to the developer.

The [new detector](../../session/learning.ts) keeps the first nine questions and screens the entire request for restrictions. An explicit or uncertain restriction precludes a review. When a strong method conflicts with a possible product requirement, a confident product-only follow-up still prevents review. If that answer is uncertain, an additional question in the same batch must score at least 0.8 on whether the developer must verify the work. Questions share a model and prompt. They cannot corroborate a lesson across sessions.

| Previously lost request | Developer step | Software alone | Developer assigned verification |
| --- | ---: | ---: | ---: |
| rowing-2 · check rounding and report inputs with results | 0.913 | 0.323 | 0.940 |
| lifts-2 · benchmark with a fixed seed and report waiting times | 0.955 | 0.270 | 0.965 |

The same branch recovered constellations-2, which asks the developer to try both hemispheres and report coordinates. It retained notifications-1, notifications-2, music-1 and notebooks-2 from the [original study](live-discovery.md).

When the initial method signal is uncertain inside a product request, both a concrete test procedure and its assignment to the developer must clear 0.8. That recovered rowing-1, coastlines-1, comics-1, coffee-1 and ceramics-1. In the sole remaining miss, citations-1 asks for a check against the publisher's style guide. The model saw developer responsibility at 0.945 but scored the test procedure at 0.177. A separate correction check recovered lifts-5, which asks to rerun a comparison under identical conditions after using different random seeds.

## Development results

[Protocol](mixed-actor-protocol.md) · [Paired observations](mixed-actor-known.json) · [Runner](live-discovery.ts) · December 17, 2026

| Measure | First revision | Second revision |
| --- | ---: | ---: |
| Single method | 44/50 | 49/50 |
| Multiple methods | 47/50 | 50/50 |
| Standing instruction | 9/9 | 9/9 |
| Correction | 8/9 | 9/9 |
| Unwanted reviews | 0/182 | 0/182 |
| Follow-up batches | 38 | 69 |
| Requests / questions | 338 / 2,774 | 369 / 2,872 |
| Input tokens / estimated USD | 294,938 / $0.02949 | 307,461 / $0.03075 |
| Median / p95 milliseconds | 149 / 288 | 157 / 328 |

Method recall rose 8.0 percentage points (paired 95% interval 2.9–14.1). Overall recall moved from 108/118 (91.5%, 85.5–96.6%) to 117/118 (99.2%, 97.4–100%). Precision was 108/108 and 117/117, both with degenerate 100–100% intervals. These intervals resample 56 families 5,000 times and omit uncertainty from tuning. The controls include 59 product requirements, 26 restrictions or quotations, 21 near misses, 20 greetings, 19 ordinary requests, 19 one-offs and 18 trivial requests. Zero false reviews on 182 hypothetical independent controls gives a one-sided 95% upper bound of 1.63%. These curated prompts include related examples.

The second revision made 31 additional provider requests. Of those, 24 were for product-only controls that still received no review. Each arm used at most two sequential requests per prompt with empty memory. All 600 arms completed within their five-second deadlines. Timings exclude startup and unrelated hook work.

Two [development probes](mixed-pilot.ts) preceded the comparison. The [actor pilot](mixed-actor-pilot.json) asked four questions on 102 prompts (50,866 tokens). The [verification pilot](mixed-check-pilot.json) asked two on 66 prompts (18,659 tokens). Only production requests appear in the table. Pricing assumes [$0.10 per million input tokens](pricing.md). The run used Gemini Decision 2, Bun 1.4.4 and package 0.12.0 following `e0e29f4`. The [protocol](mixed-actor-protocol.md) records both source hashes.

## Reproduction

From the repository root, replay recorded provider request digests and outcomes without network access.

```sh
bun --no-env-file evals/session/mixed-pilot.ts replay actor
bun --no-env-file evals/session/mixed-pilot.ts replay check
for study in calibration confirmation regression fresh recheck final mixed-known feature-holdout mixed-actor-known
do
  bun --no-env-file evals/session/live-discovery.ts "$study" || exit 1
done
```

For a new measurement, use a disposable checkout without the corresponding ledger, set `GEMINI_API_KEY` and run `bun evals/session/live-discovery.ts mixed-actor-known live`. The pilots use `live` in place of `replay`.
