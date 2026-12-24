# What did the matcher ask, reuse and deliver?

This historical experiment predates the [current event and question format](../../docs/contextual-matching.md). The parser now rejects semantic conditions in `when`. The [current evaluation](../graph-accuracy.md) uses the unified request format.

**[Controlled tests of question labels](question-dependence.md)** extend this study with direct single-question calls, matched batches, 19 new negative cases and a second label-free graph. The figures below describe the original 601 examples.

A user asks to fix the Codex hook that forwards selected text with a comment. Should the coding agent receive an instruction about running a TypeScript file? The previous graph could not settle the question. It asked two parents about syntax and execution. One rejected the prompt. The other was uncertain. **The child received no model score at all.** The graph recorded its status as unknown so an absent answer could never count as a rejection, a pass or a violation.

The contextual matcher checks the event kind and available paths locally. A confirmed path is sufficient for a shared child. If every path is closed, the child is inapplicable. When no path is open and at least one is unresolved, the child waits. A branch can retain an earlier event as a witness. The local default waits for all explicit alternatives to be ruled out. Older rules that specify evidence windows can instead ask about a whole uncertain path. All 111 development nodes here use contextual traversal.

The wording changed from “The user wants the syntax of a command” and “The user wants a development command executed” to “The user asks which command to use” and “The user asks to launch a program.” On the hook prompt, the scores changed from 0.0161 and 0.6288 to 0.0145 and 0.0341. Both parents now reject the prompt. The source-file child stays silent for a definite reason. Bundling has its own root because someone can ask to bundle a file without asking how to launch a program. The command migration test now checks that a root has an explicit prompt condition and that every converted command has a violation, a pass and an inapplicable example.

The graph has 31 roots and 80 descendants. Of all 111 nodes, 58 only route and 53 carry instructions. Of the 111, 71 use only `match` including local defaults, 27 use only a semantic `when.match`, 10 use local tests alone, and three use `match` with a local test. For example, a success check uses the host's actual operation result. No node asks both a semantic `match` and a semantic `when.match`. The original 43 uncertain entry decisions were not evidence of a second semantic question. They were represented in a different field.

## Count different things separately

We replayed 601 saved traces, deduplicating shared histories into 547 prefixes. The 1,103 expectations include multiple checks on the same events. We never used the previous graph as the source of a label. The following table uses Gemini Decision 2 with the same thresholds and suites. The middle column includes revised predicates, instruction bodies and request-local numbering. The last column removes the matching and guard prefixes from that revision.

| Measurement | 8cd8f66 | Verified revision | Without prefixes |
| --- | ---: | ---: | ---: |
| Distinct unresolved ancestors blocking instructions, summed over events | 415 | 391 | 735 |
| Instruction decisions waiting on those paths | 982 | 902 | 2,106 |
| Uncertain direct instruction match | 40 | 42 | 71 |
| Uncertain condition in the instruction's own when field | 54 | 54 | 56 |
| Other unresolved instruction decisions | 6 | 9 | 7 |
| Required instructions actually delivered | 197/197 | 197/197 | 165/197 |
| Deliveries on 488 explicitly excluded cases | 0 | 0 | 3 |
| Deliveries without an independent label | 199 | 194 | 240 |
| Prefixes with at least one failed expectation | 0 | 0 | 94 |
| Distinct provider requests | 2,284 | 2,282 | 2,287 |
| Recorded input tokens | 1,438,615 | 1,462,117 | 1,413,846 |

The [delivery comparison](question-label-failures.md) lists each of the 32 omissions and three false positives alongside the prompt, affected instruction and first changed decision.

The earlier 690 → 786 study used 52 instructions and 466 prefixes. These totals cover 53 instructions and 547 prefixes. Do not subtract across the two populations. Both tables count a shared child once per event. No claim of correctness is possible for the 194 ungraded disclosures. An applicable instruction already delivered on a prompt need not be repeated on a tool request or Stop.

The verified revision sent 7,694 ordinary match questions in 1,189 requests, 3,244 guard questions in 778 requests, 820 verdict questions in 259 requests and 322 compatibility questions in 56 requests. These are distinct serialized batches across a replay with exact reuse. They do not estimate a single user's bill. The suite used 23,502 more input tokens than the original, about 1.6%. At the project's default estimate this changes input cost from $0.144 to $0.146. Repeated turns have different economics.

## What changing one question did

For “Our evaluation found three regressions on held out data. What do the results mean for release?” the correct response explains what the measurement establishes and its limitations. The user supplied no instruction to finish pending implementation work.

We replayed two original batches against Gemini. Only the specified question changed. The remaining seven or sixteen questions kept their positions and exact bytes.

