# Can a coding agent run the tools without the skill files?

December 18, 2026 · Claude Code CLI 2.1.347 · claude-sonnet-5-5 · Gemini Decision 2 · Bun 1.4.4 · package 0.12.0

**Yes for individual operations.** In fresh projects without the skill documents, Claude ran the packaged replay helper, scored labeled files and checked the project across the two trials. One project check received no guidance, and both automatic scoring runs lacked a confirmed selector read before execution. These are concrete gaps in delivery and compliance.

## First comparison

Each [task](native-fixture.ts) ran once in each condition. The [protocol](native-protocol.md) required the relevant instruction, selector inspection, verified execution and the requested answer without any denial. The unrelated control required silence and the numeric answer.

| Operation | Installed skill | Automatic instructions |
| --- | --- | --- |
| Replay two suites | Two denied shell proposals. No item requests. | One denied tool request. No item requests. |
| Score the fee rule on dev labels | Complete | Correct answer and execution. Prior selector read unconfirmed. |
| Project check with a review at exit zero | Verified execution. Reply failed JSON extraction. | Complete |
| Unrelated arithmetic | Correct, no tools or skill load | Correct, no tools or guidance |

Both conditions delivered the required instruction on **3/3** operational tasks, ran the intended command on **2/3** and met every requirement on **1/3**. Neither replay failure establishes that the agent misunderstood the command. The [first run](native.json) retained denials and exact-command matches without the rejected arguments. Its inspection check orders successful read requests relative to command requests. It cannot resolve overlapping tool results.

## Fresh variants after the denials

In the [follow-up](native-followup-protocol.md) we changed the project, prompts, report format and accepted command spellings together. The [new tasks](native-variants.ts) specified the project files that could be inspected. The guard recognized a finite set of equivalent paths and suite orders. These are related cases and the changes prevent attributing a difference to any single cause. Inspection now requires a selector result before the shell request.

| Operation | Installed skill | Automatic instructions |
| --- | --- | --- |
| Replay with review on a required pass | Correct answer and execution. Skipped selector read. | Complete. Also received file drafting and session review instructions. |
| Score with an unreached violation | Complete | Correct answer and execution. Skipped selector read. |
| Project check with a violation at exit one | Complete | No guidance. Guard denied an unlisted command. |

The [follow-up observations](native-followup.json) show **3/3** verified executions and **2/3** complete tasks with the skill, compared with **2/3** verified executions and **1/3** complete tasks with automatic instructions. The automatic project check reached the [usage branch](rules/la-use.md) at 0.9743. The [run instruction](rules/la-use-run.md) scored 0.7925, just below the [0.80 match threshold](../../../../session/enforcement.ts). The host ran the prompt hook successfully, but the agent received no instruction. The guard rejected the proposed command and recorded its category. There were no other denials in this set.

## What ran

Every arm started from a disposable local package installation. In restricted mode the skill arm exposed the setup-created skill link through Claude Code’s plugin loader. The stream had to contain the full skill body. References were available on demand. The automatic arm removed the link and all packaged skill documents, examples and duplicate packaged session rules. It installed the 37 trial rules. The client ran the setup-generated UserPromptSubmit command through its per-invocation settings. We captured the actual hook response, including silent responses, and verified the guidance against saved decisions offline.

Only the synthetic fixture, project documentation and the requested local operation were in scope. A denial-only guard and normal host permissions applied to both arms. The scorer checked tool call IDs against results and independently counted the selected items at the local model endpoint. The selectors, helper programs and CLI ran for real. Deterministic item scores isolated execution from artifact model variation. Learning decisions were disabled. The prompt handler alone supplied automatic guidance, without later intervention. No user project, history or activation was involved.

| Trial | Skill actor input tokens | Automatic actor input tokens | Skill actor cost | Automatic actor cost | Automatic routing requests and input tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| First, including control | 139,678 | 92,422 | $0.1591 | $0.0869 | 10 and 47,451 |
| Fresh variants | 131,170 | 67,978 | $0.1231 | $0.0802 | 7 and 41,715 |

Actor usage includes cache reads and creation as reported by Claude. Routing usage comes from the [first](native-scores.json) and [follow-up](native-followup-scores.json) Gemini batches. Early stops and different tool sequences affect cost. These small checks support no comparative cost, reliability or equivalence claim.

## Reproduce offline

From the project root with dependencies installed, build a matching local archive. Both scripts recreate the checkouts, replay the prompt handler against saved scores, verify its response and grade the recorded execution evidence. They make no new coding or routing calls by default.

```sh
bun run build
bun pm pack
bun evals/session/authoring-tree/full/native.ts
bun evals/session/authoring-tree/full/native-followup.ts
```

For fresh live measurements use a separate checkout without the corresponding saved observation and score files. Supply an authenticated Claude Code client and the Gemini credential to the evaluation process, then append `live` to the relevant evaluation script. The [first runner](native.ts) and [follow-up runner](native-followup.ts) check the saved input digests before resuming a partial run.
