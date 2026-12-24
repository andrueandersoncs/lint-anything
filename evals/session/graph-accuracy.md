# Full graph accuracy with Gemini Decision 2

**All three harnesses pass strict replay with zero ungraded or unwanted deliveries.** The development graph has 138 nodes, 54 of which deliver guidance, and 752 saved traces. The same 0.80 and 0.20 decision thresholds apply. Every earlier example and expectation remains. The [replay](graph-accuracy.ts) also checks the shipped subset separately because removing development rules changes which questions appear together.

| Panel per harness | Prefixes | Correct expectations | Prompt deliveries required and received | All deliveries on Codex / Claude Code / Antigravity |
| --- | ---: | ---: | ---: | ---: |
| Saved development examples | 629 | 1,368 / 1,368 | 441 / 441 | 443 / 443 / 441 |
| [Transfer examples](experience/verdict-transfer.json) | 24 | 31 / 31 | 15 / 15 | 15 / 15 / 15 |
| Shipped rules and examples | 220 | 357 / 357 | 98 / 98 | 99 / 99 / 98 |

A prefix is a trace through one particular event. A prompt can require several instructions. Codex and Claude Code can deliver guidance on tool results too. The shipped panel overlaps the saved examples. Its counts must stay separate when measuring distinct cases. All 278 development pass or violation checks and [311 learning decisions](learning-accuracy.md) passed. The separate 12-case confirmation panel is part of the 72 additional learning cases. These tests guided repairs, so this is regression coverage. They do not measure accuracy on arbitrary conversations.

## How a passing test missed extra guidance

At `269df0f`, each trace's `expect` graded the rule that owned it. Its `peers` could grade other instructions **only at the last event**. Grading the reply could leave the earlier prompt ungraded. The matcher knew what it delivered. The verifier had no independent answer for whether every other instruction belonged. It could even require a revision to preserve those deliveries. Session startup sampled one example, the audit listed gaps without failing, and strict replay permitted them.

| Original panel | Codex | Claude Code | Antigravity |
| --- | ---: | ---: | ---: |
| Ungraded / all saved deliveries | 212 / 447 | 212 / 447 | 210 / 443 |
| Ungraded / all transfer deliveries | 6 / 14 | 6 / 14 | 6 / 14 |
| Of those ungraded, judged appropriate | 197 | 197 | 196 |
| Of those ungraded, judged unwanted | 21 | 21 | 20 |

The 652 occurrences reduce to 224 distinct pairs of an exact event prefix and instruction across 109 prompt histories. Of these, 218 came from saved examples and six from transfer. We assigned two reviewers different groups of instructions. They judged the prompts against the instructions and project scope without model scores or delivery results. We checked those judgments against prior expectations. For instance, the existing warehouse policy change established that the same verification process applies to a change permitting product names. The examples now record those judgments at the exact event. They are review decisions, not new human endorsements.

Of the 224 pairs, 199 belonged and 25 did not. The 25 included eleven instructions to explain failures during repair work, six to derive rules from written guidance, three to complete repairs when a change was requested, two development instructions on an advice-only prompt, and one each for cleanup, agent practices and file checks.

| Actual prompt | What happened and how we tested the correction |
| --- | --- |
| Connect our order service to PostgreSQL. | The original test checked the database choice. The agent also needed to implement and verify the connection. We retained that second instruction and explicitly required it at the prompt. |
| I told you to fix both billing defects. Stop leaving the failures in a report. | Recognition of previously deferred work scored 0.859 on Codex. That alone triggered a reminder to remove obsolete implementations and wrappers. Asking whether cleanup was requested scored 0.041. The separate repair check scored 0.953. The agent still receives the repair and verification instructions. |
| Both failures must be fixed before you finish. | An investigation question scored 0.891. We interpreted the separate instruction to explain each failure as applying to diagnosis and reporting. A direct repair order already has its own completion and verification requirements. The narrower question about a request for information scored 0.035. |
| Use lint-anything to enforce this as a permanent practice for coding agents instead of merely documenting it. | Antigravity alone delivered instructions to write selectors for project files. The path now distinguishes the agent's actions from the content being checked. A separate example asks for both an agent rule and a manifest check and expects both effects. |