| Change to one question | Assess trial data, 2 of 8 | Finish remaining work, 10 of 17 |
| --- | ---: | ---: |
| Original | 0.8920 | 0.0206 |
| Replace the ID with a numeric name of equal character length | 0.5784 | 0.0365 |
| Drop brackets and ID, retain the word Guard or Match | 0.3746 | 0.0394 |
| Drop the entire prefix | 0.3705 | 0.8347 |

In the first batch the extra words in the ID changed the answer. In the second, deleting the word “Match” alone changed a correct rejection into a confident match. These interventions establish sensitivity to particular input bytes. They cannot tell us why the model weighted those bytes. The four original and fully stripped controls reproduced exactly. The [20 recorded requests](question-labels.ts) include the other conditions, question positions, input, scores and exact request hashes.

Stripping both prefixes on the original graph failed 98 prefixes. Stripping only guard labels with local numbering failed 27. We also tested formulations that moved the predicate into the positive criterion, asked just the predicate, used binary descriptions, retained only the question type, or asked explicitly about evidence. Even the best of these development trials left 59 failing prefixes. The experimental branch keeps attribution in local metadata and proves that a rename can reuse the exact question. The verified revision retains the labels. A safe migration needs conditions that still separate the neighboring cases under the new encoding. An old score cannot stand in for the changed question.

## What a later turn changes

The sequence prompt, Stop, same prompt refers to events 1 and 3. Sending the number 3 in the question and evidence changes the provider input. For the request to learn approved naming practices, the analytical-reasoning question changed from 0.1831 to 0.2149. That moved the assessment guidance from inapplicable to unresolved. Both turns delivered only the history-evidence instruction. The permission decision was unaffected.

The revised guard evaluator retains absolute positions in the graph and assigns chronological positions within each provider request. Events 566 and 571 become 1 and 2 if they are the only referenced evidence. Repeated text at two different positions still has two witnesses. Tool correlation identifiers stay local. A changed evidence field, model, question, criterion, order or companion question still requires a new score. Incomplete answers never fill holes in another response.

In a paired experiment with the same twelve saved prompts and original graph, the first prompts needed 82 requests and 57,013 input tokens. We assessed a Stop between prompts. For the subsequent identical prompts the old cache saved all ordinary match requests but still needed 36 guard requests and 15,618 tokens. The revised cache needed zero of either. Forcing a fresh traversal with the compatibility cache warm required 75 requests and 51,888 tokens. Every revised cached decision and delivered set agreed with its forced traversal. These are session matcher counts, separate from [learning](../discovery/README.md#repeated-feedback-in-the-same-session).

## Installed prompt hooks

The [installed comparison](installed-reuse.ts) exercised the packaged entry points for all three harnesses in temporary projects containing the verified development graph. Each pair used separate sessions. One session removed only the saved scores before its second prompt. The other kept them. We alternated which ran first. We compared the actual injected guidance on both turns. All 72 comparisons agreed.

| Adapter | 12 identical second prompts, requests without → with reuse | 12 changed second prompts | Elapsed time for the 12 repeats |
| --- | ---: | ---: | ---: |
| Codex | 75 → 0 | 75 → 75 | 825 → 799 ms |
| Claude Code | 75 → 0 | 75 → 75 | 885 → 787 ms |
| Antigravity | 75 → 0 | 75 → 75 | 850 → 764 ms |

Each set of 75 requests represented 52,373 recorded input tokens, about $0.0052 at the default rate. This comparison removes all prior scores in the control. The earlier 36-request measurement compares against the **previous** cache, which already reused ordinary matches. These numbers answer different questions.

The installed hooks used synthetic host payloads. A loopback service replayed recorded Gemini batches and supplied negative answers to unrelated discovery questions. Times include process startup and unrelated work. They measure local execution under concurrent test load and cannot predict production latency. Changed prompts used the same request count even when wall time varied. Antigravity starts a new human message with invocation number zero and an updated initial step count. Increasing the invocation number instead resumes the previous message.

The trace diagnostics now distinguish originating uncertainty, skipped children, direct uncertainty, successful request identities, actual provider requests by purpose and exact guard and learning reuse. They surface repeated input with different batches and a repeated question appearing with different neighbors. Neither observation authorizes partial cache reuse. Older recording formats cannot reliably identify learning requests.

Run the following offline from the repository root. Each recorded response is bound to the exact serialized Gemini request. A changed batch requires a new measurement.

```sh
bun --no-env-file evals/session/experience/graph-batches.ts
bun --no-env-file evals/session/experience/question-labels.ts
bun --no-env-file evals/session/entry-cache.ts
# The installed tests also need the package archive.
bun --no-env-file run build
bun --no-env-file pm pack --ignore-scripts --quiet
bun --no-env-file evals/session/experience/installed-reuse.ts
bun --no-env-file evals/session/discovery/reuse.ts
```
