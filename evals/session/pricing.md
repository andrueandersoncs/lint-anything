# Gemini Decision 2 cost estimates

The [recorded trial](decision-report.md) used 1,210,782 input tokens across 382 logical requests. At Google's standard paid rate, that usage would cost **$0.1210782**. The [ledger](decision-observations.json) records usage for every request. Actual charges remain unknown because the ledger omits the billing tier, credits and any usage from additional retry attempts.

## Tariff and method

On 2026-12-17, after scoring, we checked [Google's Gemini API pricing](https://aistudio.google.com/docs/pricing#gemini-decision-2) for `gemini-decision-2`. The standard paid price was $0.10 per million input tokens. Eligible free-tier usage costs $0. Google counts the shared input once per request and adds the tokens for its questions. The model generates zero output tokens by design. The trial stored only the input count.

Google [released the model on December 15](https://aistudio.google.com/docs/changelog#12-15-2026). The [trial runner](decision-trial.ts) used the [Decisions API](https://aistudio.google.com/docs/decisions-api) at `POST https://generativelanguage.googleapis.com/v1beta/decisions`. The [adapter](../../src/decision-model.ts) sums `usage.total_input_tokens`. We multiply that count by the paid rate and divide by one million.

| Recorded work | Requests | Input tokens | USD |
| --- | --- | --- | --- |
| AC 3.4 including diagnostics | 147 | 39465 | 0.0039465 |
| AC 4.4 | 235 | 1171317 | 0.1171317 |
| Total | 382 | 1210782 | 0.1210782 |

Per 1,000 events, we multiply each arm's estimated cost by 1,000 and divide by its evaluated event count. The [frozen protocol](decision-protocol.md) allows an increase of at most $0.01 per 1,000 events. We compare the upper endpoint of each paired 95% interval with that limit. Intervals use 2,000 paired bootstrap draws with seed 23047 and nearest-rank percentiles. They describe variation across these synthetic examples at the stated rate. Pricing was unavailable at scoring time, so this supplement leaves the original decisions in place.

## AC 3.4 · Match and verdict revisions

Each final proposal counts once. Each draft includes its own end-to-end decision path. Identical answers were shared across drafts and extra diagnostic calls are excluded here, so adding these rows would misstate trial usage. We resample whole task families across all drafts.

| Draft | Proposals | Input tokens | USD / 1,000 proposals |
| --- | --- | --- | --- |
| original | 25 | 11846 | 0.047384 |
| match | 25 | 14313 | 0.057252 |
| criteria | 25 | 11918 | 0.047672 |
| both | 25 | 14553 | 0.058212 |

| Comparison | Δ USD / 1,000 events | Paired 95% interval | Within cost bound? |
| --- | --- | --- | --- |
| match − original | 0.009868 | [0.004696, 0.015433] | No |
| criteria − original | 0.000288 | [0.000096, 0.000554] | Yes |
| both − original | 0.010828 | [0.005425, 0.016658] | No |

Only the criteria revision meets the cost bound. The match revision's point estimate falls below the limit, but its interval extends above it. The [quality results](decision-report.md#ac-34--match-and-verdict-revisions) still rule out promotion.

## AC 4.4 · Scaling

Each arm evaluates a prompt and a subsequent unrelated read for each of three profiles. C checks all leaves, D traverses the hierarchy in full and E reuses matching decisions. A read with no provider request counts as an event with zero model cost.

| Leaves | Arm | Events | Input tokens | USD / 1,000 events |
| --- | --- | --- | --- | --- |
| 10 | C | 6 | 9082 | 0.151367 |
| 10 | D | 6 | 10336 | 0.172267 |
| 10 | E | 6 | 6436 | 0.107267 |
| 100 | C | 6 | 71466 | 1.191100 |
| 100 | D | 6 | 28258 | 0.470967 |
| 100 | E | 6 | 15175 | 0.252917 |
| 1000 | C | 6 | 711906 | 11.865100 |
| 1000 | D | 6 | 211726 | 3.528767 |
| 1000 | E | 6 | 106932 | 1.782200 |

Each draw resamples three profiles within one size, keeping both events and all arms together. At 1,000 leaves, E meets the cost bound against D. The [time reduction interval](decision-report.md#ac-44--hierarchical-scaling) still extends below the required 20% gain. Full traversal remains the default.

| Leaves | Comparison | Δ USD / 1,000 events | Paired 95% interval | Within cost bound? |
| --- | --- | --- | --- | --- |
| 10 | D − C | 0.020900 | [-0.095000, 0.136400] | No |
| 10 | E − D | -0.065000 | [-0.118200, -0.014000] | Yes |
| 100 | D − C | -0.720133 | [-1.133000, -0.268000] | Yes |
| 100 | E − D | -0.218050 | [-0.448300, -0.014000] | Yes |
| 1000 | D − C | -8.336333 | [-11.792000, -4.444300] | Yes |
| 1000 | E − D | -1.746567 | [-3.704650, -0.014000] | Yes |

### Cost by profile

Each cell gives USD per 1,000 prompts / USD per 1,000 reads, extrapolated from one cold prompt and one warm read. Single and shared target one and three branches respectively. Routine targets none.

| Leaves | Profile | C | D | E |
| --- | --- | --- | --- | --- |
| 10 | single | 0.123700 / 0.151900 | 0.145000 / 0.173200 | 0.145000 / 0.047600 |
| 10 | shared | 0.161300 / 0.225300 | 0.297700 / 0.361700 | 0.297700 / 0.125300 |
| 10 | routine | 0.123000 / 0.123000 | 0.028000 / 0.028000 | 0.028000 / 0.000000 |
| 100 | single | 1.162600 / 1.191300 | 0.403200 / 0.431900 | 0.403200 / 0.048200 |
| 100 | shared | 1.202600 / 1.268100 | 0.934600 / 1.000100 | 0.934600 / 0.103500 |
| 100 | routine | 1.161000 / 1.161000 | 0.028000 / 0.028000 | 0.028000 / 0.000000 |
| 1000 | single | 11.834400 / 11.863600 | 3.061700 / 3.090900 | 3.061700 / 0.048800 |
| 1000 | shared | 11.892800 / 11.959800 | 7.448500 / 7.515500 | 7.448500 / 0.106200 |
| 1000 | routine | 11.820000 / 11.820000 | 0.028000 / 0.028000 | 0.028000 / 0.000000 |

## Reproduction

Run the following from the repository root. Replay checks the frozen source fingerprint (`c21d0ce4128cf828`) and ordered question digests using saved observations. It needs no credentials or network access.

```sh
bun --no-env-file evals/session/pricing.ts | diff -u evals/session/pricing.md -
```
