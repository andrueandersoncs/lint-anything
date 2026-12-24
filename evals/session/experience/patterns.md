# Does a better match improve the graph?

December 23, 2026 · Baseline `8f47008` · Gemini Decision 2

The [follow-up investigation](graph-maintenance.md) repairs the blocked cases below, replaces sentence-based splitting with tests against examples and measures transfer to another agent.

**We now test a proposed question in the graph that will use it.** See [the authoring guide](../../../docs/manual/session.md#check-the-matching-graph) for the review inputs and [one distinction per match](../../../docs/contextual-matching.md#one-distinction-per-match) for the design.

## What changed in the starter rules

Two roots used to decide independently whether the user wanted to author a lint-anything rule. Both accepted a request to fix an ESLint plugin. The live matcher sent the word “ESLint” to the model. Each question also described several operations, including fixing an incorrect finding. Both parents opened and the children each recognized part of the request.

We moved tool identity to [one parent](../../../.lint-anything/session/la-author.md). The next decision distinguishes authoring, replaying examples and consolidation. In the authoring branch, [the project content instruction](../../../.lint-anything/session/la-files.md) gives guidance and can open a further check for a new or changed requirement. An erroneous finding under an existing policy is a separate case. The [session instruction](../../../.lint-anything/session/la-session.md) can be reached through authoring or testing.

| Request | Earlier delivery | Revised delivery |
| --- | --- | --- |
| Fix an ESLint plugin rejecting a permitted alias | Project rule authoring and false alarm repair | Neither |
| Let virtual warehouses omit a previously required field | Project rule authoring, optimization and false alarm repair | Authoring and optimization. The old check was correct under the old policy. |
| Test event traces in a session draft | Project file replay helper | Session review helper |

The [45 synthetic prompts](../pattern-examples.json) preserve the expectations and previous deliveries. Each prompt lists required instructions and optional ones. Every other instruction counts as extra. We reused these examples during development. Results measure regression coverage. They do not estimate accuracy in user sessions.

| Prompts | Required deliveries before → after | Extra deliveries before → after |
| --- | --- | --- |
| 33 comparison requests | 44/50 → 47/50 | 5 → 1 |
| 12 follow-up requests | 15/15 → 15/15 | 2 → 1 |

The comparison still missed consent guidance once and guide conversion twice. Both sets had one extra finding diagnosis. Both versions used a 16,000-character limit. [Replay](../pattern-delivery.ts) checks the actual guidance in Codex, Claude Code and Antigravity response envelopes using the same [recorded decisions](../pattern-delivery.json). It fails on a lost correct delivery or a new extra. The host adapters agree. These are synthetic events, without live agent or desktop interaction.

## What blocks activation

* The deterministic checks catch identical sibling conditions, guaranteed inherited facts and missing contrasts. For a choice of parents, every incoming path must supply a fact before exact repetition is certain. A prior event or a choice inside a guard may leave the fact unresolved.
* The [learning graph](../../../session/learning-rules.md#pattern) asks about multiple decisions, instructions inside conditions, inherited facts, exclusion lists and missing common parents. The model sees the proposed structure at authoring time. Ordinary contextual matches still see the current event and their own question. A semantic judgment can be wrong. The checks do not prove exhaustiveness.
* [Structural replay](../pattern-quality.ts) detected overlapping authoring roots and defects in two former child conditions. It accepted the 11 changed packaged nodes, the example hierarchy, and a legitimate child in a new document example. It flagged two reimbursement cases missing a common parent and a memo check that repeated an ancestor. The [recording](../pattern-scores.json) contains 70 ordered batches and 48,761 input tokens across both revisions and controls.
* [Installed instruction review](../pattern-review.ts) gives a compound and a local question the same answers on the examples. Only the local one survives. It also exercises a repair without submitted alternatives, a missed positive on an existing instruction, invalid final labels and a repeated question in a guard. [Shared parent review](../pattern-paths.ts) tests a changed scope, a dropped disclosure, missing and incorrect labels, and a node that both gives guidance and opens two children. Both studies use scripted scores on each of the three installed harnesses.

## What the measurements exclude

The packaged graph retains the earlier 289 event labels. The live unchanged-graph control passed **316 event labels and 26 additional applicability labels** across 194 traces, 208 distinct prefixes and 34 nodes. It made 336 provider requests for 672 calls through the review cache, with 255,505 input tokens and no provider cache hits. One cold run took 11.93 seconds. This measures replay, excluding the separate structural checks above. The [four earlier research panels](verdicts.md) retained their five known misses on finding reports and exit status explanations.

Some changes looked sensible in isolation and failed when combined. A wider experimental rewrite produced 28 unexpected event labels and one incorrect neighboring decision. Adding more explanatory text to three guidance bodies changed compatibility and verdict scores, causing six event errors and one peer error. Neither edit shipped. For history-based drafts, asking the scope and sequencing questions through `when.match` separated them from ordinary match batches. This preserved the signed-archive example and correctly handled a dry run before publishing. Those historical guards are no longer accepted. Use contextual nodes with a single `match` and replay the affected paths.

Full structural audit flags ten other packaged nodes, including the history root and branches for inspection and learning. They remain visible for review. An edit must clear its affected paths. Existing labeled failures still block promotion. The development checkout includes additional project-specific instructions. Its audit found 11 existing event failures and three previously ungraded decisions that returned unknown, including two command suggestions when running a source file directly. The new contrast labels remain in the suites. Zero missing contrasts means the distinctions have examples. The failures are reported separately.

## Repeat

From the repository root the following commands use only recorded or scripted model decisions. The installed checks require a built package and local Git history.

```sh
bun run build
bun pm pack --ignore-scripts --quiet
bun --no-env-file evals/session/pattern-quality.ts
bun --no-env-file evals/session/pattern-delivery.ts
bun --no-env-file evals/session/pattern-review.ts
bun --no-env-file evals/session/pattern-paths.ts
bun --no-env-file evals/session/experience/review-cache.ts --recorded
```

Use `--live` in place of `--recorded` for a fresh paid packaged control. The [local runner](../regression/local.ts) tests the current implementation before reconstructing older experiments with their original review questions and suites. Results of those historical reproductions describe their historical versions.
