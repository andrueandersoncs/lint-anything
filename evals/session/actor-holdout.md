# Who performs the check?

**The second revision caught 24 of 32 methods, up from 16. It kept every previous positive and sent no unwanted reviews on 60 controls.** The [frozen target](actor-holdout-protocol.md) required at least 29 methods. The estimated cost increase also came too close to the limit to clear it with 95% confidence.

This [AC 3.1](../../docs/design.md#phase-4) comparison records whether the coding agent received a request to review possible lessons. The [300 development prompts](mixed-actor-known.md), including the [first holdout](feature-holdout.md), are separate from these [96 new synthetic prompts](actor-holdout.ts). An agent separate from the implementation author wrote and labeled the new examples. Each method request had a control that assigned similar steps to the product. Each session began with empty memory and counted once, regardless of how many methods the user specified. Extraction, activation and later reminders were outside this comparison.

## Independent results

| Review requested | First revision | Second revision |
| --- | ---: | ---: |
| One method in a product change | 5/16 | 11/16 |
| Several methods in a product change | 11/16 | 13/16 |
| Standing instruction | 2/2 | 2/2 |
| Local correction | 2/2 | 2/2 |
| Product behavior alone | 0/32 | 0/32 |
| One-off or waiver | 0/5 | 0/5 |
| Restricted or quoted | 0/6 | 0/6 |
| Discussion, uncertainty or changed intent | 0/5 | 0/5 |
| Greeting or acknowledgment | 0/4 | 0/4 |
| Ordinary task | 0/4 | 0/4 |
| Simple edit | 0/4 | 0/4 |

Method recall rose from 50% to 75%, up **25 percentage points** (paired 95% interval 9.4 to 40.6 points). This clears the five-point minimum. Overall recall rose from 20/36 (55.6%, interval 41.7–70.6%) to 28/36 (77.8%, 62.9–91.2%). Precision was 20/20 and 28/28, with 100% precision in all 5,000 paired draws of whole task families. Even assuming independent controls, 0/60 gives a one-sided 95% upper bound of 4.9% for the rate of unwanted reviews. Related synthetic examples from one author limit generalization.

## Where the decision changed

Seven recovered requests had uncertain initial method scores. Both the concrete test and the developer's responsibility for it scored at least 0.8 on follow-up. These were algebra-1, algebra-2, animation-1, auctions-2, library-1, parking-1 and vending-1. For example, the tutor request asked for fractions as answers, then said “Try it with a negative denominator.” The initial method score was 0.280. The test and developer scores were 0.880 and 0.898.

The eighth recovery, treasure-1, asked to test a clue unlock by scanning the same code twice. The model detected a developer step at 0.914 but assigned 0.218 to the product acting alone. The added check for developer verification scored 0.950, resolving the uncertainty. Both revisions stayed silent when the app itself had to detect a repeated scan.

Both versions missed the same eight requests below. The second revision had no other misses.

| Case | Check the assistant was asked to perform | Why the second revision stayed silent |
| --- | --- | --- |
| addresses-1 | Print a label with a long building name | Initial method 0.118, below the range for follow-up |
| vacuum-1 | Run the simulator through a room with four chairs | Initial method 0.077 |
| treasure-2 | Try a new hunt and get a second route check | Restriction 0.220, above the 0.2 ceiling |
| meters-1 | Recreate rollover with two readings near zero | Test case 0.798, below 0.8 despite developer assignment at 0.905 |
| mosaics-1 | Reproduce the border problem with four tiles | Test case 0.270 and developer assignment 0.253 |
| auctions-1 | Check the current lot against a printed list | Product alone uncertain at 0.516 and developer verification 0.509 |
| mosaics-2 | Try four quarter turns and send a screenshot | Product alone 0.350 and developer verification 0.746 |
| poetry-2 | Paste a stanza with a blank line and report the exact input | Product alone 0.338 and developer verification 0.745 |

## Cost of staying silent

The revised detector asked follow-up questions on 22 of 32 product controls, up from six. None generated a review message. Their median decision time rose from 140 to 259 ms. These product controls accounted for 16 of the 25 extra provider requests and 5,168 of the 9,498 additional input tokens. The other 28 controls and four standing instructions or corrections required no follow-ups in either version.

| Measure | First revision | Second revision |
| --- | ---: | ---: |
| Logical requests | 119 | 144 |
| Questions | 910 | 983 |
| Input tokens | 97,549 | 107,047 |
| Estimated USD per 1,000 prompts | 0.10161 | 0.11151 |
| Median / p95 milliseconds | 147 / 322 | 238 / 351 |

At the [assumed rate](pricing.md), the estimated increase per 1,000 prompts was $0.00989 (95% interval $0.00827 to $0.01161). The upper endpoint exceeded the $0.01 limit. The paired p95 increase was 29 ms (−39 to 79), within the 500 ms limit. All 192 attempts finished within five seconds apiece and used 204,596 reported tokens together. Request counts exclude internal retries. Latency excludes startup and unrelated hook work.

## Replay

The [runner](live-discovery.ts) used independent Gemini Decision 2 calls in alternating order. The [revision protocol](mixed-actor-protocol.md) records both learning source fingerprints and the baseline adapter. The [ledger](actor-holdout.json) records all scores and timings. The run used Bun 1.4.4 and package 0.12.0 on a working tree following `e0e29f4`, December 17, 2026. The runner SHA-256 was `d8ccd83b6b75b8dd5abcb539db571c058a6664f4bc07708083b97b5dbcaefe81`.

From the repository root, [offline replay](feature-holdout-report.ts) checks the ledger hash, study inputs, every provider request digest, score counts, complete batch consumption and handoff decisions before recomputing the paired intervals and target.

```sh
bun --no-env-file evals/session/feature-holdout-report.ts actor-holdout
```
