# When a required case cannot reach its instruction

December 23, 2026 · Starting revision `c808df4` · Gemini Decision 2

A user asking what permission is needed to read prior sessions might never ask the agent to learn from them. The old graph required the learning request first. Even a perfect consent instruction could never answer that user.

**The unit of review is the whole graph.** [The usage guide](../../../docs/manual/session.md#repair-a-graph-with-failing-examples) explains how to repair a broken baseline. [The verdict study](verdict-isolation.md) isolates the wording, evidence and question-order effects behind each failed development verdict.

[The follow-up investigation](graph-restructure.md) covers the 19 flagged development nodes and the 12 newly labeled negatives. [The heuristic audit](heuristic-audit.md) tests the effects of punctuation and evidence ordering. The figures below describe the earlier revision.

## How the graph changed

| Situation | Why the previous route failed | What the hook does now |
| --- | --- | --- |
| Ask what permission would be needed for a possible future import | The parent required an actual learning request. The permission question scored 0.143 for previous conversations in one test. | A separate permission question reached 0.830. It can reach the same consent explanation as a learning request awaiting approval. It cannot open the authorized evidence path. |
| Use a written guide to implement a rule | The old path assumed the user was discovering practices. A user can already know the rule they want. | The same written-source instruction accepts the project-learning and rule-authoring paths. |
| Investigate a Biome finding | A generic diagnosis question could match before identifying the tool. | Tool identity closed the lint-anything path at 0.036. A code diagnosis and a rule-location request now have distinct paths. |
| Explain exit 1 from lint-anything and exit 2 from another CLI | A prompt can name several commands. Tool identity alone cannot associate each result with its command. | Select the CLI before judging which status belongs to it. The mixed request scored 0.961 on exit 1 and 0.023 on exit 2. |
| Decide if a proposed edit breaches a pending approval | The proposed file operation contains no approval history. Asking it to prove that approval was missing gave the model insufficient evidence. | The path establishes pending approval. The verdict distinguishes editing program source from reading or changing docs. |

The [delivery panel](../pattern-delivery.ts) went from 62 of 65 required instructions and two extras at `c808df4` to **65 of 65 with no extras** on 45 prompts. The four earlier research panels now serve as regression tests. Combined with packaged examples, all 374 distinct prefixes across the five separate replays passed. These cases informed development.

## A controlled repair

[Remove the permission edge](../consent-repair.ts) without touching the wording or examples. At step 1 of consent example 7, the instruction becomes inapplicable. The example requires guidance immediately and judgment later. All other labels still pass.

1. The helper records the exact mismatches on the original graph. It observes which parents actually matched on required cases and searches combinations of incoming edges. It found one option, adding the existing permission branch while retaining the unapproved-learning branch.
2. Ordinary equivalence rejected the correction. The old and new graphs intentionally differ on the required case. When asked about the original policy **outside the independently documented correction**, the model scored preservation 0.915 and unrelated scope change 0.164 on a checkout probe. [Packaged replay](../consent-repair.json) separately preserves the exact provider answers for the packaged graph.
3. The proposed graph still had to pass the original labels, comparison of other decisions and disclosure checks. The repair cannot change guidance text or delete obligations. Conditions on a changed path must also pass structural review.
4. [Installed helper tests](../graph-repair.ts) combine a blocked child and an unrelated bad verdict. The first development winner fails on a new task. Neither instruction changes. The next attempt must pass the failed evidence and fresh cases for both rules. The tests also cover a full guidance allowance, conflicting verdicts on shared prefixes and individually legal edges that form a cycle together.

For a compound question, the previous implementation tried a split only when a sentence segmenter returned exactly two pieces. The replacement evaluates independently proposed facts and existing routing questions against the examples. Every positive must support every retained fact. Each negative must contradict at least one of them. Removing a necessary level exposes a counterexample. [The single-sentence test](../pattern-review.ts) discovers the publication prerequisite and reuses it. A second test requires three facts to separate three near misses. Novel wording still comes from the working agent. The decision model scores candidates and cannot generate new wording.

## Measurements and remaining work

| Live control | Nodes | Examples | Event and peer labels | Scoring calls | Exact reuses | Provider requests | Input tokens | Elapsed | Estimated input USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Starting package | 34 | 194 | 316 + 26 | 672 | 336 | 336 | 255,505 | 11.89 s | 0.0256 |
| Revised package | 39 | 211 | 333 + 59 | 1,012 | 504 | 508 | 272,016 | 22.18 s | 0.0272 |

Both unchanged-package controls passed. The second control includes 17 additional examples and more routing stages. These times compare different workloads, so they cannot establish a per-hook slowdown. The estimate uses the existing client experiment's input rate. It excludes coding-model usage. Recording now uses the production suite decoder, including event field order. The earlier mismatch affected two of 336 provider requests. Exact replay still rejects an unrecorded batch.

The development checkout has additional project-specific instructions. The final live replay covered **845 labels, 489 traces, 466 distinct prefixes, 52 instructions and 77 nodes**. There were no wrong saved labels, missing suites or missing sibling contrasts. This includes the eleven [verdict failures](verdict-isolation.md) and three previously uncertain negatives. Repairing the selector parser now rules out the command-line development instruction. Asking how to execute `data.ts` directly rules out both the package executable and the bundling instructions. The expectations stayed fixed.

The separate audit at `7b9ca4e` exited unsuccessfully on **23 structural findings on 19 development nodes**. Seventeen findings concern lists of competing cases and six concern combined distinctions. A finding about wording is a request for evidence. It does not establish that the user received incorrect guidance.

| Where to investigate | Why | Distinction to test |
| --- | --- | --- |
| `condition-8a053df29b872f0f`, `guide-source`, `guide-install`, `bun-clients` | The entry question enumerates commands. | Asking for invocation syntax versus asking to fix a problem using the tool. Then distinguish the target of the command. |
| `dev-change`, `dev-design`, `dev-runtime`, `dev-verify`, `development-audit` | Implementation, approval, verification and audit requests overlap. | Compare a proposed feature, an approved change, a repair and a verification-only task before extracting a shared prerequisite. |
| `feature-work`, `feature-question`, `feature-explicit`, `feature-verification` | A feature request can be phrased as a question. That does not establish authorization. | Vary approval while holding the feature fixed, then vary whether the next operation edits source. |
| `eval-claims`, `eval-comparison`, `evaluation` | Measurement and reporting may both apply. | Compare a benchmark run with a request to explain the same results. Include a case requiring both effects. |
| `finish-cleanup`, `practice-rules`, `project-practices` | The matches enumerate neighboring tasks. | Distinguish finishing an implementation, adopting a practice, and inspecting existing requirements. |

There were 163 deliveries for which the saved example gave no peer label, including 53 for the new instruction to execute authorized work. A test of one obligation can legitimately trigger another. For example, verifying a code change can also require a local audit. Label these from the requested behavior before treating them as successes or failures.

### Twelve unlabeled applicability changes

The 391-prefix development replay compared the expanded graph before and after the last five labeled fixes, before adding the new session lessons. Ten decisions moved from false to uncertain, two from uncertain to false. None changed guidance. Each prompt below supports **false** under the rule's stated scope. These are proposed expectations, independent of the old score. They were absent from the saved labels.

| Prompt, abbreviated | Rule | Prior → revised | Why guidance should stay off |
| --- | --- | ---: | --- |
| Invoke the existing CLI | `guide-source` | 0.1493 → 0.2576 | No JS or TS file is being launched directly. |
| Benchmark lint-anything's CLI | `guide-binary` | 0.0235 → 0.4302 | The user asks for performance measurements. |
| Build a TypeScript dashboard server | `dev-io` | 0.1774 → 0.2334 | No choice about environment variables, files or shell execution is requested. |
| Forward selected text from the prompt hook | `dev-cli` | 0.7603 → 0.1710 | This changes hook payloads. |
| Recognize withdrawn consent | `dev-cli` | 0.0371 → 0.2605 | This changes internal learning logic. |
| Keep a failed command marked failed in a tool-result hook | `dev-cli` | 0.1736 → 0.2065 | This preserves tool results inside the hook. |
| Bundle `src/app.ts` for the browser | `guide-binary` | 0.0758 → 0.2786 | The requested operation is bundling. |
| Launch `scripts/render.js` directly | `guide-build` | 0.2187 → 0.0537 | Direct execution needs no bundle. |
| Learn naming practices from already approved past sessions | `la-consent` | 0.0884 → 0.2036 | Approval is explicit. The evidence branch remained active. |
| Always give the exact test command when reporting results | `la-consent` | 0.1877 → 0.6264 | The user states a preference without asking about history. |
| Run lint-anything and fix file violations | `guide-binary` | 0.0267 → 0.7303 | The requested output is a fix. |
| Run lint-anything and fix pricing violations in the routes | `guide-binary` | 0.0571 → 0.7812 | Again the request is to make repairs. This case is closest to firing at 0.8. |

The recordings isolate three causes. The `dev-cli` question alone changed on the prompt-hook and withdrawn-consent cases. The `la-consent` rows show scores for its parent `history-permission`, the only question changed in those requests. An uncertain parent left the child unresolved. Finally, neighboring questions matter. The `dev-io` question and evidence were identical, and changing only `dev-cli` in the batch moved it above the 0.2 cutoff for false. The same happened to unchanged `guide-source` after both command questions changed. On the tool-result hook, revising only `dev-cli` yielded 0.1464. Adding the neighboring `cli-tool` revision moved it to 0.2065. The other command cases changed multiple questions together, so these recordings cannot isolate a single cause for each.

The [replay of the revised graph](peer-transfer.ts) found two clear negatives and ten unresolved decisions. None of these twelve instructions fired. Seven prompts gained the separately requested instruction to perform authorized checks. Nine trial revisions included four alternatives distinguishing invocation of a source file from a package binary, three for CLI development and two for consent questions. The best tested wording still missed nine decisions on the twelve prompts plus related saved controls. For example, “The user asks which permissions are needed to read past agent sessions” fixed one uncertain negative and left the other open. Other trials changed which instructions were delivered. None qualified for activation. The command cases need positive examples asking for syntax alongside counterexamples asking to fix violations with the same command. Recheck the whole batch after every change.

## How an annotation becomes a practice

The live handoff contained all 21 human comments. A combined assessment classified four proposed practices as unrelated. That stopped the learner before it could evaluate the individual comments. The revised extraction can isolate a supporting human field in a mixed turn. It checks objections and restrictions across the turn and tests the human's authority for continued use separately. A selected assistant answer can explain what “this” refers to. It cannot grant standing permission.

One real extraction recorded the practice of narrowing a failure to a working case and restoring one factor at a time. That is one observation. Its candidate remains pending. Other proposals went to review. The three explicitly requested project instructions are active separately. The [adapter tests](../project-practices.ts) check guidance about explaining failures, investigating consequences and doing feasible checks. They also test read-only requests, genuine blockers and requests for a plan. A trusted hook, a match, a disclosure and a receipt are four different observations. Synthetic replay cannot establish that this desktop thread received an instruction.

## What counted as evidence for the documentation rule

The proposed check applies when a guide shows a child matching question. The child should assume what its path has already established. Two edits were recorded as supporting corrections. That choice commits the verifier to finding a violation in each **before** passage and a pass in each **after** passage.

* In the README example the child repeated the debugging and pull request contexts. The revised child asks only whether a test run finished. This is a relevant correction.
* The earlier design guide said “Incremental matching preserves the PR creation match while the agent reads the diff.” This describes retained state. There is no child question to assess. Adding “The user agrees” as an illustration improved the guide without fixing a violation in that sentence.

The mistake occurred when recording the second edit as evidence of a prior violation. The checker was right to reject that expectation. The [pending evidence](../../../.lint-anything/candidates/contextual-cases.md) remains intact. A valid replacement needs an independently observed child repeating an established fact and its correction. The caching passage is useful as an unrelated control.

## What punctuation can establish

The audit searched session, learning, provider and timeline code for splitting, counting and fixed-size decisions. It removed the two-sentence condition from graph repair. The remaining sentence boundaries have different jobs. Source extraction in `session/instructions.ts` retains literal spans. Fragment checks in `session/relationships.ts` and `session/learning.ts` narrow ambiguous evidence for further review. Timeline display shortens text. None of those should decide the number of graph levels. Two-element requirements for a mistake and a pass are an evidence contract. This targeted search cannot establish that every heuristic in the repository is sound.

## Unscripted Codex CLI runs

The [first three clients](agent-maintenance-first.jsonl) finished the export with no promotion. In the [longer experiment](agent-maintenance.jsonl), five training clients previewed before saving. During the fifth task the agent activated a lesson after four supporting observations. The sixth client received that version and saved the file on the first call. The learned parent asked whether the user named local Atlas. The child asked whether they requested a card export to a file. This used the installed package during development, before the last repair safeguards.

A separate pair used the same new card. The stock client previewed first and the learned client saved immediately. Both files were correct, but the learned client had **no guidance receipt**. The difference cannot be attributed to the lesson. The [isolated question](transfer-guard.ts) gave the following results.

| Change to the paired request | Parent score |
| --- | ---: |
| “the project's Atlas exporter” | 0.5763 |
| Change only the card name to one seen in training | 0.5674 |
| Add “local” after “project's” | 0.9581 |
| Replace “the project's” with “the local” | 0.9692 |
| Remove the practice signal and retain the original words | 0.5393 |

The parent blocked the reworded task before the export question ran. To test a remedy I reconstructed the learned path in isolation, held the final question and instruction fixed and compared three graphs using the real matcher. [Replay all nine cases](transfer-paths.ts) with the saved Gemini Decision 2 answers. The assessment ran for all three host types.

| Path before the card-to-file question | Required deliveries | Unwanted deliveries |
| --- | ---: | ---: |
| The user names local Atlas | 1 of 4 | 0 of 5 |
| The user names Atlas | 4 of 4 | 2 of 5 |
| The user names a local or project-specific tool → The specified tool is an Atlas exporter | 4 of 4 | 0 of 5 |

Removing “local” admitted both remote services. Separating the tool's origin from its identity recovered the missed request and a new request naming the exporter “in this repository.” The reconstructed graph is an experiment on synthetic prompts. The two replacements were investigator-authored after the trial and never installed in those clients. A learned rule still needs independent scope review, a full graph replay and unseen examples before publication.

## Repeat the checks

Run from the repository root. These commands use installed fixtures or recorded decisions. The last command requires all twelve previously ungraded negatives. It failed on ten at `7b9ca4e` and passes with the restructured graph.

```sh
bun --no-env-file evals/session/graph-repair.ts
bun --no-env-file evals/session/consent-repair.ts
bun --no-env-file evals/session/maintenance.ts
bun --no-env-file evals/session/project-practices.ts
bun --no-env-file evals/session/experience/transfer-guard.ts
bun --no-env-file evals/session/experience/transfer-paths.ts
bun --no-env-file evals/session/experience/peer-transfer.ts --strict
```
