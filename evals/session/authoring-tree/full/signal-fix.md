# Why the live invitations disappeared

Installing the 37 trial rules suppressed all three method invitations seen without the tree. Two independent checks in [session learning](../../../../session/learning.ts) explain the losses. A small follow-up restored all three invitations in these fixtures. **Two of the three then received complete helper instructions** in a simulated handoff.

We ran the registered Codex hooks in disposable projects with helper binaries and no skill prose. We reused the two procedural prompts, greeting and explicit refusal from [the original probe](signals.json), added a single request to include a confidence interval, and forced a duplicate root condition before SessionStart. Gemini Decision 2 classified both procedural prompts as compound. Identical decisions were reused across conditions.

| Trial | Compound invitations | Single invitation | Complete extraction and recording guidance after adaptation |
| --- | ---: | ---: | ---: |
| No tree | 2/2 | 1/1 | 0/3 |
| Frozen tree | 0/2 | 0/1 | 0/3 |
| Split package paths | 0/2 | 1/1 | 0/3 |
| Also summarize all novelty comparisons | 2/2 | 0/1 | 2/3 |
| Summarize compound comparisons only | 2/2 | 1/1 | 2/3 |

1. **Screening.** Nine instructions contain a path such as `node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/history.js`. The [email filter](../../../../session/privacy.ts) rejects that token. One rejected principle stops the entire handoff. Setting `pkg=node_modules/@andrueandersoncs/lint-anything` separately and calling `bun "$pkg/skills/lint-anything/scripts/history.js"` cleared all nine without changing screening.
2. **Size.** Compound novelty needs a single comparison across all 32 instructions. After the path change the two inputs measured 40,427 and 40,451 bytes. Both cross the 24,000-byte limit at the 18th alphabetically ordered instruction. Neither made a novelty request. Using each active rule's match and compliance criterion for this comparison reduced the inputs to 10,071 and 10,095 bytes. Full bodies still passed through screening. Shortening single-method comparisons too lost the confidence-interval invitation. The follow-up judgment scored 0.737 for an additional action, below 0.8. Full bodies fit in two batches for that request.

**Delivery is separate.** The real hooks returned no translated bodies on these inputs. An eval-only adapter recognized the two exact hook templates and appended installed instructions if the whole replacement fit in 4,000 characters. That combined cap is a trial choice. Production budgets the rule bodies separately. Both compound handoffs took 3,659 characters each. The timing request also produced an artifact-learning alert, pushing the combined handoff to 4,565 and leaving its skill reference unresolved. Every SessionStart gave a maintenance signal. The adapter supplied maintenance guidance in all four installed trees. Neither negative request received guidance in any trial.

These are diagnostic examples, including a revision after observing a regression. Summaries may hide existing obligations. This probe cannot establish duplicate detection, agent follow-through, or performance on other hosts. It ran no extraction or recording and imported no history. The [script](signal-fix.ts) rebuilt only the two summary variants in disposable projects. [Results](signal-fix.json) separate hook and adapted deliveries. The [24 recorded requests](signal-fix-scores.json) used 42,255 input tokens in total.

Replay from the repository root with dependencies installed. The first two commands prepare the local archive if needed. Replay uses the saved scores and requires no model credentials.

```sh
bun run build
bun pm pack
bun --no-env-file evals/session/authoring-tree/full/signal-fix.ts
```