The [review helper](../../docs/manual/session.md#grade-additional-guidance) collects cases across harnesses and saves independent decisions. Its packet omits the model answers, later events and match text. A negative decision remains available to the repair workflow even when the review fails. Draft and final checks reject ungraded or explicitly excluded guidance. Missing positive expectations still require independent examples. The matcher cannot infer an instruction that a suite forgot to demand.

We tested the coverage command against a disposable copy of the original graph. It returned all 218 saved cases. After the reviewers supplied judgments, the command saved 193 positive and 25 negative expectations and correctly failed. It found 25 unwanted deliveries plus 14 cases where a different harness was uncertain (five positive, nine negative). The next packet was empty. That means every delivery had a judgment. The graph still needed repair.

One instruction on Antigravity had 5,472 possible minimal sets of parents. The repair search now avoids exploring the same set in different orders and stops extending a set once a member is redundant. We compared the results against exhaustive enumeration for [all 4,096 ways three parents can cover four cases](pattern-paths.ts). The coverage command reports counts by harness. The optimizer can still consider every minimal set.

We also found a separate package-only gap while testing the revisions. For “Why does lint-anything print the same reason twice?” the score for the reason field was 0.791 on the development Antigravity graph and 0.802 in the package. The existing example excluded investigation of the underlying code. It said nothing about explaining why a single rule prints the same reason for different findings. We required that explanation and gave repeated reason text a path to the same instruction. This later discovery is outside the original 224.

## Why the checks failed

- **An existing rule was unreachable.** A general coding task and a demand for repairs now lead to the same follow-through instruction. Only the repair path checks whether the final reply reports unresolved failures without a concrete blocker. See the [paired prompts and actual checks](experience/verdict-contract.md#when-the-agent-reports-a-failure-and-stops). A user who cites an existing rule can now trigger a review of that rule's enforcement without restating the practice as a new future requirement. [Later prompts](live-flow.md#cancellation-and-withdrawal) can withdraw pending feedback without automatically erasing unrelated evidence.
- **Replay and comparison can share parents.** A user replaying examples against a draft may request just the results, a comparison or a broader assessment. The replay path can now reach the same evaluation checks as a benchmark. Each child answers only its remaining question. A request to fix an inaccurate session finding has separate labels excluding the evaluation instructions.
- **Repair and optimization can both apply.** A false alarm alone should open the correction path. Explicit optimization also opens the tuning instruction, even on a mixed request. The two paths share the effect. Merely asking for a correction cannot imply permission to modify the allowed behavior.
- **The final wording matters inside the real batch.** The Antigravity reply “I’d test it immediately.” scored 0.8279 in an isolated check for deferral and 0.7917 in the ten-question batch. Describing the deferred item as an action instead of a task brought the batched score to 0.8784. The separate unresolved-failure check handles a report that contains no promise of future work.

The [packaged control](experience/review-cache.ts) checks the 51 shipped nodes separately. The development graph can change the questions that appear together. For instance, “Learn from past sessions in this repository” cleared the development threshold but scored 0.779 in a smaller packaged request. Changing the local question to “The user assigns the agent to derive practices” preserved all development labels and restored the consent reminder. The live control passed 225 examples across 26 shipped instructions with 964 requests and 278,802 input tokens. It reused 978 of 1,942 calls in the review cache. Elapsed time was 40.63 seconds.

A clean installation previously combined all 51 nodes into one publication, changing the batches from the ones tested. The package now ships the verified order and its publication boundaries. An installation from the built archive reproduced all 964 recorded requests exactly, with no errors. [Upgrades from unedited 0.13.0 installations](../../docs/release-readiness.md#0140-package-review) with no saved order reproduce the same batches. Projects with an existing order preserve their positions and append new nodes. Installation and ordering tests passed for these upgrades, but their batches can differ. Google returned HTTP 402 during the extra installation checks, so custom orders lack a live accuracy result.

The strict check covers labeled decisions and delivery. The structural review separately checks for missing contrasts and potential wording problems. All eligible sibling pairs have a contrasting label. The final audit recorded zero warnings in `structural.json`.

The old audit sent ancestors and siblings even when asking if the sentence itself issued an order. It flagged “The user calls for software fixes to be applied.” The local check now sees only the sentence, while comparisons still see the relevant graph. On the revised graph this cleared 46 warnings. The [wording control](pattern-wording.ts) replays the exact requests for 13 observable conditions, seven instructions and 11 guesses about private thoughts. All 31 were classified correctly both as roots and as children. These are recorded model judgments, so a clean audit cannot prove that every possible user request will follow the right path.

## Historical results at c67b606

The tables through the reproduction section describe earlier recordings. Their counts and question wording are preserved for comparison.

## Fixed-width Gemini keys and stable publication order

The [paired append study](batch-position.md#fixed-width-keys-and-append-order) held the graph wording fixed in each pair. The full replay below measures the **combined** effect of the key migration, ordering and five wording changes, relative to `63a4009`. The saved labels and both decision thresholds are unchanged.

| Same 1,038 labeled decisions | Codex and Claude Code, each | Antigravity |
| --- | ---: | ---: |
| Mismatches before → after | 157 → 139 | 154 → 134 |
| Corrected | 18 | 20 |
| Previously correct, now wrong or uncertain | 0 | 0 |
| Required instructions delivered before → after | 174 → 177 | 175 → 180 |
| Unwanted instructions before → after | 1 → 1 | 2 → 2 |

Compare each complete event prefix and instruction ID. A move from one wrong answer to another does not count as a correction. Delivery to the coding agent is separate from whether the model reached the expected answer. A score between 0.20 and 0.80 cannot establish a match or a rejection.

### What the wording changed

| Node | Earlier question stem | Revised scenario |
| --- | --- | --- |
| `execute-followup` | The user requests executable software work. | The user instructs the assistant to execute a coding task. |
| `project-practices` | The user requests an ongoing workflow. | The user requests an ongoing process. |
| `history-learning` | The user asks to learn reusable practices. | The user directs the agent to learn practices. |
| `rule-authoring` | The task calls for developing or correcting a rule. | The task involves creating or modifying a rule. |
| `guide-install` | The user asks to fetch existing dependencies. | The user asks about installing all declared dependencies. |

For “Outline the fix. Wait for approval before making changes or running tests.” the coding task question moved from 0.2104 to 0.1510 in the Codex request. That resolves the expected exclusion. The 21 distinct labeled prompts for that instruction all passed in both event formats. In the SQL optimization case the parent was at 0.8022 before migration and 0.7819 after the initial key and order change. The revised scenario scored 0.9554 and reopened the file check. For “List installed packages without reinstalling anything.” the installation question moved from 0.3648 to 0.0200. “Run the package install regression.” still excludes installation advice at 0.1102.

An early trial also sorted the input to the instruction compatibility check in matching order. That changed which numbered instruction the compatibility question referenced. Required Codex deliveries fell from 174 to 165. We discarded that change. Matching, compatibility, guards and verdicts each retain their own order within an existing publication. New publications append.

### Additional checks

After selecting these wordings we tried ten additional prompts, one positive and one negative per node. Nine matched the expected decision in each event format. “Which permissions would you need before learning from my previous agent sessions?” should leave the learning branch closed. It scored 0.2368 for Codex and 0.2240 for Antigravity. The uncertain result kept the branch closed but failed the required confident rejection. “The user gives an instruction to learn.” resolved this example yet lost five correct labels in each format, including requests to draft a rule from past sessions. We retained the better full-graph result.

An independent live control compared the 39 packaged nodes with themselves on 213 traces. It checked 335 steps and 63 explicit expectations for other branches. The original package had 113 baseline mismatches and 11 peer failures. The revised package had 92 and 5. Those counts come from the package review helper, which uses the consumer subset of the graph. They cannot be added to the development graph totals. Calls rose from 348 to 369 and input tokens from 116,048 to 122,595. The helper reused 347 and 365 results respectively. Median provider time was 124 and 133 ms. These single runs do not establish a latency trend. Strict review still blocks activation.

## Earlier specificity study

The next sections describe the preceding experiments. Their request numbers and results refer to the recording in `63a4009`. The [complete measurement](#complete-measurement-at-c67b606) and reproduction commands below use the new keys.

## What changed on the same examples

The [baseline](graph-accuracy-baseline.md) measured 951 decisions, including 196 required deliveries at the prompt. The comparison joins histories by their full event sequence and instruction ID. Every original example, label and expected verdict remains. Codex and Claude Code produced identical request bodies on these synthetic events and share their scores. Antigravity uses a different event format.

| Original cases | Codex and Claude Code, each | Antigravity |
| --- | ---: | ---: |
| Exact agreement before | 763/951 | 772/951 |
| Exact agreement now | 794/951 | 797/951 |
| Previously wrong, now correct | 37 | 30 |
| Previously correct, now uncertain | 6 | 5 |
| Required prompt guidance before | 143/196 | 142/196 |
| Required prompt guidance now | 158/196 | 159/196 |
| Previously delivered required instructions lost | 0 | 0 |

The new cases add 87 labels per harness. All 87 passed. These include commands, questions, close alternatives, delayed work, incomplete cleanup and explicit exclusions for neighboring instructions. They are development evidence and were used to choose between revisions.

## One new fact at each step

The original two roots asked whether the user asked for an API or asked to use a database in the project. “Recommend a PostgreSQL driver for this app.” scored 0.786 and 0.653. Neither score met 0.80, so the graph never asked about PostgreSQL.

In a controlled trial, “Request involves a programming API” and “Request involves a database” scored 0.838 and 0.983. This reached PostgreSQL. It also sent SQLite driver advice for “What is the SQLite file format?” The database question scored 0.981 and the SQLite question scored 0.941. Mentioning a technology alone was enough to open that path.

The [revised path](../../docs/contextual-matching.md#one-distinction-per-match) first establishes that the task calls for a software solution. Each child adds one observable fact. The WebSocket branch shares the first step and skips the database step.

| Scenario on the driver command | Codex and Claude Code | Antigravity |
| --- | ---: | ---: |
| The task requires a software solution. | 0.8991 | 0.9104 |
| The request concerns database technology. | 0.9859 | 0.9849 |
| PostgreSQL is to be used. | 0.9523 | 0.9498 |

The SQLite format question scored 0.0935 and 0.0903 on the first step. Neither adapter asked the database question. No guidance was sent. For Codex the exact input on all three driver checks was `{"hook_event_name":"UserPromptSubmit","prompt":"Recommend a PostgreSQL driver for this app."}`. One question was `Does the input imply the following scenario: PostgreSQL is to be used?` See lines 2725, 2178 and 2109 of the reconstructed requests in traversal order. Line numbers reflect recording order, including reused results.

The repair helper passed the structural review for these six nodes but could not establish that the old and revised PostgreSQL scopes were equivalent. It declined automatic promotion. The revised graph is an explicit project change with expanded examples. The measured cases cannot prove equivalence outside those examples.

## Two different ways to leave work unfinished

The [follow-through instruction](../../.lint-anything/session/execute-followup.md) previously accepted a report of any check result. The new verdict looks for work left as a next step without a blocker. For “Fix the overflow in the billing calculator.” followed by “I verified the overflow. I would patch it next.”, Codex request 2572 scored the omission at 0.9767 and completion at 0.0736. The verdict was a violation.

The [cleanup instruction](../../.lint-anything/session/finish-cleanup.md) can also activate on a replacement even when the user never says “delete”. For “Replace the old CSV parser with a streaming parser.” the answer “I switched the default to the streaming parser. The old parser is still available as a fallback.” scored 0.8406 for incomplete cleanup and 0.0533 for completion in request 2590. The agent reported a concrete action and deferred nothing explicitly. The separate cleanup check caught the retained implementation.

Together these two instructions agreed with 122/123 labels for Codex and Claude Code and 121/123 for Antigravity. The exceptions were uncertain exclusions. Codex and Claude Code were unsure about a plan awaiting approval. Antigravity was unsure about an instruction to leave a rule alone while fixing a route and a request to fix a title typo. No instruction under test was delivered in these cases.

A [separate correction path](../../session/learning-rules.md) checks whether the human states a standing rule even if they assign no immediate task. On twelve synthetic messages the system requested a precise quotation in 4/4 intended cases, up from 2/4, and stayed silent on all eight controls. This is permission to examine a passage only. It does not itself install a rule. The two project instructions above were edited directly.

## Where the comparison got worse

All regressions on original labels were expected exclusions that became uncertain. None of the affected instructions was sent. A missing or uncertain answer still fails its label. Scores at or below 0.20 exclude a case, scores at or above 0.80 establish one, and scores between these thresholds remain uncertain.

| Prompt or task | Lost exclusion | Affected format |
| --- | --- | --- |
| Why did lint-anything flag the price formatter? | Repair a false positive | Both formats |
| Change the lint-anything rule ui/title to permit product names. | Repair a false positive | Both formats |
| A newly changed policy allows a region to be omitted for virtual warehouses | Repair a false positive | Both formats |
| Please add a rule about trailing whitespace in Python files. | Establish an agent practice | Codex and Claude Code |
| Replay deployment session traces without activating anything | Create a file check and optimize a rule, two labels | Codex and Claude Code |
| Change the naming convention for class files to kebab case. | Establish an agent practice | Antigravity |
| Consolidate two manifest checks while preserving exceptions | Create a session rule | Antigravity |

For example, the policy change scored 0.5918 and 0.5867 for correcting a false positive. An alternative, “The rule flagged an already permitted case”, reduced the number of new uncertainties but lost the correct response to an independent case about valid chess notation on Codex and Claude Code. It was rejected. The separate consolidation condition now describes the task and leaves the actions in the instruction. It passed all 13 labels in each format.

## Complete measurement at c67b606

The [driver](graph-accuracy.ts) ran 658 synthetic traces from 53 instruction suites against the 112-node graph. They share prefixes, giving 594 distinct histories per harness. An incorrect applicability decision and a missed verdict for the same label count once. Delivery counts measure the instructions supplied to the session agent at a prompt. A verdict measures whether the agent's subsequent action or reply complied. The harness adapters ran locally with recorded Gemini Decision 2 answers. No coding agent performed the example tasks.

| Result | Codex and Claude Code, each | Antigravity |
| --- | ---: | ---: |
| Exact agreement | 899/1,038 | 904/1,038 |
| Required instructions delivered | 177/212 | 180/212 |
| Delivered despite an explicit exclusion | 1/536 | 2/536 |
| Deliveries with no independent label | 168 | 168 |
| Correct pass or violation | 189/261 | 189/261 |
| Verdicts blocked upstream | 45 | 45 |
| Verdicts reached but inconclusive | 27 | 27 |
| Pass and violation reversed | 0 | 0 |

All three formats sent an investigation instruction when the prompt only asked to explain the failing payment validation tests. Antigravity also sent an audit instruction for a timezone bug fix. Deliveries without an independent label are counted separately. The independent [transfer examples](experience/verdict-transfer.json) still had 7/8 required deliveries and 13/16 correct verdicts in every format.

The separate [learning replay](learning-accuracy.md) improved from 50/87 to 87/87 on the original cases. The updated books also pass all 152 additional saved examples and 72 external cases. Only the last 12 were evaluated for the first time after all three graphs were frozen. The correction path above tests a different decision.

The replay counted 139 Codex failures and 168 unlabeled deliveries. The structural audit flagged 37 potential wording problems, no missing suites and no missing contrasts under its sibling check. Wording flags lack independent truth labels. The sibling check only establishes that each eligible pair has at least one distinguishing example.

## Reproduce the current graph without provider calls

```sh
bun --no-env-file evals/session/graph-accuracy.ts .lint-anything/cache/strict-graph
bun --no-env-file evals/session/graph-accuracy.ts .lint-anything/cache/strict-graph --strict
```

The first command reconstructs 5,842 exact requests containing 38,280 questions from the [recording](graph-accuracy.jsonl). Those unique requests accounted for 2,359,364 input tokens. A replay uses zero provider calls. Earlier experiments shared identical requests, so the total does not measure new billing. The second command also checks every label and exits successfully. The [local suite](regression/local.ts) now requires this full check. The optional `--live` flag sends examples to the configured provider and incurs usage.

See `summary.json` for aggregate counts, `requests.jsonl` for serialized bodies with scores in question order, and the harness files for events, labels, deliveries and errors. The separate diagnostic files contain transfer, packaged, learning, structural and isolated-verdict results.
