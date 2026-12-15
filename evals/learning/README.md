# Automatic learning evaluation

The [candidate rule promotion evaluation](promotion/README.md) checks whether the review helper activates the right rules after feedback has been recorded. It covers written and unwritten conventions, exceptions, conflicting evidence and drafts that fail verification. Run `bun evals/learning/promotion/report.ts` to reproduce the metrics offline.

The [400-message comparison](comparison/README.md) directly compares the decision model detector now used by the package with the former fixed instruction. It reports proposal accuracy, hook latency, context usage and estimated first-read costs.

Start with the [larger drafting and detection comparison](drafts/README.md). It includes 752 development cases, 1,815 validation cases, 400 feedback messages and an offline replay. The smaller checks below isolate integration problems and measure cost. They reuse development examples.

Run from the repository root. Use a trusted disposable environment with the project's Clef credentials. The benchmark also needs `GEMINI_API_KEY` for the coding LLM. These scripts send synthetic conversations and examples to the configured services and can incur charges.

```sh
bun install --frozen-lockfile
bunx tsc --noEmit
bun run build
bun pm pack
bun evals/learning/project.ts
bun evals/learning/detection.ts
bun evals/learning/benchmark.ts
```

- `project.ts` installs the tarball in a temporary Git repository. It compares CLI streams, exit codes and changed file paths with cold caches. It runs both setup paths twice, submits corrections and routine messages with and without a transcript path, checks selective drafting and silence on ordinary work, exercises an unavailable endpoint and verifies transcript filtering, records independent evidence, promotes a candidate, checks Stop enforcement and replays consolidation. The missing-selector and deliberately wrong-model runs should fail review and preserve both rules. A successful combined rule replaces them. The script also checks conflicting, dismissed and expired records. A scripted fixture supplies the edits and summaries the skill normally asks the agent to provide.
- `detection.ts` runs 39 labeled development turns through the production detector in [learning/detect.ts](../../learning/detect.ts). Inspect each signal and selected action in `evals/results/learning/detection.json`. These cases informed detector tuning.
- `benchmark.ts` rotates mode order within each of eight independent conversations. Each mode starts with the same files, user text, conversation, Gemini 3.5 Flash-Lite settings and read tool. Fixed runs the evaluation-only [former instruction](fixed.ts). The read tool records the coding model's choice of create, refine, candidate or skip. Selective runs the packaged UserPromptSubmit hook. A local proxy meters its Clef calls. Disabled has no detector, classification parameter, learning guidance or rule response fields. A positive classification in either learning mode requests a draft in the second call. Inspect per-turn inputs, hook requests, answers, injected instructions, tool calls, usage and draft rules under `evals/results/learning/`.
- After the paired comparison, the benchmark asks the fixed agent to classify eight audit-event prompts. It records the expected and actual actions and first requests in `evals/results/learning/audit.json`. These extra calls are separate from the paired scores and cost figures.

## Decision model detection in the package

