# Teaching the agent how to present a new rule

December 18, 2026 · Bun 1.4.4 · package 0.12.0 · isolated checkouts

The [exercise](feedback.ts) starts with empty project memory. A synthetic user corrects a proposal that omitted an example of when the proposed rule should stay silent. They explicitly ask for that example on future proposals unless waived. This standing instruction qualifies for immediate verification. A one-off request would not establish the same authority.

| Design criterion | Observed result |
| --- | --- |
| AC 3.1 · Recognition | The Codex prompt hook included the original task and answer when classifying the correction. The helper recorded a proposal and left it inactive. |
| AC 3.2 · Verification | A draft covering any mention of a session rule failed development replay. The optimizer selected the alternative limited to proposing a rule without a waiver. Neither step opened the reserved pair. Review checked both new reports about database rollbacks and activated the narrower draft. |
| AC 3.3 · Transfer | Only the approved rule Markdown moved to a separate Claude Code checkout. A fresh proposal about failed builds received the reminder once. A greeting, a bug fix, a question about rules and a request waiving examples each reached the matcher and received no reminder. |
| AC 3.5 · Intervention | With empty memory, a proposal omitting the example drew no intervention. With the learned rule, the same proposal prompted a revision. A separate response including a silent case passed. Disputing the warning directed the agent back to the same rule for review and left the active file unchanged. |

The run invoked installed prompt, review and Stop helpers with synthetic hook payloads. Scripted loopback judgments and supplied drafts isolate the learning and enforcement paths. This measures whether those paths work together. It cannot establish how often a coding agent discovers the right lesson, whether its example is useful, or how reliably a real model recognizes the correction. The exercise neither imports history nor changes this project's active rules.

From the repository root, build and pack the current checkout, then run the exercise.

```sh
bun run build
bun pm pack --ignore-scripts
bun --no-env-file evals/session/authoring-tree/feedback.ts
```
