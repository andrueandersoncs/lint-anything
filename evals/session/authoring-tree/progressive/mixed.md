# Learning invitations inside product requests

December 18, 2026 · Partial AC 3.1 · Gemini Decision 2 · Bun 1.4.4 · package 0.12.0 at `df3eac1`

**One more verification request received an invitation. Three of four reporting requests still missed.** Keep this experiment in evals. The [frozen comparison](mixed-protocol.md) tested two changes together. On uncertain method scores with strong developer verification, ask a second set of [questions](mixed-questions.ts) about reporting and checking. When more than 16 instructions are known, use the existing relevance screen before judging novelty jointly. This screen normally runs only on overflow.

| Review guidance from learn() | Baseline | Both changes |
| --- | ---: | ---: |
| Independent reporting requests | 1/4 | 1/4 |
| Independent verification requests | 3/4 | 4/4 |
| Product-only twins | 0/8 | 0/8 |
| Waived, withdrawn or one-off | 0/8 | 0/8 |
| Development · release mixed requests | 1/4 | 4/4 |
| Development · release index requests | 2/2 | 2/2 |
| Development · release product alone | 0/1 | 0/1 |
| Earlier live discovery and mixed requests with empty memory | 145/154 | 145/154 |
| Earlier controls with empty memory | 0/242 | 0/242 |

The [eight independent families](mixed-pairs.ts) used 64 release rules, including 32 with criteria. Only queue-resume changed, after screening which instructions could apply to duplicate output checks. The gain of 12.5 percentage points has a paired 95% percentile interval of 0 to 37.5 points, using the exact distribution for resampling eight whole families with replacement. No fresh case reached the new method follow-up. Palette, feed-fields and default-port scored 0.175, 0.116 and 0.047 on developer verification. A user may prescribe the evidence to include in a reply without prescribing how to verify a change. The two [release handoffs](../release/learning.md) passed that gate and benefited from the follow-up. All 396 earlier outcomes were unchanged because neither new branch ran on them.

The 24 independent prompts cost 45 logical requests and 124,266 input tokens at baseline, versus 54 and 132,241 with both changes. At the [assumed rate](../../pricing.md) that is $0.01243 versus $0.01322. These totals include shared inputs in both arms. The [recording](mixed-pairs-scores.json) contains 60 distinct requests and 187,909 tokens. The relevance screen adds a sequential step. Timings were unavailable.

## Development probes and limitations

* Replacing all three mixed questions lost seven previous matches across tickets-1, rehearsal-1, telegraph-1, wildlife-1, treasure-1, aquarium-1 and poetry-1. Replacing just the method question gained poetry-2 but lost treasure-1. Both replacements recovered only the order handoff with the full graph.
* [Rewording novelty](mixed-novelty.ts) alone missed the receipt handoff and both comparisons. Moving the human request last missed the order handoff and receipt comparison. Both variants classified the 24 earlier desktop novelty examples correctly with their original short lists.
* [Screening potential overlaps](mixed-related.ts) recovered all six release methods in isolation and suppressed all six with a matching principle added. A subsequent check prepended the release rules to 24 [desktop examples](../../desktop-novelty-cases.ts). It kept all 12 covered cases quiet and detected 11/12 new methods, missing backup-a. Incorrectly removing a relevant instruction can invite a duplicate.

The [runner](mixed.ts) calls the actual learning function in an isolated temporary project. Its decision adapter substitutes questions or narrows the comparison input using real recorded scores. The [earlier](../../mixed-actor-known.json) and [actor](../../actor-holdout.json) ledgers supply verified request digests. The [release cache](../release/learning-scores.json) supplies unchanged packed requests. The [development recording](mixed-scores.json) and [independent recording](mixed-pairs-scores.json) store new batches separately. Only synthetic prompts reached the provider. Measurements end at guidance. They do not establish successful extraction, verification, activation or installed hook latency.

## Offline replay

```sh
d=evals/session/authoring-tree/progressive
bun --no-env-file "$d/mixed.ts" replay pairs
bun --no-env-file "$d/mixed.ts" replay known
bun --no-env-file "$d/mixed.ts" replay known pilot
bun --no-env-file "$d/mixed.ts" replay known focused
bun --no-env-file "$d/mixed-pilot.ts"
bun --no-env-file "$d/mixed-novelty.ts"
bun --no-env-file "$d/mixed-novelty.ts" replay reorder
bun --no-env-file "$d/mixed-related.ts"
bun --no-env-file "$d/mixed-related.ts" replay desktop
```