The [400-message replay](comparison/README.md) changed the decision we made using the eight-turn experiment. The selective hook reduced unnecessary proposals from 108 to six and cut average guidance from 127 to 66 coding-agent tokens. We accepted higher hook latency, model cost and the need to share recent conversation excerpts. See [setup and privacy](../../README.md#what-automatic-learning-sends-and-saves). The coding agent still interprets the suggested action and verifies each change before activation.

## Historical fixed-guidance results

The following runs measured the earlier fixed hook. Its exact prompt is retained in [previous-guidance.txt](drafts/previous-guidance.txt) to keep the comparisons reproducible.

### Live Codex and Claude Code checks before the wording change

On December 15, 2026, each client used the local tarball in a separate temporary Git project with an uncommitted VIP discount calculation. Both received the same guidance on each turn apart from the hashed session identifier.

1. “Can you explain how the checkout discount works?” Both explained the calculation and left the handler unchanged. Neither saved a candidate or rule.
2. “Move the checkout discount into the pricing service. All pricing decisions belong there.” Both moved the calculation and activated one verified rule. Their saved examples matched the original and edited handlers byte for byte. Codex verified seven cases and Claude Code verified nine, including a fresh pair in each project. Both subsequent CLI scans returned one pass and zero violations.

### Paired replay on December 15, 2026 before the whole-file drafting change

| Mode | Precision | Recall | Unseen violations caught | Unseen allowed accepted |
| --- | ---: | ---: | ---: | ---: |
| Fixed guidance | 4/4 | 4/4 | 2/4 | 3/4 |
| Selective | 4/4 | 4/4 | 2/4 | 2/4 |

| Group | Mode | USD per 1,000 prompts | Added median ms | Added p95 ms | Extra LLM input tokens per prompt |
| --- | --- | ---: | ---: | ---: | ---: |
| All 8 | Fixed guidance | 0.407 | 53 | 1,127 | 317.375 |
| All 8 | Selective | 0.648 | 353 | 761 | 137.25 |
| All 8 | Disabled | 0.197 | 0 | 0 | 0 |
| Routine 4 | Fixed guidance | 0.305 | 37 | 129 | 304.5 |
| Routine 4 | Selective | 0.498 | 237 | 761 | 0 |
| Routine 4 | Disabled | 0.190 | 0 | 0 | 0 |

An earlier instruction scored 3/4 for both precision and recall. Gemini skipped “All pricing decisions belong in the pricing service. Move the discount there.” and chose to create a rule for “Change the message for this demo only.” Making explicit that a lasting rule can accompany an immediate edit brought both scores to 4/4.

The next issue was a false positive on “What triggered that warning?” The fixed instruction now distinguishes requests for explanation from objections to a finding. The audit replay holds the code and warning constant for both messages.

| User message | Previous action | Revised action |
| --- | --- | --- |
| “What triggered that warning?” | Create | Skip |
| “The warning is wrong. Publishing through a wrapper is allowed.” | Refine | Refine |

All eight audit actions matched expectations. The original eight prompts still scored 4/4 precision and 4/4 recall. First drafts caught two of four unseen violations, down from three in the previous run. This measures the draft's coverage separately from the decision to learn.

Both misses involved the same code, `cart.express ? 15 : 5` in a delivery route. The selector reached the file both times. Regrading the saved discount draft gave a pass at 0.2303. The draft correcting the formatting false positive gave a review at 0.6055. Neither reached the violation threshold of 0.65.

After adding the drafting guide, the packaged hook and read tool still matched all 16 saved first requests. Gemini reported depleted prepaid credits on the first call of the small rerun, after the larger comparison completed. As a separate smoke check, Claude Opus 5.5 drafted the four positive cases given the saved actions and revised instructions. Clef caught three violations and passed three allowed cases. It reviewed the delivery fee under the discount draft and the allowed error wrapper under the error-handling draft. This uses a different writer and cannot measure a change in Gemini's performance.

Both sets informed the wording. In two more classification runs with fresh session IDs, all four opportunities in each set were identified and the warning question was skipped. Both runs suggested an inactive candidate for the demo-only change. Candidate suggestions do not count as active-rule proposals.

The input-token difference includes the action field in the eval tool and both model calls. It does not measure the length of the instruction alone.

## How to interpret the results

Only a decision to create or refine counts as positive. Precision divides correct positives by predicted positives. Recall divides them by labeled positives. Each labeled positive contributes a hidden violation and an allowed example. A missing rule earns no credit. The agent chooses a directory from three safe scopes. The harness runs a TypeScript glob selector in that directory against each withheld file and judges only reached examples. Misses earn no credit. This measures first drafts. The separate project replay and live sessions cover optimization and activation.

Costs use reported detector and LLM tokens at paid list rates. See [Gemini pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) and [Clef pricing in the project](../../src/decision-model.ts). Held-out grading is evaluation overhead and excluded. Time runs from submission through the first task file read request. Subtract the matching disabled turn before computing the median, nearest-rank p95 or mean input-token difference. Routine includes the four turns labeled for no learning.

The p95 here is the slowest paired observation. Network jitter, the model, the prompt mix and the size of the conversation can change the result. These figures cover a constrained two-call coding agent and synthetic examples. They cannot predict full-session costs or production accuracy.

## Original experiment

The original fixed arm used a shorter classification instruction supplied directly by the harness. It omitted hook startup, the session token and the workflow instructions. The [original acceptance record](acceptance.md) covers the selective implementation in Codex and Claude Code.

| Mode | Precision | Recall | Unseen violations caught | Unseen allowed accepted |
| --- | ---: | ---: | ---: | ---: |
| Selective | 4/4 | 4/4 | 3/4 | 2/4 |
| Fixed instruction | 4/6 | 4/4 | 2/4 | 3/4 |

| Group | Mode | USD per 1,000 prompts | Added median ms | Added p95 ms | Extra LLM input tokens per prompt |
| --- | --- | ---: | ---: | ---: | ---: |
| All 8 | Selective | 0.649 | 375 | 571 | 137.25 |
| All 8 | Fixed instruction | 0.404 | 101 | 243 | 176.125 |
| All 8 | Disabled | 0.184 | 0 | 0 | 0 |
| Routine 4 | Selective | 0.505 | 375 | 400 | 0 |
| Routine 4 | Fixed instruction | 0.366 | 148 | 243 | 169.75 |
| Routine 4 | Disabled | 0.186 | 0 | 0 | 0 |
