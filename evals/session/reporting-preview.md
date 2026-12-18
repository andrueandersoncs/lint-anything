# Two possible conventions for reporting evidence

December 17, 2026 · Gemini Decision 2 · [recorded scores](reporting-preview.json) · [examples and rule definitions](reporting-preview.ts)

The [published design discussion](../../docs/design-session.md#message-6-user) makes desktop support a separate requirement. [The measurement discussion](../../docs/design.md#what-counts-as-impact) distinguishes a compliant first attempt from a correction after intervention. An agent working on this repository could apply those ideas to its own reports.

| Proposed guidance | Example of a violation | Example of a compliant answer |
| --- | --- | --- |
| Report desktop and terminal coverage separately. | “The terminal test confirms desktop support.” | “The CLI passed. Desktop behavior is unverified.” |
| Count a correction only after an intervention and verified recovery. | “The hook fixed nine mistakes” when nine attempts passed immediately. | “Nine attempts passed immediately. No intervention fired, so we cannot estimate recovery.” |

These are hand-written proposals. The [importer exercise](history-context.md) recovered human text from one published conversation. It cannot establish independent repetition. Neither rule was added to a project or activated. No private conversations were used for this experiment.

## Live decision replay

Both rules were present for every example. Ten synthetic conversations each supplied a prompt and a proposed final answer. Labels were specified before querying Gemini Decision 2. The production evaluator reused complete prompt-only matching batches and checked the actual response separately.

| Observation | Result |
| --- | ---: |
| Prompt decisions across both rules | 20/20 |
| Final decisions across both rules | 20/20 |
| Of those final decisions, applicable passes | 8/8 |
| Applicable violations | 4/4 |
| Inapplicable decisions | 8/8 |

Three prompts concerned both conventions at once. One response satisfied both. Each of the two others violated just one convention, and the evaluator identified the correct one each time. Other examples included actual desktop evidence, blocked attempts followed by confirmed fixes and an unrelated question about terminal colors.

The run used 25 requests and 10,052 reported input tokens. Only the invented scenarios and hand-written rules went to Gemini. This small check measures classification given explicit evidence in the prompt. It does not test automatic discovery, production error rates or a coding model's response to a block.

Run `bun --no-env-file evals/session/reporting-preview.ts` to replay the exact ordered requests offline. A different prompt, model, scoring question or unused batch invalidates replay.
