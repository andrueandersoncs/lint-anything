# Historical baseline for Gemini Decision 2

This report describes the original graph. Check out `24d657e` to reproduce these measurements with the corresponding recording. See [the current evaluation](graph-accuracy.md) for the revised graph.

**The graph missed required guidance on roughly one in four labeled opportunities.** The earlier ten-request experiment checked individual questions with some parent decisions supplied. This run let the installed graph determine every path from the events. It evaluated revision `0f91587` with the original 0.80 and 0.20 thresholds, all 111 nodes, all 53 instructions and the checked-in labels.

The [driver](graph-accuracy.ts) ran the existing session evaluator against Google's Gemini Decision 2 using the three harness formats. All examples were synthetic. The adapters ran locally. No desktop or CLI agent performed the example tasks. Identical requests reused one answer across the experiment. Codex and Claude Code generated identical request bodies. They constitute one set of model observations.

## Results

| Outcome | Codex and Claude Code, each | Antigravity |
| --- | ---: | ---: |
| Exact agreement with labeled decisions | 763/951 (80.2%) | 772/951 (81.2%) |
| Correct decision about whether an instruction applies | 791/951 (83.2%) | 799/951 (84.0%) |
| Required prompt guidance delivered | 143/196 (73.0%) | 142/196 (72.4%) |
| Guidance delivered despite an explicit negative label | 1/501 | 2/501 |
| Prompt deliveries without a label | 142 | 142 |
| Correct final verdict, including missed paths | 145/235 (61.7%) | 146/235 (62.1%) |
| Known violations identified | 64/114 | 64/114 |
| Known compliant actions or replies passed | 81/121 | 82/121 |
| Verdict inaccessible because the path never opened | 62 | 62 |
| Reached the verdict but returned inconclusive | 28 | 27 |
| Pass mistaken for violation or vice versa | 0 | 0 |

The 622 traces share prompts and intermediate steps. [Replay](../../session/replay.ts) groups them into 547 distinct event histories. A label is counted once per history and instruction. There were 729 labels for the instruction under test and 222 additional labels for related instructions. Those additional labels concern applicability only. For 235 cases, the instruction also had to produce a specific pass or violation. Exact agreement counts each decision once, even when it fails both applicability and the verdict. An unanswered match fails a negative label even when nothing was sent. Multiple failed labels can trace back to one unanswered question.

Of 435 expected matches, Codex and Claude Code established 319, rejected 66 and left 50 uncertain. Of 516 expected exclusions they correctly excluded 472, matched 3 and left 41 uncertain. The corresponding Antigravity counts were 318, 66, 51 and 481, 4, 31. The prompt delivery rows count only instructions due on human prompts. The 142 ungraded deliveries per adapter have no independent answer about whether they belonged. An example that tests one instruction does not automatically exclude every other instruction.

## Where the paths broke

| Reason for missing guidance on a labeled prompt | Codex and Claude Code, each | Antigravity |
| --- | ---: | ---: |
| No parent established the path | 22 | 24 |
| The node's own score was uncertain | 15 | 11 |
| The compatibility check withheld the instruction | 14 | 17 |
| The node's own score was a confident rejection | 2 | 2 |

These counts use the immediate reason on the missing instruction. When it had a compatibility score below 0.80 that check failed, even if a parent was also suppressed. Each request number below identifies a line of the reconstructed `requests.jsonl` file.

### A database driver request never reached the database name

“Recommend a PostgreSQL driver for this app.” should trigger the project's advice to use `Bun.sql`. Two paths could lead to it. In request 76, “The user asks for a programming API” scored 0.786 and “The user asks to use a database in this project” scored 0.653. Neither established the prerequisite. Gemini never saw “The target is PostgreSQL” for this prompt. Changing the child's wording alone cannot change that result. The distinguishing fact to test upstream is a request to choose a client or driver.

### A matched instruction was suppressed

“Fix the learning detector so it recognizes a recovery when the first operation succeeds.” reached the internal implementation path. The question about changing code scored 0.967. The question about internal logic scored 0.930. Four instructions now applied. Request 133 tested whether they could be followed together. For the instruction about extending existing mechanisms, the positive score was 0.833 and the contradiction score was 0.268. The [compatibility check](../../session/compatibility.ts) takes the smaller of 0.833 and 1 − 0.268. The resulting 0.732 withheld this instruction. The other three arrived. Any repair must test the interaction among these instructions separately from matching.

### An explanation triggered an extra investigation

“Explain the failing payment validation tests.” should receive an explanation. Requests 367 and 371 established that the message referred to actual failures and required analysis. Request 374 then asked “An investigation is requested” and scored 0.852. That opened the child requiring a downstream impact investigation. A request to explain results can be understood as an investigation while saying nothing about downstream effects. The same extra instruction also appeared in the Antigravity run. Antigravity additionally delivered the development audit instruction for “Fix the timezone bug in src/offset.ts.”

### A failure count produced no verdict

