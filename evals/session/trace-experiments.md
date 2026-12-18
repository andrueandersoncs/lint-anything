# Experiments · December 18, 2026

[Packaged exercise](trace-experiments.ts) for decision trace intents 5.1 through 5.7. Run `bun run build`, `bun pm pack --quiet` and `bun --no-env-file evals/session/trace-experiments.ts`. The fixture installs the archive in a disposable Git checkout, routes decisions to loopback and drives the actual hook handlers and dashboard HTTP API.

Three synthetic Codex conversations each contained a prompt and a final response. A session rule passed, and a project rule alone caused an intervention. Expected verdicts came from synthetic rule annotations. They deliberately disagreed for one case to exercise regression reporting.

| Check | Observed |
| --- | --- |
| Original offline replay | All three interventions and project verdicts preserved. No requests. |
| Offline replay with a new parent and edited project criteria | Missing answers marked as unavailable. No requests. |
| Fresh replay using a model version override | The new parent appeared on each prompt and final response, the unused project root disappeared, and the changed criterion turned three observed violations into proposed passes. |
| Incremental and full traversal | All six event outcomes agreed. Eighteen planned requests matched eighteen observed at the loopback server. |
| Explicit expected verdicts | One of three recorded verdicts and two of three candidates matched. Two improvements, one regression. |
| Selector side effects | Three invocations during capture. Zero during replay. |

A fourth conversation used a project with only a selector. Its prompt, edit request and edit result had empty rule lists. The original replay preserved all four outcomes, including the final response. A proposed routing condition attached to the selector appeared in all four graphs. Both traversal modes agreed on all four events, with five planned and five observed requests. A detached condition was rejected before any model request. Only the original hook invoked the selector.

A separate disposable DOM exercise drove the conversation checkboxes, new parent editor, criteria, paired traversal and sharing confirmation against the local dashboard server. It produced the same two improvements and one regression before the fix to load new routing conditions at the prompt. A deliberately changing score on a repeated prompt-only question produced a difference on the second event. Separate offline probes reported a fallback for both incomplete evidence and a model cascade. These extra probes used the source checkout.

These are checks of replay mechanics. Synthetic labels cannot establish which provider, threshold or hierarchy will produce better outcomes in practice. Replay fixes the agent's actions and available item evidence. It cannot predict new selector output or infer what an agent would have done after a different intervention.
