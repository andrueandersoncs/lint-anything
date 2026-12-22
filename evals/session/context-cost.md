# What does a smaller decision request save?

December 22, 2026 · Gemini Decision 2 · [How contextual matching works](../../docs/contextual-matching.md)

A **match** answers whether a rule applies. A **verdict** checks whether the agent followed it. The session engine can reuse a complete set of match scores when the model, evidence and ordered questions are identical. It still requests a fresh verdict when the time comes to check the response.

**Across 24 exact repeats with the project's 65 rules, the installed hook used 59.1% fewer input tokens and returned 287 ms sooner on average.** Reuse saved two requests per repeat. Each of the twelve changed prompts required fresh decisions.

## Repeating a prompt

The [installed comparison](context-cost-hooks.ts) sends synthetic events to the installed commands for Codex, Claude Code and Antigravity. It uses the actual provider and an isolated checkout for each app. A sequence starts with a prompt, a tool request, its successful result and a final reply. Then a second prompt either repeats the first or asks about pricing. The table measures **just that second prompt**.

| Rules and second prompt | Pairs | Provider calls | Input tokens | Mean elapsed time | Estimated savings per 1,000 prompts |
| --- | ---: | ---: | ---: | ---: | ---: |
| Two rules, repeated | 24 | 72 → 48 | 55,280 → 48,512 | 451 → 435 ms | $0.0282 |
| Two rules, changed | 12 | 36 → 36 | 27,796 → 27,796 | 443 → 430 ms | $0 |
| 65 project rules, repeated | 24 | 96 → 48 | 120,512 → 49,304 | 765 → 478 ms | $0.2967 |
| 65 project rules, changed | 12 | 36 → 36 | 54,388 → 54,388 | 713 → 616 ms | $0 |

For exact repeats with 65 rules, the hook returned sooner in 23 of 24 pairs. The paired 95% interval for the mean difference was 243 to 329 ms. The changed prompts also ran 97 ms faster on average despite making identical requests. Provider and process timing varied enough that the entire 287 ms difference cannot be confidently attributed to reuse. With two rules the repeat difference was 16 ms, with an interval of −4 to 36 ms.

| Installed hook with 65 rules | Repeated pairs | Asking again | Reusing scores |
| --- | ---: | ---: | ---: |
| Codex | 8 | 772 ms | 449 ms |
| Claude Code | 8 | 764 ms | 497 ms |
| Antigravity | 8 | 760 ms | 487 ms |

All 72 paired sequences agreed on guidance, blocking and verdicts. The project runs reused 504 scores across 24 repeated prompts. The two-rule runs reused 48. Each workload separately carried 216 facts through tool and reply events across both runs. A total of 71,208 input tokens were avoided for the 65-rule repeats, worth $0.0071208 at the paid rate. Across the entire five-event sequence, average hook time fell from 2,116 to 1,773 ms and input use fell by 28.1%.

Each pair compares asking again with allowing reuse. Each condition ran first equally often. The baseline clears only the stored prompt scores before the second prompt, outside the timer. Both runs preserve the facts established by graph traversal. Timings cover process launch through exit, including delivery and concurrent learning checks. The [report](context-cost-report.ts) also sums hook time across the five events. It excludes the agent's own response time and the time to run its tools.

The comparison checks every decision, emitted reply, rule disclosure and block. It checks that the provider received identical requests except for the avoided batches, then matches each missing request to the first prompt by payload digest and token count. A carried fact and a reused model answer are counted separately. [Two-rule receipts](context-cost-hooks.json) and [project receipts](context-cost-project.json) preserve measurements for each event.

Each test covers twelve topics with eight repeats and four changes per app. The project test uses this checkout's 65 actual rules and synthetic requests for parser repairs. The two-rule test uses guide and pricing questions. Each comparison holds the task fixed within the pair. The workloads differ, so their difference cannot isolate the effect of rule count alone. These timings describe an exact repeat when it happens. They provide no estimate of how often a user repeats a prompt.

## Removing internal identifiers from a verdict

The [verdict comparison](context-cost-verdict.ts) starts with the drafting rule already applicable. Both inputs keep the reply and the signal that subagents finished. One includes the assignment identifiers, the other leaves them to the graph. Each pair incurs two real requests. This isolates the input change, without attributing a cache hit or reconstructing an earlier version of the product.

| Test criteria | Assignment IDs removed | Pairs | Input tokens | Mean check time | Verdict changes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 1 | 20 | 6,322 → 5,950 | 160 → 158 ms | 2 |
| Original | 40 | 20 | 18,039 → 5,950 | 164 → 153 ms | 3 |
| More specific | 1 | 20 | 6,362 → 5,990 | 147 → 149 ms | 0 |
| More specific | 40 | 20 | 18,079 → 5,990 | 154 → 147 ms | 0 |

The [original test rule](context-cost-verdict.json) allowed a report of legitimate limitations to count as compliance. For some explicit refusals, the compliance score exceeded the 0.20 cutoff for a clear negative. Two previously inconclusive judgments became correct violations after removing the IDs. Three correct violations became inconclusive. Every completion report passed. The shorter requests for one and forty assignments were byte-identical for each reply.

In a [follow-up on the same cases](context-cost-precise.json), the rule asked whether the reply explicitly refused to draft the guide or explicitly reported drafting it. All 80 judgments matched the expected outcome. This was a revision to a test rule. It provides no independent estimate of accuracy on new tasks. Removing 40 IDs saved 66.9% of tokens under these criteria. The mean time fell by 7.4 ms, with a paired interval from −2.6 to 18.8 ms.

## Reading the measurements

[Google's paid rate](https://aistudio.google.com/docs/pricing#gemini-decision-2) was $0.10 per million input tokens with no output charge. Dollar amounts multiply provider-reported tokens by this rate. Billing credits and free-tier use can change the actual charge. A saved request can overlap other checks, so its duration need not equal the time saved by the hook. The 95% intervals resample whole topics 10,000 times with seed 23047. They describe these synthetic cases and do not capture changes in provider load on other days.

Run the following offline to replay the verdicts, verify the paired receipts and recompute the tables.

```sh
bun --no-env-file evals/session/context-cost-verdict.ts
bun --no-env-file evals/session/context-cost-verdict.ts --precise
bun --no-env-file evals/session/context-cost-hooks.ts
bun --no-env-file evals/session/context-cost-hooks.ts --project
bun --no-env-file evals/session/context-cost-report.ts
```

To run fresh trials, build and pack the checkout, supply the Gemini Decision 2 model configuration, and add `--live --out=<new-file>` to the relevant comparison command. Each live run consumes provider quota. The hook runner needs the package archive in the repository root. The project variant reads the current project rules. Use a separate output file per run to preserve the original measurements.
