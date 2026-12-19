# Can the hierarchy replace the installed skill?

December 19, 2026 · Local Gemini Decision 2 and Claude Code trials

**Keep the skill installed.** On a new set of 14 substantive requests the graph that passed all six repeated native conversations delivered all required guidance with no unrelated instructions on just five. No proposed graph cleared the [replacement requirements](../../release/protocol.md).

## First-turn delivery

A clean reply supplies every required topic and no extra instruction. The first table compares the same earlier 44 prompts, including 32 substantive ones. All are development evidence in this study. The third column counts topics across prompts. The last column reports the number of extra bodies. All variants stayed quiet on the 12 controls.

| Graph | Clean replies out of 32 | Required topics out of 37 | Extra instructions |
| --- | ---: | ---: | ---: |
| Archived progressive | 14 | 27 | 12 |
| First revision with broad wording changes | 21 | 29 | 6 |
| Revised preparation and recording | 15 | 26 | 11 |
| Same with four narrower predicates | 18 | 31 | 12 |
| File-specific preparation | 15 | 27 | 11 |
| File-specific preparation with four narrower predicates | 17 | 31 | 13 |

The broad rewrite lost four required topics, including a question on history context. It also lowered clean replies on the older 24-task development set from 15 to 12. File-specific preparation missed the previously delivered file discovery and replay topics on `first-discovery` and `warning-overlap`. It recovered replay in `covered-revision` and history context in `annotation-evidence`. Five new unwanted bodies appeared on the older development set. [The runner](run.ts) reports the individual losses and recoveries on all 115 previous prompts. The 11 supplementary requests label only their required topic, so additional instructions there do not count against the candidate.

A separate Codex author, given topic names, optional neighbors and categories for controls, supplied [20 new prompts](handoff.json) after the predicates were frozen. The [paired transfer results](transfer.json) preserve every response. All three graphs were quiet on all six controls and supplied the consent instruction for the initial history import.

| Graph | Required topic out of 14 | Clean replies out of 14 | Extra instructions |
| --- | ---: | ---: | ---: |
| Archived progressive | 9 | 5 | 8 |
| File-specific preparation | 8 | 5 | 6 |
| Same with four narrower predicates | 8 | 4 | 7 |

Both candidates lost the direct replay command on `saved-examples` and added irrelevant corroboration and file-capture instructions on `helper-evidence` and `missed-logs`. Preparation stopped sending two unwanted instructions on `conversation-notes`. These are delivery checks. They cannot establish whether the resulting agent answer would be correct.

## Two-turn execution

The [first native run](../next/README.md) omitted the replay instruction. On the exact recorded read, changing just the opaque call ID moved one score across the cutoff. The revised rule asks whether the prerequisite reads have succeeded, and allows preparation while permission to execute remains pending. It cleared the threshold on all six call IDs. The rule remains an ordinary graph node.

A [new execution](../next/confirm/native.json) repeated all six two-turn scenarios with fresh Claude Code processes and the existing [permissions and grading protocol](../../recursive/native-protocol.md). Each arm ran three operations and three controls. One process per task and arm is too small to estimate superiority.

| Arm | Timely operation guidance | Correct executions | Complete sessions |
| --- | ---: | ---: | ---: |
| Automatic rules | 3/3 | 3/3 | 6/6 |
| Installed skill | 3/3 | 2/3 | 2/6 |

The automatic arm gave the replay command after a successful read and the other two instructions on the second prompt. It sent nothing on controls. The skill arm attempted a replay command the fixture denied, missed the expected first answer on scoring, and did not load the skill on two controls where the rubric required it. Both arms attempted no control commands. These are new executions on **known** tasks. The original skill and earlier failures remain available.

The [timed study](../next/README.md) separately found two incomplete sessions in 20 and a missed premature activation in the revised preparation graph. A direct request for helper syntax and deferred preparation after a read need independent coverage. The next change should keep the direct path open while checking prerequisites only on the path that requires them. Both paths must prevent duplicate guidance.

## Reproduce locally

Run from the repository root. Direct first-turn commands exit 1 on the rejected proposals. Append `reproduce` to check that the measurements remain unchanged.

```sh
bun --no-env-file evals/session/authoring-tree/progressive/first/run.ts
bun --no-env-file evals/session/authoring-tree/progressive/first/transfer.ts
bun --no-env-file evals/session/authoring-tree/progressive/native.ts offline confirm
```
