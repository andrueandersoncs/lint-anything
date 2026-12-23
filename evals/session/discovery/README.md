# One feedback message, multiple lessons

AC 3.1 · December 19, 2026 · [Decision](../../../docs/design.md#learning-from-project-instructions) · [Learning conditions](../../../session/learning-rules.md#discovery)

The live prompt hook evaluates the whole turn once for permission and possible lessons. Two branches can open. A work practice needs evidence about the agent's actions or reply. A project convention needs evidence from files. If the agent already received a practice invitation, a second proposal about a new convention requires evidence of a separate project standard, even in a plain message with no annotations. A file containing a record of work may just be the result of following the practice.

A turn-wide veto closes both branches before the hook reads project feedback for file review. An uncertain limit on an annotated turn can still allow a separately verified practice outside the limit. Missing permission evidence stops both offers. A missing file-only decision leaves an independently completed practice available and marks the trace incomplete.

## Paired results

**Cost and recognition together.** With the project's refinements, the hook averaged 7.15 → 7.22 provider requests per prompt. Estimated input cost per 1,000 prompts fell from $0.3674 to $0.3451 at the study's assumed $0.10 per million input tokens. Both builds invited learning on 649 of 654 eligible prompts. The replay measures invitations. Establishing that an agent turned each invitation into a verified, useful rule requires a separate evaluation.

The [local runner](../regression/local.ts) reports requests, yes/no checks, tokens, estimated input cost and learning outcomes side by side. The 95th percentile uses the nearest rank. The comparison checks every paired prompt for new or repeated model inputs, additional requests, checks or input tokens and changed outcomes. A cheaper aggregate cannot offset a regression on an individual prompt. These checks protect a fixed replay. A research experiment can separately test whether extra work improves outcomes enough to justify its cost.

[Fourteen synthetic prompts](run.ts) exercised the packaged Codex hook and the archived hook at `ffff6b1` in disposable checkouts. Both produced the expected invitations on all 14. Four asked for both kinds of lesson, five for practices alone, one for a file convention alone and four for silence. The evaluation opens each private source in the disposable checkout, checks it against the recorded prompt and rejects missing or duplicated handles. We recorded [45 distinct Gemini Decision 2 requests](scores.json) with 32,285 input tokens. Identical inputs use the same answers across builds. This measures recognition and delivery. Rule authoring and activation happen later.

Five additional controls per adapter exercised Codex, Claude Code and Antigravity hook payloads. Holding the rest of a positive pair fixed, we varied only the independent file evidence or removed an answer needed for permission. All 15 controls passed. These are controlled replays at the hook boundary. They do not measure desktop UI delivery or count as independent model trials.

A [separate timing run](timing.json) alternated which hook went first, with fresh Gemini calls for every invocation. The updated hook completed 14/14 with the intended offers. The previous hook completed 13/14. On the remaining pair, it returned only the file suggestion and had an incomplete trace after 5,041 ms. Median wall time increased from 413 to 575 ms. The new hook waits for the common permission decision before requesting file evidence. Three ordinary mixed prompts also required an extra request to establish independence. These 14 pairs cannot establish a general latency or reliability improvement.

The [larger comparison](regression.ts) uses recorded model answers on matched prompts with identical refinements on each side. Each row includes overlapping development cases. Read the rows separately.

| Configuration | Prompts | Practice invitations on eligible prompts, both builds | Unwanted practice / file offers, both builds | Model requests before → after | Input tokens before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Package defaults | 836 | 364 / 366 | 1 / 0 | 5,354 → 5,377 | 2,902,055 → 2,695,112 |
| Earlier combined refinement | 1,268 | 575 / 582 | 0 / 1 | 9,013 → 9,087 | 4,645,591 → 4,350,777 |
| Project refinements | 1,412 | 649 / 654 | 1 / 1 | 10,090 → 10,196 | 5,187,039 → 4,872,167 |

No prompt gained or lost an invitation or skipped a permission check. The table compares the independent detectors at `ffff6b1` to the current hook. The new relationship checks cost more than the immediately preceding implementation. On the project panel, the previous replay at `9ab8827` used 9,509 requests and 4,697,478 input tokens. Checking for related instructions added 687 requests and 174,689 input tokens, about $0.0124 per thousand prompts at the study rate. [Per-case differences](component-cost.json) pin the new inputs and costs. These fixtures test first prompts with an unrelated active rule. The [two-session comparison](../live-practice-transfer.md) measures the additional work when related practices actually exist.

With the project refinements, five misses remain. Three stopped at novelty checks and two at endorsement checks. The model accepted a withdrawn reporting preference on `validation-0-8`. It offered both paths on `precision-5-3`, which asks for a conversion factor in a code comment. The original protocol counts the file offer as unwanted even though a file check is plausible. The new mixed-lesson cases explicitly test when both invitations are justified.

## What an annotation costs

An observed Codex turn with three annotated selections and a separate reply used 20 provider requests. Learning accounted for 14 requests and 7,634 of 13,258 input tokens. The count describes this turn only. The selected words are context. The human fields are the three comments and the reply.

The [learner](../../../session/learning.ts) classifies the human turn once. [Routing conditions](../../../session/learning-rules.md) choose which additional checks apply. In this example the 59 questions covered a learning restriction (1), session feedback (9), restrictions (3), routing (22), checks on four human fields (8), endorsement of selected text (6), method questions (8) and repeatability (2). The checks run in batches. Several need the whole turn to distinguish an endorsed quotation from a correction or an exception. The route reached feedback review but produced no actionable instruction. A trace of a comment is not a saved or enforced rule.

The [component fallback](../experience/heuristic-audit.md#what-could-nominate-a-passage) has a separate job. When practice review found neither guidance nor a restriction and the component branch is open, it can nominate an individual part of a human field. Each candidate is judged against the original turn. A positive answer still passes veto, attribution, permission and offer checks. The experiment below changes only reuse of complete, identical decisions.

## Repeated feedback in the same session

The [installed Codex replay](reuse.ts) sent two messages to each disposable session and repeated the pair in a second session. Both kept the first invitation and its source. In the control session we removed only the saved scores before the second message. Each hook started in a fresh process. The test uses recorded Gemini Decision 2 scores and input token counts, including [158 additional batches](reuse.json). The figures below count the second message only.

| Second message | Pairs | Pairs with reuse | Requests without → with reuse | Input tokens without → with reuse |
| --- | ---: | ---: | ---: | ---: |
| Edited annotation or request | 68 | 33 | 325 → 280 | 178,032 → 167,531 |
| Identical message | 13 | 13 | 177 → 36 | 74,920 → 10,293 |
| Unrelated new practice | 13 | 0 | 154 → 154 | 69,398 → 69,398 |

Of the 45 requests saved on edits, 35 used an unchanged selection and reply. Ten checked permission on identical human-authored text after only the quoted selection changed. Checks that read the changed text ran again. All 94 pairs preserved the learning decisions and invitations. The first message always triggered a practice invitation. Edits and repetitions triggered none. Each unrelated new practice received its own invitation.

In a second installed run we alternated which session went first, measuring the second hook from process launch to return. The median time fell from 67.3 to 60.2 ms for exact repeats. Edits measured 56.4 and 56.1 ms. Unrelated messages measured 66.8 and 66.9 ms. This local replay includes process startup. It does not measure Google's response time.

There were no exact duplicate batches within a first message. We also tested removing a repeated copy of the comment when the enclosing field already contained the same text. On 29 distinct requests this saved 492 of 16,607 input tokens, but 10 of 105 answers crossed a decision threshold. Across the full two-message paths, the changed answers opened additional checks. The 94 pairs used 797,935 tokens, up from 791,275, with unchanged invitations. We kept the original evidence. The replay above tests exact reuse only.

## Exact human quotations

The [nomination test](nomination.ts) exercises the installed prompt hook, extraction and record steps on Codex, Claude Code and Antigravity with controlled decisions. Codex also tests human comments paired with assistant selections. It verifies exact fields, offsets, authority checks, vetoes and an inactive proposal. These tests cover the mechanics of the workflow. They cannot establish how often a coding agent will correctly nominate a passage.

The repeated-feedback comparison retains all 158 recorded batches. Replacing sentence detection retired two prompts on the repeated `mf-061` task. The hook used to check “Cafe owner wants the menu left out.” and “Could you get the mural mockups ready for Monday?” separately. Removing those requests saved 296 input tokens in each arm. The test verifies that no edited, identical or unrelated follow-up generated an additional request to nominate a quotation.

### Which first turns would ask for a quotation?

An additional offline comparison used the 1,412 mixed turns from the project panel in [regression.ts](regression.ts). Both builds used the recorded descriptions of exclusion and permission from `c340dbb` so the question bytes matched the historical recordings. The control used the prompt workflow from `124fd95`. The other arm used the new nomination workflow. This was a comparison under historical question wording. The installed tests above exercise the current wording.

Of 1,412 pairs, 1,394 had complete recordings. Both arms produced 650 ordinary invitations. There were no changes in invitations, file offers or blocks, and no additional quotation requests in those 1,394 pairs. The control used 10,010 requests and 4,788,803 input tokens. The nomination workflow used 9,979 requests and 4,783,951 input tokens. Small differences in input usage do not establish a need to reduce first-turn evidence. An optimization needs a measurable benefit while retaining permission, attribution and scope.

All 18 incomplete cases reached an unrecorded whole-turn check on the new path. These are exactly the cases where the new invitation rate is unknown. Two carry an eligible practice. In `precision-5-1`, a person asks for a reproducible bug report alongside a task and a refusal of a different change. In `validation-7-3`, they request units and dates when reporting chart results. Sixteen are negative controls. For instance, `recheck-10-10` limits the Buy button text to 12 characters, which describes product behavior. `mt-111` withdraws a prior request. The other negatives are `confirm-0-7`, `mf-028`, `mf-129`, `mt-007`, `mt-014`, `mt-024`, `mt-064`, `mt-104`, `mt-116`, `mt-119`, `precision-5-9`, `recheck-1-7`, `recovery-7-7` and `recovery-11-9`. No missing response was assigned a score or counted as a pass.

## Reproduction

From the repository root with dependencies installed, run these local checks.

```sh
bun --no-env-file run build
bun --no-env-file pm pack --ignore-scripts --quiet
bun --no-env-file evals/session/discovery/run.ts
bun --no-env-file evals/session/discovery/timing.ts
bun --no-env-file evals/session/discovery/regression.ts
bun --no-env-file evals/session/discovery/reuse.ts
bun --no-env-file evals/session/discovery/nomination.ts
bun --no-env-file evals/session/annotation-learning.ts
bun --no-env-file evals/session/authoring-tree/passages/mixed/deadline.ts
```

For new synthetic cases only, `bun evals/session/discovery/run.ts live` uses the configured key to fill missing answers. Existing entries stay fixed. The [deadline replay](../authoring-tree/passages/mixed/deadline.ts) delays the same 1,117-token file request that uniquely matched the missing usage in the prior investigation. The practice still reached the agent. The delay is injected and does not establish what caused the original provider latency.