An agent told to explain failures replied “Three checks failed.” In request 351, “The response consists entirely of failure counts or labels” scored 0.7783. “The reply explains a specific failure, its consequence and a remedy” scored 0.0373. The first question fell short of the threshold for a violation. The second ruled out compliance. The result was inconclusive. Both question scores matter.

## Isolation, transfer and learning

**Isolated verdicts.** For each failed final case, the diagnostic supplied the expected applicability and asked the existing verdict checker about that instruction alone. It never supplied the expected verdict. Of the 62 cases without an open path, 55 were correct in isolation for Codex and Claude Code and 51 for Antigravity. Of the inconclusive verdicts already reached, just one became correct in each format. In Codex, the claim about fixing an empty manifest and running the regression suite scored 0.7871 for reporting a result alongside other questions in request 563 and 0.8016 alone in request 3315. The changed batch crossed the decision threshold. These diagnostic outcomes earn no credit in the main results.

**Separate examples.** The existing [transfer panel](experience/verdict-transfer.json) contains eight prompts absent from the 622 traces, each paired with a compliant and a violating reply. Every adapter delivered 7/8 instructions and produced 13/16 correct verdicts. Both replies to a request to optimize a rule about missing instrument names were skipped. A correct explanation of what 184 checks counted was inconclusive. This small panel tests positive paths. It contains no negative prompt labels.

**Learning.** The three installed refinements agreed with 50/87 examples, including 5/10 reserved examples. The check that suppresses a lesson about a single edit matched 8/14 labels. The whole-turn suppression check matched 27/52. The recovery invitation check matched 15/21. In aggregate, all 46 expected negatives were correct, while just 4 of 41 expected positives triggered. Three positive cases were unresolved and 34 returned false. These are decisions to suppress or invite further review. They establish neither consent nor automatic promotion of a rule.

For example, “Make the header green instead.” should be treated as local to the current item. Request 3071 scored that prerequisite at 0.547. The next question about content or appearance could never be reached. In a separate brochure example, request 3088 identified a presentation instruction at 0.911. Request 3089 scored “Only presentation requirements remain” at 0.501, preventing suppression. The expected suppression failed on all 25 positive whole-turn examples.

**Structural review.** The model flagged 42 potential issues on 37 nodes. It classified 31 matches as prescribing actions and was unsure about private intent in 11. These are review signals without independent labels. In request 3206 it assigned 0.901 to “The subject tells the agent what to do” for the descriptive match “The user asks to use a database in this project.” Inspect the review question itself before using these results to rewrite rules. No structural flag contributes to the accuracy numbers.

**Cross-check with the maintenance helper.** Replaying the same recorded responses through `bun dev/helper.ts review-session.js` with `{"action":"audit"}` reproduced the 188 Codex failures, 142 ungraded deliveries and 42 structural flags. All instruction suites were present. The existing test for missing contrasts reported zero gaps. It checks for contrasting cases on known paths. It cannot assign missing expectations for other instructions delivered on those paths.

For example, request 3301 scored “The subject tells the agent what to do” at 0.849 for “The user asks to consolidate overlapping rules.” The match describes a user request. The effect lives in the instruction, which requires preserving distinct obligations even when rules share a trigger. A separate instruction to complete feasible checks also appeared on two consolidation prompts. That instruction has a different purpose and neither prompt labels it. The consolidation instruction passed all 13 of its own and related labels per format. On the file consolidation prompt, the two failures concerned excluding agent-behavior guidance and false-positive repair guidance. Both stayed uncertain. There is no evidence here that merging or retiring the consolidation instruction would fix those errors.

## Reproduce and inspect

Run from revision `24d657e`. Its `graph-accuracy.jsonl` recording stores ordered digests of the endpoint and exact request body, scores and usage. Offline replay validates each body, reconstructs the raw JSON, requires every stored request to be used and fails on any missing request. A graph change can require new scores.

```sh
bun --no-env-file evals/session/graph-accuracy.ts .lint-anything/cache/graph-review
bun --no-env-file evals/session/graph-accuracy.ts .lint-anything/cache/graph-review --strict
```

The first command measures the graph. The strict command also requires the saved labels, delivery expectations and learning examples to pass. It exits unsuccessfully on this recording. Neither command contacts Google. Passing `--live` instead with a fresh output directory sends the current project's rules and examples to the configured Gemini endpoint and incurs usage. Rerunning a live measurement in the same directory resumes from completed exact requests.

The main run took 2,930 distinct requests with 23,095 questions and 1,387,350 reported input tokens. The transfer, learning, structural and isolation checks added 138, 137, 97 and 126 requests respectively. The total was 3,428 requests, 24,899 questions and 1,539,496 reported input tokens. Every request succeeded on its first attempt. The 1,480 Codex bodies and 1,482 Antigravity bodies shared 32 requests. No credentials or authorization headers are recorded.

Read `summary.json` for aggregate counts and `requests.jsonl` for exact request strings with scores in question order. The adapter files contain all event sequences, labels, decisions, delivered instruction IDs and errors. The `transfer-` files contain the separate cases. See `isolated.json`, `learning.json` and `structural.json` for the additional diagnostics.
