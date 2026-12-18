# Multiple active branches in installed hooks

December 17, 2026 · Bun 1.4.4 · package 0.12.0 · changes after `e0e29f4`

The [independent reviewer](vision-review.md) compared the original implementation with the [design record](../../docs/design.md), reproduced a missed correction and revisited [all 27 acceptance criteria](vision-review.md#verdicts-on-all-27-proposed-checks) after the changes. This page records what changed. The [evaluation index](README.md) retains the earlier experiments and failure cases.

## When two paths apply

“Fix checkout and open a PR” can activate editing and publishing together. Both routes can lead to the same instruction. The matcher evaluates that child once, using its own condition and the scope and evidence of its parents. Finishing the edit can retire one route while the publishing route keeps the instruction relevant. An uncertain parent leaves the child eligible for a question. Only confident rejection of every route prunes it. Explicit conflicts withhold both instructions. The model checks compatibility among the rest.

The hook keeps the last complete **match** batches in checkout-private session state. A proposed read cannot invalidate a rule concerned only with the user's request. A successful edit changes the evidence for a result-dependent child. When a provider sees several questions together, the hook requires the entire ordered group to remain unchanged. A changed sibling can therefore cause extra work. This design prioritizes reproducing the same provider input. Human messages are always included. Unknown dependencies, incomplete evidence and cascades use fresh matching. Compliance, compatibility and resolution always use new checks.

| Check | Observed result |
| --- | --- |
| [Overlapping branches, AC 2.1 and 4.1–4.2](branches.md) | 49 paired installed invocations agreed across all three clients. Reuse skipped 222 of 414 match questions, with 144 compatibility and 219 verdict questions in both arms. The shared child survived closure of one route. A user reversal cleared all guidance. |
| [Native CLI delivery, AC 2.1](branches-native.md) | On the first coding request after a successful edit, all three clients received the new instruction once. It appeared zero times before the edit. Antigravity used the next matching invocation. The actual clients wrote files and ran commands with loopback coding and decision responses. |
| [Desktop delivery, AC 2.1 and 4.1–4.2](desktop-late.md) | Codex, Claude Desktop and Antigravity each wrote the initial code and replied with the second code after the edit succeeded. All three Stop hooks captured the expected reply. The desktop agents used live coding models and a loopback decision service. |
| [1,000 leaves, AC 4.2](production-hooks.json) | Across 30 installed processes, 1,631 match questions versus 3,200 in the [archived full traversal](incremental-hooks-full.json). The behavior digest, 56 compatibility checks, 85 verdict or resolution questions, one denial and one verified correction agreed. |
| [Limits and recovery, AC 1.4 and 4.2](production-limits.json) | Flat, small and nested graphs reused complete batches. At 4,096 scores the next read used zero match questions. At 4,097 it asked all 4,097 again. A stall, cancellation, obsolete format and screened prompt each left no reusable stale result. |
| [Gemini Decision 2, AC 4.4](branch-report.md) | 20 fresh pairs of tasks with two simultaneous instructions and one shared late instruction. Both arms matched 100/100 labeled assessments, including all 60 disclosures, with no timeouts. Total assessment time fell by 48.6% (95% interval 46.3% to 50.8%). |

The timing result covers explicit module identifiers on a 91-leaf graph. At the [benchmark rate](pricing.md) of $0.10 per million input tokens, the 1,796,840 reported inputs cost about $0.18 across both arms. The estimate excludes coding agents. [Earlier trials](incremental.md) include shared misses and a full traversal over the deadline. Their original protocol and observations remain unchanged. The [later user decision](../../docs/design.md#implementation-request--december-17-2026) and the independently specified [mixed workload](branch-protocol.md) are recorded separately.

## Learning, history and impact

- [Optimization and restructuring](maintenance.md) now score applicability and verdict alternatives separately, detect ancestor misses and compare the whole graph before activation. A narrow change that displaced a peer at the prompt failed under the real disclosure budget. Shortening the instruction restored earlier disclosure and passed. A final case already evaluated for a peer, including as a prefix of a longer trace, was rejected. A suggested restructuring alone cannot edit any rule.
- In a [new cross-host transfer](author-vision.md), Gemini rejected an overbroad scope and a failed final example. After optimization, the verified rule transferred from an installed Codex hook to fresh Claude Code projects. Both Claude models followed it on the first relevant response, compared with neither on empty memory. Neither received it on the control. The teaching exchange was scripted and the rule was drafted by a coding agent. A single convention cannot establish general improvement.
- The [real Codex history preview](history-project.md) assessed 103 human fields in six sessions with Gemini Decision 2. It produced one inactive proposal about the source of project rules. All ten draft decisions matched their labels.
- [History import](history-context.md) recovered three independent supporting exchanges with explicit context consent. Human-only consent sent no assistant or tool events. Imported evidence earned zero live credit. A separate check recovered 51 comments and three requests from the published design conversation, all from one source. [Two hand-written reporting conventions](reporting-preview.md) matched 40/40 labels on synthetic scenarios using Gemini Decision 2.
- [Impact accounting](impact.md) separates a continuous reminder from individual opportunities. Distinct PR targets resolved in either order, including after concurrent proposals. Written responses on separate turns retained their own outcomes. Audit examples include unresolved or unintervened breaches.
- [CLI compatibility](cli.json) matched on 21 comparisons. Clean and upgrade probes, duplicate setup, removal, tool linking, permission denial and the [static baseline](hosts-baseline.json) ran in disposable local projects. The [earlier desktop study](desktop.md) covered clean and upgrade sessions. Automated Codex messages lacked prompt evidence and one Antigravity completion lacked final text. The separate [post-edit trials](desktop-late.md) passed on all three desktop clients. An [accidental repeat](desktop-late.md#accidental-negative-control) after the Codex hooks were removed used the fallback in both the file and the reply.

## Follow-up on Codex comments

The [installed Codex hook](codex-annotations.md) and [history importer](history-context.md) now share a decoder. They exclude the selected assistant text and withhold prior context from feedback detection when the comment could refer to an older answer. All 12 requests from valid prompts contained the expected human text. A duplicate and five rejected prompts generated zero calls.

All three [desktop receipt trials](desktop-late.md) used the package with SHA-256 `afbc0c40e947396a99e1c1c01421b97544a4caf36f4ff76aac5c98b0734315bf` before this change. The updated archive, `1a925af19d6f956bf5b5100b0c665a29340b3977b6c65848748f994e121d7bd3`, reproduced every field except the package digest in both [49 paired hook checks](branches.json) and [12 native CLI requests](branches-native.json). The [CLI comparisons](cli.json) also passed on the updated build. The desktop probes used a plain prompt. The final build with support for completed Codex user messages and cutoff isolation (`cff6e8facaaffc838cdf702ca8d336e64baa4acede800836bb16654e33ddda0a`) also reproduced all 49 pairs, 12 native requests and 21 CLI comparisons.

## Reproduction

Start at the repository root with the dependencies installed. The [evaluation index](README.md#how-to-reproduce) lists the base CLI, setup, dashboard and historical checks. The following commands use local fixtures or recorded responses. The installed client exercise requires the three local binaries.

```sh
bunx tsc --noEmit
bun run build
bun pm pack --quiet
bun --no-env-file evals/session/branches.ts
bun --no-env-file evals/session/branches-native.ts
bun --no-env-file evals/session/desktop-late-report.ts
bun --no-env-file evals/session/reporting-preview.ts
bun --no-env-file evals/session/incremental-hooks.ts production
bun --no-env-file evals/session/incremental-hooks-limits.ts production
bun --no-env-file evals/session/maintenance.ts | diff -u evals/session/maintenance.json -
bun --no-env-file evals/session/codex-annotations.ts | diff -u evals/session/codex-annotations.json -
bun --no-env-file evals/session/history-context.ts | diff -u evals/session/history-context.json -
bun --no-env-file evals/session/author-vision.ts
bun --no-env-file evals/session/branch-report.ts | diff -u evals/session/branch-report.md -
```

The archived prefix, intervention and incremental runners accept the exact revised source fingerprints and still require the original scheduled cases, ordered question digests and outcomes. Replaying the measurements preserves the original times, token counts and model scores. Rebuilding the package can change the archive digest. Timing fields from new local executions vary.
