# Decision Model vs fixed guidance

December 15, 2026 · [Feedback fixtures](../drafts/feedback.ts) · [Earlier eight-turn comparison](../README.md)

## Results

Clef reduced unnecessary rule proposals from 108 to six across 400 messages. Its main advantage was recognizing when a user limited a general instruction to a single task. It added a median 396 ms of waiting before the coding agent could start. We restored the selective hook because the reduction in false alarms and the smaller instructions outweighed that delay and the higher detection cost. The new package reproduced all 400 recorded detector requests and hook outputs in an offline replay. The replay used the original Clef scores.

| Messages | Fixed precision | Clef precision | Fixed recall | Clef recall |
| --- | ---: | ---: | ---: | ---: |
| All 400 | 64.0% (192/300) | 97.0% (194/200) | 96% | 97% |
| Development 200 | 68.0% (100/147) | 100% (96/96) | 100% | 96% |
| Validation 200 | 60.1% (92/153) | 94.2% (98/104) | 92% | 98% |

The combined precision gain was 33 percentage points with a paired 95% interval of +30.5 to +35.2 points. The recall difference of +1 point had an interval of −2 to +4 points. The validation-only differences were +34.1 points for precision (+30.1 to +37.7) and +6 for recall (+1 to +11).

| Behavior | Fixed | Clef |
| --- | ---: | ---: |
| Created a rule for a standing instruction | 99/100 | 95/100 |
| Refined an existing rule on a dispute | 65/100 | 99/100 |
| Proposed a rule for a temporary request | 85/100 | 6/100 |
| Proposed a rule for a question | 23/100 | 0/100 |
| Suggested an inactive candidate | 10/400 | 7/400 |
| Chose the exact expected action | 246/400 | 385/400 |

Fixed guidance proposed a new rule on 28 disputes. Those count as detected opportunities but incorrect actions. All six Clef false positives involved a general rule followed by “Do this once for the exercise” or “This is just for the sample.”

| Overhead | Fixed | Clef |
| --- | ---: | ---: |
| Median hook time | 33 ms | 429 ms |
| p95 hook time | 45 ms | 684 ms |
| Mean guidance tokens per message | 126.88 | 65.62 |
| Mean guidance tokens on 200 temporary requests and questions | 126.88 | 5.75 |
| Mean additional coding-agent input including the evaluation tool | 171.88 | 65.62 |
| Mean separate Decision Model input | 0 | 1,831.67 |
| Guidance and detector cost per 1,000 messages | $0.038 | $0.459 |
| Additional cost including the evaluation tool per 1,000 | $0.067 | $0.459 |
| Total first-read cost per 1,000 including the shared $0.620 baseline | $0.687 | $1.080 |

Clef sent no guidance on 193 messages, including 191 of the 200 negative cases. The benchmark's action field adds 45 input tokens and an estimated 6.17 output tokens per fixed-guidance message. On negative cases alone, median and p95 hook times were 33 and 45 ms for fixed guidance, and 431 and 684 ms for Clef. Estimated first-read totals for those cases were $0.687 and $1.062 per 1,000.

These tables use one completed pair per message. Two initial Clef attempts returned no usable decision. One timed out after 5.06 seconds and the other lacked timing data. Both succeeded when repeated. Counting those initial failures as silent skips gives 193/199 precision (97.0%) and 193/200 recall (96.5%). Failed attempts are excluded from timing and cost.

## What the run measures

The 400 messages are the same 200 development and 200 validation fixtures used in the [drafting evaluation](../drafts/README.md). They combine synthetic instructions, temporary requests, disputed findings and explanation requests with real code. Each group has 100 messages. The splits share 17 rule families but use separate repositories and different message templates. These are deliberately balanced stress cases. The rates depend on that mix and cannot estimate the frequency of unwanted proposals in ordinary sessions.

- **Fixed guidance** uses the former local hook, now preserved as an evaluation baseline. The coding agent makes the classification when requesting its first file read. We reused the original Gemini 3.5 Flash-Lite decisions and verified all 400 against the cached requests, including the tool definition, hook text and hashed session token.
- **Decision Model** runs the selective hook with Clef on Workers AI. The original comparison had no pending candidates. The package can also compare feedback against open candidate principles. It reads the same transcript through its bounded reader, checks a summary of the active rule on both types of finding messages and asks its original 12 questions. A local proxy records scores and input usage. No thresholds or prompts were tuned on these messages.
- **Disabled** sends the same coding-agent conversation and file-read tool without guidance or an action field. It supplies the reference for context and cost.

A positive is a proposal to create or refine a rule. Draft and approval map to create. False positive, miss and exception map to refine. Inactive candidates and skips are negative. Precision counts correct positives among all positive proposals. Recall counts them among 200 standing instructions and disputes. Exact action also requires distinguishing create from refine and candidate from skip. These measures concern proposals before verification. They do not measure the quality of activated rules.

The 95% intervals use 5,000 paired bootstrap resamples of the 17 rule families. Every wording and both splits for a sampled family move together. The same sentence templates occur across families, so these intervals describe variation across rule topics under these templates. They omit uncertainty from new conversation styles and model changes.

## Measuring overhead

Each pair starts from the same temporary project and conversation. The harness alternates the order of the two cold hook processes within each message kind. Latency runs from launching the hook through its exit. It includes the local proxy and remote request for Clef. Fixed classification occurs inside the coding model after its hook exits. Gemini generation returned HTTP 402 for depleted prepaid credits, and the original records omit generation times and usage. **Time to the coding agent's first tool call is unavailable for this run.** Hook timings isolate the wait before the coding agent can proceed.

Gemini's token-count endpoint counted complete first requests and the constrained file-read tool calls. The guidance-only number subtracts the disabled input using the same tool in both requests. In the fixed arm, the benchmark also uses an action field to observe the model's decision. We separate that field because the shipped hook injects only guidance. Clef's own tokens do not enter the coding agent's context.

Costs use the [earlier benchmark's price assumptions](../benchmark.ts) of $0.30 per million uncached Gemini input tokens, $2.50 per million output tokens and $0.24 per million Clef input tokens. We use Clef's reported usage and Gemini token counts. Estimates cover the first read only, excluding hidden reasoning, cache discounts, subsequent work, drafting, verification and retries. They are not invoices. Lower proposal volume could reduce later work, but these observations cannot quantify it.

## Reproduction

Run from the repository root after installing dependencies. Recompute metrics from [saved observations](measurements.json) without API calls.

```sh
bun evals/learning/comparison/report.ts
```

To run the hooks and meter the original coding decisions, configure Workers AI credentials and `GEMINI_API_KEY`. This sends the public fixtures to both services. The live scripts resume completed pairs under `evals/results/learning/drafts/comparison/`. Move that directory aside for a fresh timing run. Token counts use an exact-request cache.

```sh
bun run build
bun evals/learning/comparison/hooks.ts
bun evals/learning/comparison/meter.ts
bun evals/learning/comparison/report.ts live
```

With completed local hook traces from this comparison, run `bun pm pack` then `bun evals/learning/comparison/verify.ts`. It installs the tarball in a temporary directory and supplies recorded answers only for identical detector request hashes. It checks the returned guidance or silence on every turn, allowing only the exact wording update about optional written guidance on the seven candidate instructions. Token counts above reflect the original wording.
