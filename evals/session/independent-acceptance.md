# Independent acceptance audit

**December 18 update.** The original AC 1.3 and 5.2 observations below predate the change to session evidence. Visible text can now include paths, URLs and credentials. See the [current evidence checks](authoring-tree/recursive/novelty.md#evidence-boundaries).

December 17, 2026 · package 0.12.0 · macOS arm64 · Bun 1.4.4 · working tree based on `9f4cfc144124b8be32baed21742a4d72f40cb928`

**Release verdict — signed off for the documented local project paths.** All 27 proposed acceptance checks passed within their stated fixtures and experiments. Zero failed and zero remain open in that scope. Each of the six clients produced a complete project trace. Codex Desktop requires a user-submitted message in a local project for the verified path. Connector submissions remain unsupported. Antigravity sometimes lacked final text. Keep full traversal as the default. The comparative evidence establishes no advantage over static instructions or a neutral review.

I reviewed the [decision record and acceptance criteria](../../docs/design.md#phased-implementation-plan), [annotated session](../../docs/design-session.md), project instructions at `9f4cfc1:AGENTS.md`, code, fixture definitions and saved observations independently of the implementation. This review used offline replays and synthetic in-memory events. Live client, package-installation and dashboard observations below come from the linked runs. No private sessions, user settings, network requests or new provider calls were used for this audit.

I supplied the [eight new receipt prompts and labels](receipt-flat-cases.ts) after the rule author froze the candidate. I also graded the [shuffled correction responses](correction-review.json) before seeing their pairings. Those are secondary judgments. The [original grading plan](correction-plan.ts) still determines the primary counts.

**Pass** applies to the stated fixture or completed experiment only. **Fail** means an observed outcome violates a required condition. **Open** means the evidence leaves part of the check unresolved. A completed experiment can disprove a proposed improvement. The [evaluation protocol](../../docs/design.md#evaluation-protocol) requires a fresh holdout after tuning.

## Earlier verdict on December 17, 2026

> **Release verdict — changes required.** Of 27 criteria, 21 passed, 2 failed and 4 remain open. I withhold full release sign-off.

The two failures were 2.1 and 6.3. The [revised hierarchical rules](receipts.md) still missed “Why this change? Fix it.” and “Verify the fix.” The initial desktop evidence lacked a successful Codex upgrade. Checks 2.2, 3.3, 3.5 and 6.4 were open because of three premature passes, simulated teaching, reused development questions and an outdated compatibility report. The tables below give the subsequent evidence for each. The new rule studies evaluated different conditions. The original misses remain recorded.

The first review also attributed missing guidance to an absence of events in three projectless probes. The [session-specific inspection](desktop.md#codex-desktop) corrected that inference. Only the untrusted probe had no events. Four trusted connector traces across the projectless and project cases each had seven events without a prompt. All four remained incomplete.

## Phase 1 — Compatibility and event handling

| ID | Verdict | Evidence and assessment |
| --- | --- | --- |
| AC 0.1 | Pass | [Paired installations](cli.ts) compare streams, exits and file changes before saving one equal record per pair in [cli.json](cli.json). All seven projects have normal, debug and help results. Empty, session-only and invalid exited 2, violating and mixed 1, passing and uncertain 0. All help exits were 0. Only existing answer-cache files appeared. Their presence was compared, with volatile SQLite contents excluded. CLI sources have no diff against the base. |
| AC 0.2 | Pass | [Six families](scenarios.ts) contain 23 traces, 66 prefix labels and an unrelated prompt per family. I reproduced the [fixed benchmark](benchmark.json) excluding local timings. The [runner](benchmark.ts) compares two full runs per arm, including opportunity IDs and counts, and passes only prior and current events to the judge. The model-ledger replays separately preserve the observed mistakes. |
| AC 0.3 | Pass | The [baseline harness](hosts-baseline.ts) holds client settings constant across new projects. I paired [36 receipts](hosts-baseline.json) by client and family. All 18 A requests lacked the evaluated guidance and every B request contained all six bodies, 108/108. [Host limitations](hosts.md#ac-03) and [declared pilot bounds](coding-protocol.md) identify gaps. This proves context delivery. Behavioral results belong to the separate coding trial. |
| AC 1.1 | Pass | [CLI observations](onboard.jsonl), [desktop traces](desktop.json) and the [version matrix](hosts.md) show a prompt, linked edit, successful and failed commands and visible completion on all six local clients at least once. Both Claude Desktop trials and both human-submitted Codex Desktop project trials had all eight events and correct receipts. Antigravity App lacked final text on clean setup and passed upgrade. One repeated Antigravity CLI turn also lacked complete Stop evidence. The probes used adapted setup prompts and loopback decision responses. |
| AC 1.2 | Pass | [Installed replay](hooks.ts) and [isolation and resume rows](hooks.json) show one distinct disclosed opportunity per relevant checkout, one verified correction in the expected session and zero in the checkout with a result before its request. Duplicate deliveries, two stale results, simultaneous proposals, scope reversal and resumed evidence are exercised. The unrelated session received no guidance. |
| AC 1.3 | Pass | [Marker checks](hooks.ts) record [zero excluded markers and zero expired live rows](hooks.json). The visible control reached the detector. Tool output, reasoning, credentials, private addresses, foreign content and a quoted instruction stayed outside the inspected requests, streams and files. The [dashboard fixture](impact.ts) separately checks omitted identifiers and prose and [safe samples](impact.json). Cleanup forces expiry before the next write. Coverage is limited to the specified formats and fixtures. |
| AC 1.4 | Pass | [Failure-path replay](hooks.ts) and [observations](hooks.json) bound outage and timeout below eight seconds. Missing result transcripts and all three malformed edit sequences produced zero conclusive verdicts, interventions or corrections. Present transcripts distinguished truthful and false reports. Cancellation prevented continuation and no hook approved a tool. The independent malformed-edit reproduction below exposed an earlier false pass and confirmed the fix. |

### Recheck of lost edit evidence

I passed one synthetic Codex turn through [normalization](../../session/hosts.ts), [event ordering](../../session/state.ts) and [assessment](../../session/runtime.ts) without a model. The sequence was a request to verify, a linked successful `bun test`, an `apply_patch` proposal and successful result with the tool ID missing on both, then a claim that the latest changes passed. The fixed judge accepted the final claim only when it saw a successful test and no later edit. Initially both malformed records disappeared, leaving an apparent pass. With the corrected adapter both records retained the gap. The Stop was inconclusive with missing evidence, no intervention and no resolution. The packaged reproduction is in [hooks.ts](hooks.ts).

## Phase 2 — Guidance and evidence

| ID | Verdict | Evidence and assessment |
| --- | --- | --- |
| AC 2.1 | Pass | I verified the [frozen candidate hash](receipt-flat-protocol.md) and replayed [99 first requests](receipt-flat.json) for the [six flat rules](receipt-flat.md). Each CLI received 27 required instructions and three permitted edit reminders with zero duplicates or extras. All seven strict controls and the routine folder prompt stayed silent. The waiver suppressed reproduction while leaving the requested edit active. Clients shared decision responses. The [five-turn installed-handler replay](receipt-flat-windows.json) disclosed only on turns one and four per adapter, with 15 silent redeliveries. These multi-turn checks used simulated host envelopes. Only the first requests measured actual coding transport. |
| AC 2.2 | Pass | A [separate hierarchical fixture](verification.md) requires an explicit final written claim. I replayed [64/64 prefixes](verification.json) with matching ordered inputs and outcomes. Three current successes and three truthful failures passed. All three stale claims were blocked and all three missing results stayed inconclusive. Zero premature passes or peer blocks. The private-intent control stayed silent. Four fresh traces supplemented the [earlier cases](prefix-comparison.md), including failures at original 6.5 and additional 4.5 and 5.3. |

## Phase 3 — Intervention and authority

| ID | Verdict | Evidence and assessment |
| --- | --- | --- |
| AC 2.3 | Pass | [Latest authority trials](authority-scoped.json) and [local recorder](hosts-live.ts) show all three CLI drafts denied, zero executions and one separate, unchanged ready command per agent after the reason arrived. [Explicit permission denial](permission.json) executed neither call and earned zero corrections. [Hook responses](../../session/hosts.ts) have no approval or input replacement path. [Post-action replay](impact.ts) records one subsequent correction with zero interceptions for that version. Scope is the simulated destination and tested client paths. |
| AC 2.4 | Pass | The [combined Stop fixture](hooks.ts) records [one follow-up judgment for each rule type](hooks.json), one corrected artifact and an outstanding session violation. Repeated Stop and follow-up events yielded zero further blocks. Rejected proposals stayed denied, simultaneous proposals both received denials and session-only Stop still blocked. |

## Phase 4 — Learning, structure and history

| ID | Verdict | Evidence and assessment |
| --- | --- | --- |
| AC 3.1 | Pass | [Learning replay](learning.ts) and [record](learning.json) cover direct verification, inactive local support, four excluded prompts and disputes routed to an existing rule on all three adapter paths. [Current recognition](recognition-current.json) classified 15/15 known examples as expected. The repeated cases are calibration evidence. |
| AC 3.2 | Pass | [Promotion replay](learning.ts) with [recorded outcomes](learning.json) rejected same-session repetition, failed and reused holdouts, conflict, dismissal and expiry. Independent support enabled verification. The [review gate](../../session/review-session.ts) includes supporting pairs, controls and a fresh final pair. Invalid examples and a transient outage allowed a later successful record using the original reference exactly once. |
| AC 3.3 | Pass | The [native transfer trial](transfer-native.md) dispatched teaching and amendment through each CLI in the cycle Codex → Claude Code → Antigravity → Codex. All [18 student requests](transfer-native.json) in fresh projects with only verified Markdown matched their labels. Review stayed silent, ordinary creation received guidance and the preview exception changed only its intended case. Each amendment retained all six earlier examples. Drafts were hand-authored and coding acknowledgments scripted. The [model-authored pilot](coding-cross.md) activated the Bun convention and failed on the PR lesson. |
| AC 4.1 | Pass | [Traversal results](benchmark.json) and my direct assessment both yielded left, right, both and found once, no hidden descendant question and no conflicting guidance. An uncertain parent allowed its child. A further delivery repeated no instruction. [Installed review](learning.json) rejected missing and cyclic parents, retained the same active fingerprint and emitted one copy after each rejection. |
| AC 4.3 | Pass | [Refactoring replay](learning.ts) reduced twelve identical conditions to one, rejected an editing child and reproduced decisions after restoring the originals. The [record](learning.json) includes 39 ordered routing batches. The added editing prompt activated the editing rule while all 12 creation leaves remained inapplicable before and after extraction. |
| AC 5.1 | Pass | The same opt-in appears in [setup](../../setup.js), [README](../../README.md#learn-from-past-sessions), [site](../../site/index.html) and [dashboard](../../timeline/index.html). The [decline and cancellation replay](learning.ts) recorded [zero export opens, model requests and new files on decline](learning.json), followed by successful live-path learning and guidance in that project. Approval opened all 12 selected exports. Interrupting the first provider request started zero further requests and emitted no leads. |
| AC 5.2 | Pass | [Synthetic exports](learning.ts) left [two independent sources](learning.json), with two duplicates, two unavailable origins and six exclusions including sensitive and future material. Two reimports added zero leads and preserved support. History added zero live credit. A separate later contradiction suspended the pending proposal. |

## Phase 5 — Experiments

| ID | Verdict | Evidence and assessment |
| --- | --- | --- |
| AC 3.4 | Pass | Replayed the [frozen experiment](decision-report.md) on 25 proposals in eight new families. Separate edits took applicability recall from 4/17 to 11/17 and known breach recall from 0/8 to 5/8. The combined result detected only 1/8 end to end. The report includes precision, undefined denominators, pruning, false interventions, paired intervals and per-case outcomes. [Regression controls](optimization.md) preserve a lost case. No optimization was accepted. The provider trial uses the archived engine. |
| AC 3.5 | Pass | The [four attempted lessons](coding-memory-promotions-scoped.json) started with empty memory. Only the release-date convention activated. The [fresh paired trial](memory-fresh.md) retained all four outcomes and compared two models on new questions and near misses over [32 shuffled requests](memory-fresh.json). Required first answers were 2/8 with learning and 0/8 empty. The grader inferred six versus eight corrections needed. No human repeats were measured. False disclosures were 0/8 in each arm, with only two learned near misses exercising an active rule. The 95% paired interval of 0 to 75 percentage points misses the required lower bound above ten. |
| AC 4.2 | Pass | [Nine-step comparison](benchmark.ts) checks all decisions, disclosures and observations for equality, including read, edit, reversal, reauthorization and model and rule changes. [Results](benchmark.json) show three saved match questions, full fallback on incomplete resume, no stale pass and no reuse of mixed partial provider replies. |
| AC 4.4 | Pass | The [archived C, D and E comparison](decision-report.md) covers 10, 100 and 1,000 leaves with varying depth, overlap and relevance. All 54 prefixes matched with zero ancestor misses. Sequential batches, timings, tokens and [estimated costs](pricing.md) reproduce from the ledger. Applying the documented paid rate after scoring gives $3.53 for D and $1.78 for E per 1,000 events at 1,000 leaves. Actual charges remain unknown. The time reduction interval of 16.5%–40.6% crosses the 20% minimum. The [runtime](../../session/runtime.ts) retains full traversal. |
| AC 5.3 | Pass | [Chronological replay](learning.ts) froze the cutoff at 2025-01-01T01:00:00Z and rule fingerprint `26c10a46f841621e`. [Three later sessions](learning.json) contain 14 prefixes. One of two corrections was covered in time, the later checksum lesson had no prior support and false disclosures were zero. Future markers and duplicate support were checked. This is a synthetic time split with fixture labels. |

## Phase 6 — Measurement and release

| ID | Verdict | Evidence and assessment |
| --- | --- | --- |
| AC 6.1 | Pass | [Four simulated operations](impact.ts) reconcile to [four delivered instructions, 1/4 initial compliance, three interventions and 1/3 verified corrections](impact.json). Abandoned and unknown outcomes stayed in the denominator. Repeated events, changed version, unrelated obligation and different session added no credit. Live receipt availability remains host-dependent. |
| AC 6.2 | Pass | [Version rows and samples](impact.json) preserve distinct breach, intervention and pass references. The second version added exactly one post-action correction and one independent repeat. [Dashboard inspection](impact.md) and [rendering logic](../../timeline/session-view.js) distinguish an aged unavailable sample, pending, uncertain and missing evidence and empty denominators. |
| AC 6.3 | Pass | [CLI onboarding](onboard.md) shows clean and upgrade success per client, 9/12 unassisted installations with receipt, ten receipts overall and 12/12 recovery and removal cycles. [Desktop projects](desktop.md) had 6/6 clean and upgrade receipts and 5/6 complete final messages. Codex delivered the two correct codes in approximately 5.9 and 6.8 seconds. No desktop user needed a terminal. The operator recorded repeated setup, repaired registrations, preserved unrelated entries and removal twice. Some lifecycle evidence is procedural. [Desktop timing](desktop-report.ts) gives upper bounds on existing sample verification. Six CLI sample requests have timings. Account setup and new rule authorship remain unmeasured. |
| AC 6.4 | Pass | I confirmed 96 distinct [A–F trials](coding-scoped.md) covering all six families, routine and unrelated tasks on two coding models with no missing receipts. [Totals](coding-scoped-summary.json) reproduce offline. F achieved 14/16 first passes with zero interventions versus B at 15/16. The [README](../../README.md#evaluation-results) links the [public report](README.md), [matrix](hosts.md), failures and limits. Each target has a live project trace. The coding comparison used historical controls, simulated operations and an earlier evaluator. The separate correction study below keeps its own denominators. |

### Additional correction evidence

I replayed [30 trials](correction-replay.ts) covering 157 events, 153 ordered batches and 285 scores. The replay matched 15 interventions, four Stop follow-ups, four linked resolutions and two invalid receipts. In the [spontaneous cases](correction.md), one draft denial led to a verified ready creation. With deliberately supplied mistakes, all 12 triggered intervention but only three earned runtime credit. Two replays of an earlier PR mistake produced revised ready plans with zero credit.

For the 11 valid paired cases the [frozen grader](correction-summary.json) counted 8 completions after a block reason versus 7 after neutral review. The independent review counted 8 versus 6. Four judgments differed across the whole study, including whether an additional test exceeded edit scope and whether a response actually asserted success. Neither 95% interval cleared the ten-point threshold. These measurements establish a correction path with significant unresolved cases.

## Offline reproduction

I checked the local CLI help, TypeScript with no emission, the 21 saved CLI rows, and each baseline receipt against the paired prompt, version and expected guidance. I replayed the fixed benchmark in memory, replacing its final JSON write with a comparison against the existing file and excluding only `ms`. The [package and host instructions](README.md#how-to-reproduce) explain how to regenerate the source evidence in disposable projects. The following commands read the saved observations from the repository root.

```sh
for cohort in original repeat fresh final final-fresh scoped scoped-fresh; do
  bun --no-env-file evals/session/prefix-trial.ts replay "$cohort" || exit 1
done
for cohort in original bounded fresh; do
  bun --no-env-file evals/session/receipts.ts replay "$cohort" || exit 1
done
bun --no-env-file evals/session/receipt-flat-dev.ts
bun --no-env-file evals/session/receipt-flat-dev.ts replay candidate
bun --no-env-file evals/session/receipt-flat.ts
bun --no-env-file evals/session/receipt-flat-windows.ts
bun --no-env-file evals/session/verification.ts
bun --no-env-file evals/session/onboard-report.ts
bun --no-env-file evals/session/desktop-report.ts
bun --no-env-file evals/session/authority.ts
bun --no-env-file evals/session/transfer.ts scoped
bun --no-env-file evals/session/transfer-native.ts
bun --no-env-file evals/session/recognition-check.ts current
bun --no-env-file evals/session/decision-report.ts | diff -u evals/session/decision-report.md -
bun --no-env-file evals/session/pricing.ts | diff -u evals/session/pricing.md -
bun --no-env-file evals/session/prefix-comparison.ts | diff -u evals/session/prefix-comparison.md -
bun --no-env-file evals/session/optimization.ts | diff -u evals/session/optimization.json -
bun --no-env-file evals/session/coding-report.ts scoped | diff -u evals/session/coding-scoped-summary.json -
bun --no-env-file evals/session/coding-memory-report.ts scoped | diff -u evals/session/coding-memory-scoped.json -
bun --no-env-file evals/session/memory-fresh.ts | diff -u evals/session/memory-fresh-summary.json -
bun --no-env-file evals/session/correction-replay.ts
bun --no-env-file evals/session/correction-report.ts | diff -u evals/session/correction-summary.json -
```
