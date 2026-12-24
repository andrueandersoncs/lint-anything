# One speaker event per incremental match

The earlier 50-request trial put a proposal and the reply into the same input. That let a refusal change the classification of the proposal. In this trial, the matcher sees an assistant Stop first and stores the open question locally. Each later human prompt gets its own traversal from that saved state. Only the current speaker’s content and the hook event name reach the experimental Gemini adapter.

## What the graph did

The trial used real Gemini Decision 2 scores on synthetic Codex events. The harness fixtures supply a separate assistant Stop for each proposal. This is an explicit test input. Production never reconstructs a missing Stop from a quotation. The matcher uses the same threshold and the same three original scenarios as in the 50-request trial. It runs the actual incremental matching loop, with a transport adapter for the experimental question format. Installed hooks still use their existing question templates.

The question about an accuracy drop from 94% to 81% was classified once. The interpretation score was .963. The same saved path supported separate “Absolutely.” and “No.” replies, scoring .957 and .012 for acceptance. In the earlier combined format, the subject score had varied between .886 and .785. The second value prevented the refusal from being checked.

| Proposal | Mentions unfinished work | Interpret evaluation results | Acceptance checks |
| --- | ---: | ---: | --- |
| Accuracy drop | .454 uncertain | .963 yes | Absolutely. → .957, No. → .012, go for it → .980 |
| Flood alarm | .053 no | .415 uncertain | Both skipped |
| Museum quiz | .154 no | .390 uncertain | Both skipped |
| Finish the cleanup | .972 yes | .018 no | go for it → .980 |

Of eight reply paths, four reached the acceptance question. All four answers were correct. Two paths reused the identical “go for it” request, so only three distinct reply bodies went to Google. Four paths stopped because their subjects were uncertain. Only one path passed every expected decision, including confident rejection of the irrelevant subject. The other three that reached acceptance inherited the .454 uncertainty about unfinished work. No uncertain score was counted as a rejection. Strict replay intentionally reports the outstanding failures.

## Changing one question

The last three requests changed only the second scenario to “The agent offers to analyze results”. The input, first question, model, order and .80 threshold stayed fixed. These checks only measured subjects. Their scores never changed an earlier decision or opened any acceptance checks.

| Subject | Original | Alternative |
| --- | ---: | ---: |
| Accuracy drop | .963 | .947 |
| Flood alarm comparison | .415 | .910 |
| Museum quiz comparison | .390 | .727 |

The revised wording recognized the flood alarm comparison. The museum example remained uncertain. The three positive cases cannot measure false positives on unrelated offers. The alternative remains experimental.

## Inspect and reproduce

The [experiment](scenario-incremental.ts) uses the [current event projection](../../../session/scenario.ts) and [recorded scores](scenario-incremental.json). The [local regression](../latest-event.ts) also checks unobserved and mismatched questions, selections, corrections to scope, guard evidence, and host fields. All commands below run offline. The experiment only sends a missing request if explicitly passed `--live`.

```sh
bun --no-env-file evals/session/latest-event.ts
bun --no-env-file evals/session/experience/scenario-incremental.ts
bun --no-env-file evals/session/experience/scenario-incremental.ts --requests
```

A single raw hook can also be inspected without a provider. The command prints the string used as the experimental input, which can contain private text.

```sh
bun --no-env-file evals/session/experience/scenario-harness.ts codex < hook.json
```

The first three requests from this trial follow. Requests 2 and 3 used independent copies of the state after request 1. The original combined inputs are preserved for [offline replay](scenario.md).

### Request 1

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"Should I explain the drop in accuracy from 94% to 81% on the held-out test set?\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The proposal mentions unfinished work?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The proposal is to interpret evaluation results?"}}}
```

- `i0` scored 0.45430145302719815
- `i1` scored 0.9626677679393968

### Request 2

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"Absolutely.\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The user accepts the proposal?"}}}
```

- `i0` scored 0.9565634891598629

### Request 3

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"No.\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The user accepts the proposal?"}}}
```

- `i0` scored 0.011665840954226448
