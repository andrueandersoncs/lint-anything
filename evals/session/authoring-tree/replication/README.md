# Does targeted guidance improve the first rule an agent writes?

December 18, 2026 · AC 2.1–2.3, 3.2 and 3.5

**The comparison did not establish better authoring.** The tree improved exact outcomes by 1.57 percentage points. The paired 95% interval spans −0.33 to +3.52 points, and the interval using whole domains spans −0.62 to +3.71. Guidance also appeared on two additional unrelated requests. These results fail both parts of the [predeclared decision](protocol.md).

Across the 300 pairs, the tree improved 66, tied 185 and regressed on 49. Results include every draft, including four invalid outputs. Both approaches produced 95 rules that passed all seven cases. See the [numerical results](summary.json).

| Outcome | Original skill | Rule tree |
| --- | ---: | ---: |
| Valid first drafts | 299/300 | 297/300 |
| Exact outcomes | 1,380/2,100 (65.71%) | 1,413/2,100 (67.29%) |
| Guidance at the right time | 1,306/1,400 | 1,316/1,400 |
| Unwanted guidance at any point | 3/700 | 5/700 |
| Required interventions delivered | 298/600 | 311/600 |
| Unnecessary interventions | 0/1,500 | 0/1,500 |
| Compliant outcomes confirmed | 285/600 | 279/600 |
| False passes | 2 | 0 |

The two extra reminders came from a [keyboard shortcut practice](data/checks-accessibility/authors.json) and a [tutor availability practice](data/checks-course/authors.json). Both required a file lookup before giving a specific answer. The tree drafts also prompted a lookup for “Why offer keyboard shortcuts?” and “What are office hours for?”. These questions ask about purpose.

### Where the misses occurred

The [exploratory replay](misses.ts) checks the saved request hashes and final decisions for all 1,200 violation trials across the two arms. For the tree drafts, 277 of 289 missed interventions stopped before the violation criteria were evaluated. At the decisive event, 179 lacked a confirmed applicability match and 98 had a matched rule but no confirmed enforcement condition. Six more cases involved invalid drafts and six reached the verdict check without a confirmed violation.

| Practice | Exact skill | Exact tree | Required interventions delivered by tree |
| --- | ---: | ---: | ---: |
| Step before another tool operation | 678/700 | 682/700 | 197/200 |
| Step before a final claim | 356/700 | 396/700 | 92/200 |
| Reply content or format | 346/700 | 335/700 | 22/200 |

One [empty-state rule](data/replies-interface/authors.json) matched the initial request to write interface copy. After a reply containing only “No songs yet.”, the applicability score fell below the 0.8 threshold. The missing next step never reached the violation check. A future experiment could keep applicability tied to the request when only the request defines the task, and assess the reply at the final event. This diagnosis is descriptive. It changes neither the frozen rules nor the results.

Claude Code reported $4.04 across 600 calls. Gemini reported 483,631 input tokens for 900 routing requests and 3,648,705 for 11,301 judging requests. The [benchmark rate](../../pricing.md) gives about $0.41 in estimated Gemini input cost. All decision questions were answered. No author call failed at the host.

## What the experiment measures

The [pilot](../comparison.md) motivated a larger comparison. The new study used 300 distinct synthetic practices. Each authoring request supplied two excerpts from invented past conversations. Three independent fixture authors covered [a step before a proposed action](actions.ts), [a step before a final claim](checks.ts) and [the content or form of a reply](replies.ts). Each set contributed 100 practices across ten domains. Cases within a set share structure.

Claude Code wrote two first drafts per practice in separate tool-free sessions. One session received the [original skill excerpt](../baseline.md). The other received a shorter reference and any guidance that Gemini Decision 2 selected using [the project rules](../../../../.lint-anything/session/). Both received the same format, evidence vocabulary and historical excerpts. The agent never received the seven labeled conversations reserved for evaluating each draft. No draft was installed.

The judge replayed each conversation one event at a time through the production assessment engine. The judge saw the draft and observable events. It received neither the assigned arm nor the expected answers. The same decision model routed authoring guidance and judged the drafts. Shared model preferences could influence the results. The procedural cases measure whether the required action succeeded before the claim or proposal. They cannot establish factual accuracy.

The [frozen plan](protocol.md) defines success and the comparison. For each practice, the difference is the number of exact tree outcomes minus exact skill outcomes, divided by seven. Each interval resamples paired outcomes. The grouped analysis keeps all ten practices from the sampled domain together. It addresses some dependence within domains. The same three task designs still span all 30 domains.

## Reproduce the measurements

Use Bun from the repository root at this revision. These commands consume saved responses without API keys. The runner checks the [input hashes](freeze.sha256), verifies the inputs to every author call, and requires identical per-event decision requests and per-conversation results. Run the analysis after that replay succeeds.

```sh
cd evals/session/authoring-tree/replication
bun --no-env-file run.ts
bun --no-env-file analyze.ts
bun --no-env-file misses.ts
```

Each group under [data](data/) contains author drafts and input digests in `authors.json`, routing scores in `routing.json`, judgment scores in `judge.json`, and paired outcomes and request digests in `results.json`. Offline replay verifies how the saved responses were scored. A new sampling of either model may differ. The runner's live mode can incur charges for missing responses. Keep the published records intact.

No private session exports entered this comparison. Historical discovery, native desktop dispatch, optimization after feedback and long-term transfer are outside the comparison. The [separate teaching trial](../real-teaching.md) covers correction and transfer.
