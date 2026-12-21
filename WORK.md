# Development work and cleanup

**Before starting a feature**, link the [public draft and maintainer decision](docs/design.md#document-features-before-implementation) here. Keep unapproved proposals separate from implementation work. [Current behavior and limitations](docs/feature-status.md) cover the existing features under evaluation.

**Open release work.** [Qualification, outstanding features and legacy cleanup](docs/release-readiness.md) are tracked separately from local regression results. Run `bun --no-env-file evals/session/release/readiness.ts` for the release holds. Start with the current six-client install and upgrade matrix, including human-submitted Codex prompts.

- [x] Desktop refinement — [Verify receipts and CLI decisions](evals/session/release/verify.ts) for [three desktop apps](evals/session/release/README.md). Keep the earlier pilot and failed attempts separate.

Run `bun --no-env-file evals/session/regression/work.ts` for the open list. Resume at the first open item. Add follow-ups and cleanup here as soon as they surface.

The [local suite](evals/session/regression/local.ts) prints this list and fails on unchecked tasks, missing records or missing verification. Run `bun --no-env-file evals/session/regression/local.ts` for the installed regressions and `bun --no-env-file evals/session/regression/dogfood.ts` for the live checkout audit.

## Findings from the [prepublication review](evals/session/regression/audit-2a62957/README.md)

- [x] Tool verdicts — [Replay matched and unrelated operations](evals/session/regression/scopes.ts) and keep multi-tool claims inconclusive when evidence is missing.
- [x] Holdout evidence — [Reject uncertain matches and verdicts](evals/session/regression/delivery.ts) alongside the positive and reversal cases.
- [x] Reviewer outcomes — [Check collaboration signals and independent reply enforcement](evals/session/regression/delivery.ts) without crediting an unverified review.

[Follow-up results and limits](evals/session/regression/README.md#prepublication-follow-up)

**Desktop coverage limit.** One delayed shell result in an earlier review arrived after roughly 2.5 MB of intervening records. The [installed regression](evals/session/regression/delivery.ts) now covers delayed status recovery across compaction. Missing transcripts and genuinely unpaired results still limit coverage.

## Incremental matching

[Results and limits](evals/session/regression/README.md#localized-invalidation-and-continuity)

- [x] Localized invalidation — [65 prompt-only scores](evals/session/trace-intents.ts) survive an unknown tool outcome without a new request.
- [x] Enforcement continuity — [recorded Gemini decisions](evals/session/regression/delivery-gemini.ts) preserve the independent intervention and correction. Unknown outcomes cannot earn a pass.
- [x] Cross-turn reuse — [installed hooks](evals/session/regression/delivery.ts) reuse identical current-turn inputs and invalidate changes to intent, model, ancestry or cancellation.
- [x] Autonomous optimization — [dashboard replay](evals/session/regression/delivery.ts) verifies a proposed scope on a separate conversation and rejects a counterexample without changing active rules.
- [x] Cleanup — retired the blanket invalidation gates, updated replay and documentation, and [checked the installed hooks and dashboard](evals/session/regression/dogfood.ts) for drift.

## Shared instruction conversion

- [x] Source coverage — [Reproduce discovery and source checks](evals/session/conversion/extract.ts) over both instruction files and the skill references.
- [x] Independent prompts — [Compare automatic drafts and refined branches](evals/session/conversion/contrast.ts) on the same nine held-out tasks. Preserve the three initial failures.
- [x] Shared verification — [Exercise the packaged helper and hooks](evals/session/conversion/run.ts) with guide, skill and corroborated transcript examples.
- [x] Native comparison — [Check Codex replies and disclosures](evals/session/conversion/native.ts) in isolated projects with and without static guidance.
- [x] Learning continuity — [Compare new and already covered feedback](evals/session/conversion/commands/learning.ts) with and without rule conditions.
- [x] Command migration — [Compare the deployed rules with their predecessors](evals/session/conversion/commands/peers.ts) and check the [separate confirmation cases](evals/session/conversion/commands/confirmation.ts).
- [x] Command execution — [Compare Codex command receipts and replies](evals/session/conversion/commands/native.ts) in isolated static and rule-only projects.
- [x] Command corrections — [Check delivery, correction credit and task changes](evals/session/conversion/commands/installed.ts) through the installed hooks.
- [x] Finding interpretation — [Preserve previous decisions](evals/session/conversion/findings/peers.ts), [check learning](evals/session/conversion/findings/continuity.ts) and [compare native answers](evals/session/conversion/findings/native.ts).
- [x] Finding lookup — [Preserve the earlier graph](evals/session/conversion/lookup/peers.ts), [verify corrections](evals/session/conversion/lookup/confirmation.ts) and [compare native answers](evals/session/conversion/lookup/native.ts).
- [x] Finding diagnosis — [Compare actual reads and answers](evals/session/conversion/diagnosis/native.ts) on identical findings with different causes. [Verify corrections](evals/session/conversion/diagnosis/confirmation.ts) and [prevent irrelevant exit guidance](evals/session/conversion/diagnosis/exit.ts).
- [x] Finding disputes — [Reassess quoted evidence](evals/session/disputes/run.ts), preserve genuine violations and separate review from verified fixes. [Native Codex results and scope](evals/session/disputes/README.md).
- [x] Autonomous refinement — [Test verified activation and failure recovery](evals/session/disputes/loop.ts) for confirmed false positives. [Exercise one native Codex turn](evals/session/disputes/refinement.ts).

**Open migration work.** Keep both originals until the [coverage inventory](evals/session/conversion/README.md) accounts for every instruction, including [skipped passages and references](evals/session/conversion/review.json) and compound procedures. The meaning of the reason field on running.md line 36 is verified. [Diagnosing a specific finding](evals/session/conversion/diagnosis/README.md) now uses both the item and the rule. Eight [command and CLI status practices](evals/session/conversion/commands/README.md) are active. Three [report interpretation practices](evals/session/conversion/findings/README.md) are active. [Rule lookup](evals/session/conversion/lookup/README.md) now preserves subdirectories. Desktop agents preserved allowed inputs on the planted findings. Next verify genuine fixes and reruns alongside natural false alarms, replay, authoring, consent and remaining project conventions. [Compaction replay](evals/session/regression/delivery.ts) recovers delayed command outcomes. [Ephemeral Codex](evals/session/conversion/lookup/execution.ts) can omit the transcript. Keep execution claims unverified in those hooks unless a correlated receipt is available.

**Open hook evidence work.** Two desktop-control requests also lacked matching results during the release pass. [The installed exercise](evals/session/graph-leaves.ts) now reproduces the pair and checks that no selector starts. In this checkout the host rejected a cleanup command before execution. The live audit saw a request without a result. The rejection appeared in the outer tool response, with no correlated command completion. Reproduce the missing result alongside the [collection cases](evals/session/regression/collection.ts). Distinguish a confirmed host rejection from a still-running tool only with authoritative evidence tied to that request. Keep the outcome unknown otherwise. The [ephemeral Codex run](evals/session/conversion/lookup/execution.json) separately has a client receipt but incomplete result and Stop traces.
