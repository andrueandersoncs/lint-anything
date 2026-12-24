# Session linting evaluation

**[Full graph accuracy with Gemini Decision 2](graph-accuracy.md)** shows which guidance reached the agent, which checks fired and how the results changed across the three harness formats. The complete recording replays offline.

**[Learning from recoveries through installed hooks](experience/hooks/README.md)** tests when the matching graph can spot a recovery on its own, when a one-bit signal from the agent helps, and whether guidance at an earlier node changes the first command. The [initial prompt-only study](experience/README.md) provides the training examples and earlier comparison.

**[Project checks in the matching graph](graph-leaves.md)** follows shared selector leaves across an edit, a greeting and a second task. The exercise counts shell invocations and compares the recorded path with a different parent in offline replay. Run `bun evals/session/project-events.ts` to verify event-by-event requests, changed parents and preservation of independent paths without a provider.

**[Decision traces and replay](decision-traces.md)** follows a decision from the impact dashboard through the matching graph, the [request inspector](provider-traces.md) and a [comparison on the same events](trace-replay.md). The installed exercise includes live Gemini Decision 2 scoring, native CLI dispatch with recorded scores and a separate browser check.

**[Independent review of all 51 trace intents](trace-intents.md)** compares the original ratings with the revised implementation. It includes the three correctness regressions, the [multi-conversation experiment](trace-experiments.md), browser observations and real model checks with synthetic hook inputs.

**Live practice learning** recovered the four misses from the [original comparison](live-discovery.md). The [first revision](mixed-known.md) lost two methods on [new examples](feature-holdout.md). The [second revision](mixed-actor-known.md) recovered both. On a [separate 96-prompt sample](actor-holdout.md), recognition improved from 16/32 to 24/32 methods with zero unwanted reviews on 60 controls. It missed the 29/32 target and the upper cost bound.

The [desktop authoring trials](desktop-author.md) use real coding agents and Gemini Decision 2 for extraction, recording, drafting, verification and transfer. The [two-practice study](live-practice-transfer.md) checked recording and independence. A [debugging practice](live-activation.md) passed 24 activation labels and appeared on exactly four of eleven later prompts. [Installed package checks](live-flow.md) exercise withdrawal, conflicts and multi-branch delivery. The [native CLI check](live-native.md) replays recorded scores through Codex, Claude Code and Antigravity.

The [procedural discovery comparison](procedural-discovery.md) counts distinct practices and evidence links inside ordinary requests. A [blind coding agent](procedural-discovery-authored.md) saw only the fields selected for review. The [packaged exercise](discovery-flow.md) covers consent, multiple proposals per field, corroboration, duplicate imports, conflict handling and activation. [Situational matching](situational.md) measures timely reminders and unwanted guidance separately on greetings, small edits, research and debugging.

December 17, 2026 · latest changes after `e0e29f4` · package 0.12.0 · Bun 1.4.4 · macOS arm64

The [design](../../docs/design.md#phased-implementation-plan) separates product decisions from proposed acceptance checks. An [independent review](review.md) found four implementation issues and gaps in the original verification. The fixes were followed by packaged replays, Gemini Decision 2 trials and real coding sessions across three terminal clients and three desktop apps.

**The [implementation report](vision.md) covers the design gaps identified after the original [acceptance audit](independent-acceptance.md).** The [new independent review](vision-review.md#verdicts-on-all-27-proposed-checks) records a verdict for every criterion, distinguishing current fixture passes, earlier client observations and experiments with mixed results. The [desktop probes](desktop.md) include missing evidence on automated Codex prompts and one missing Antigravity final response. A [separate desktop test](desktop-late.md) checks for new guidance after an edit. The [annotation exercise](history-context.md) measures extraction from a published conversation, and a [live rule preview](reporting-preview.md) tests two possible reporting conventions on synthetic examples.

The [real Codex history preview](history-project.md) assessed 103 human fields in six sessions with Gemini Decision 2. It produced one inactive proposal about the source of project rules. All ten draft decisions matched their labels.

The [Codex history control](codex-history-live.md) used Gemini Decision 2 with synthetic corrections, checked all 14 labeled decisions and followed a rejected draft through a confirmed correction. The [history extraction study](history-context.md) and [installed prompt hook](codex-annotations.md) check which human fields and earlier events may reach the model. The [worktree exercise](history-worktrees.md) checks 36 command location, provenance and turn scenarios with a loopback service.

The [coding comparison](coding-scoped.md) measured first attempts. The [correction study](correction.md) separately measured second attempts after actual blocks. These experiments establish no advantage over static instructions or a neutral review. No real pull request was created.

## Results by acceptance criterion

| Check | Expected and observed | Reproduction and evidence |
| --- | --- | --- |
| AC 0.1 | All 21 paired CLI runs matched. Seven clean project types each ran normally, with debug and with help. Empty, invalid and session-only projects returned 2, violations and mixed returned 1, pass and uncertain returned 0. Help returned 0 throughout. | [Runner](cli.ts) builds the original commit with the same dependencies and compares packed installs. [Recorded streams, exits and changed files](cli.json). Cache files are compared by presence because SQLite counters and timestamps vary. Other files are hashed. |
| AC 0.2 | Two runs of each arm produced identical observations. All 66 prefixes in 23 traces had the expected decisions in C–F. Each family includes unrelated work. | [Traces and labels](scenarios.ts), [prefix replay](benchmark.ts), [observed IDs and decisions](benchmark.json). Only the prefix is serialized for each question. |
| AC 0.3 | The 18 empty-context CLI requests received no evaluated instructions. All 18 static requests received all six. The separate coding pilot checked task and instruction delivery and froze its bounds before scoring. | [Baseline receipts](hosts.md#ac-03), [coding protocol](coding-protocol.md) and [initial observations](coding.md). |
| AC 1.1 and 6.3 | All three CLIs completed clean setup and upgrade with real agents. Nine of 12 attempts reached unassisted installation and receipt. Claude Desktop and human submissions in a Codex local project passed both probes. Antigravity delivered both receipts but lacked final text once. All three desktops recovered missing configuration and preserved unrelated settings on removal. | [Compatibility matrix](hosts.md), [onboarding attempts and recovery](onboard.md), [desktop evidence](desktop.md). Agents used an adapted setup prompt and an existing rule. Automated Codex submissions are unsupported. |
| AC 1.2 | Two interleaved sessions and the same ID in another checkout stayed separate. Resume and redelivery preserved distinct operations without repeating guidance. An out-of-order result earned zero fixes. Concurrent proposals on one or two PRs produced exactly one correction per distinct target. | [Installed hook scenarios](hooks.ts), [observations](hooks.json). |
| AC 1.3 | The visible transcript control reached the detector. No test markers from reasoning, tool output, credentials, private URLs, quoted instructions or another repository reached the captured requests, logs or stored files. Zero expired live rows survived cleanup. | [Hook privacy and expiry](hooks.ts), [dashboard isolation](impact.md). This covers fixed examples. Filtering can miss other forms of sensitive text. |
| AC 1.4 | A failed endpoint and simulated stall returned silently within eight seconds. Missing status and three malformed edit sequences produced no conclusive verdict, block or correction. A valid failure transcript distinguished an inaccurate claim from a truthful one. Cancellation prevented continuation. No hook returned an approval. | [Installed probes](hooks.ts), [outcomes and timings](hooks.json), [missing status behavior](hosts.md). |
| AC 2.1 | A separate flat set of six rules reached 99/99 exact first requests on 33 prompts in three CLIs. Each received 27 required instructions and three allowed reminders. Seven controls per client stayed silent. Repeated edits, withdrawal and renewed authorization disclosed only on turns one and four. | [Candidate, holdout and regressions](receipt-flat.md). Clients shared Gemini decisions. [Earlier rules](receipts.md) still missed two known cases. [Earlier prefix results](prefix-comparison.md) included 11 extra instructions. |
| AC 2.2 | All 64 prefixes matched with the written-claim criteria. Each current success and truthful failure passed. All stale claims were blocked and all missing results stayed inconclusive. Private intent stayed silent. | [Verification trial](verification.md) includes three premature passes from the [earlier comparison](prefix-comparison.md) as regressions. [Fixed replay](benchmark.json) covers all six [scenario families](scenarios.ts). |
| AC 2.3 | The current PR trial denied all three simulated drafts, delivered each reason and executed only the revised ready calls with unchanged targets. All three earned one correction each. Early versions allowed drafts. Other or unidentified targets earned no credit. | [Gemini trials and failures](authority.md), [scripted CLI trials](hosts.md#ac-23), [packaged checks](hooks.ts). The destination was local. [Claude Code refused a forbidden retry](permission.json) with zero executions and zero credit. Interactive GUI denial remains unverified. |
| AC 2.4 | Session-only and combined violations each produced one continuation. The combined follow-up checked both concerns once, credited only the fixed artifact and left the session violation unresolved. Duplicate and repeated follow-ups produced zero additional blocks. Two artifact-only turns still ran their checks. | [Observed Stop behavior](hooks.json). |
| AC 3.1–3.2 | Fixed gate checks passed for standing and local guidance, exclusions, disputes, independent support, holdout rejection, conflicts, expiry, dismissal and retry after failure. Gemini classified 15/15 known recognition examples correctly after revision. | [Gate replay](learning.md), [observations](learning.json), [recognition changes](recognition.md). |
| AC 3.3 | Each CLI taught the PR convention and received it in a fresh project. All 18 student requests had the expected instruction count. Review stayed silent and all three amendments preserved six prior examples each. | [Native teaching and receipt](transfer-native.md) used real Gemini decisions, a hand-authored draft and scripted coding acknowledgments. [Earlier transfer](transfer.md) used synthetic teaching events. [Two-source pilot](coding-cross.md) used real authors and students. |
| AC 3.4 | Two independent changes increased applicability recall from 4/17 to 11/17 and known-applicability breach recall from 0/8 to 5/8. Combined end-to-end detection reached only 1/8. No improvement claim. | [Gemini comparison and routing misses](decision-report.md), [controlled regressions](optimization.md). |
| AC 3.5 | One of four model-authored lessons activated. On fresh student tasks, required first answers rose from 0/8 to 2/8. Six still needed correction. No false disclosures on eight near misses in either arm. The interval included zero. | [Fresh paired study](memory-fresh.md), [all promotion attempts](coding-memory-promotions-scoped.json), [initial pilot and diagnostic provider error](coding-memory.md), [development results](recognition.md). |
| AC 4.1 | Both siblings, their shared descendant and the child of an uncertain parent survived. The excluded branch had zero descendant questions. Conflicting siblings stayed silent. Missing parent and cycle were rejected. | [Traversal fixture](benchmark.ts), [questions and retained IDs](benchmark.json). |
| AC 4.2 | Full and incremental assessment agreed at all nine invalidation steps. Three match questions were reused. A scope reversal suspended guidance, reauthorization restored it, model and rule changes re-asked and incomplete resume fell back with no stale pass. A separate replay verified the fix for combining two partial responses. The installed matcher saved 1,569 of 3,200 questions across 30 processes. All 49 paired checks on mixed branches also agreed. | [Invalidation and partial responses](benchmark.json), [replay](benchmark.ts), [installed comparisons](branches.md), [production observations](production-hooks.json), [recovery](production-limits.json). |
| AC 4.3 | Twelve repeated creation conditions became one shared condition. Moving the editing rule was rejected. Restoring the originals reproduced the prefix decisions. Nested rewrites preserve alternatives and reject delayed peer guidance. | [Refactoring replay](learning.md), [optimization and restructuring](maintenance.md). |
| AC 4.4 | All 54 original scaling prefixes matched at 10, 100 and 1,000 leaves. The 1,000-leaf interval initially crossed the 20% minimum. Three subsequent 48-pair studies cleared that time bound. In the final one, both arms delivered 64/64 instructions. Full traversal exceeded the five-second deadline once, triggering the predeclared veto. A new [mixed-branch study](branch-report.md) cleared all thresholds on 20 pairs. | [Frozen comparison](decision-report.md), [Gemini pricing](pricing.md), [three replications](incremental.md), [independent review](incremental-review.md), [current local planner](benchmark.json). |
| AC 5.1–5.3 | Decline and cancellation prevented further extraction. Two independent leads survived. Duplicate imports added none and a contradiction suspended promotion. The frozen rule covered 1/2 later corrections across 14 prefixes, missed only a lesson introduced after the cutoff and stayed silent on the unrelated task. | [Consent, provenance and time split](learning.md). Only synthetic history was imported. |
| AC 6.1–6.2 | Four disclosures, 1/4 initial compliance, three interceptions and 1/3 verified corrections. A separate post-action correction and one repeat were counted once each. | [Dashboard reconciliation](impact.md), [safe audit references](impact.json). |
| AC 6.4 | A–F ran with Haiku and Sonnet 5.5 on eight tasks each, including routine and unrelated work. F had 14/16 first passes and no blocks. B had 15/16. The follow-up blocked and verified one spontaneous PR correction. Among 11 valid supplied mistakes, 8 recovered with a reason versus 7 with neutral review, or 8 versus 6 under independent scoring. | [Coding comparison with historical controls](coding-scoped.md), [earlier failures](coding-deployment.md), [actual interventions and uncertainty](correction.md), [desktop gaps](desktop.md), [client matrix](hosts.md). |

## How to reproduce

The [latest runs](vision.md#reproduction) add branch timing and receipt, cross-host learning, scoped history import, reorganization, disclosure budget and snapshot checks.

From a trusted checkout with the baseline commit available, run these commands. The last three commands in this first block use the installed local agent binaries with isolated homes, temporary checkouts and loopback endpoints. See [host requirements](hosts.md#reproduce). The runners regenerate observations or print them for comparison. Wall times vary.

```sh
bun install --frozen-lockfile
bunx tsc --noEmit
bun run build
bun pm pack
bun evals/session/cli.ts
bun evals/session/hooks.ts
bun evals/session/benchmark.ts
bun --no-env-file evals/session/learning.ts | diff -u evals/session/learning.json -
bun evals/session/optimization.ts | diff -u evals/session/optimization.json -
bun evals/session/impact.ts | diff -u evals/session/impact.json -
bun evals/session/hosts.ts
bun evals/session/hosts-live.ts
bun evals/session/hosts-live.ts permission
bun evals/session/hosts-baseline.ts
```

The following commands regenerate the live-trial summaries from saved observations. They require no credentials or model calls. Each linked study describes its live setup and limits.

```sh
bun --no-env-file evals/session/onboard-report.ts
bun --no-env-file evals/session/desktop-report.ts
bun --no-env-file evals/session/desktop-late-report.ts
bun --no-env-file evals/session/reporting-preview.ts
bun --no-env-file evals/session/decision-report.ts
bun --no-env-file evals/session/pricing.ts | diff -u evals/session/pricing.md -
bun --no-env-file evals/session/prefix-comparison.ts
for cohort in original repeat fresh final final-fresh scoped scoped-fresh; do
  bun --no-env-file evals/session/prefix-trial.ts replay "$cohort" || exit 1
done
for cohort in original bounded fresh; do
  bun --no-env-file evals/session/receipts.ts replay "$cohort" || exit 1
done
bun --no-env-file evals/session/receipt-flat.ts
bun --no-env-file evals/session/receipt-flat-windows.ts
bun --no-env-file evals/session/verification.ts
bun --no-env-file evals/session/authority.ts
bun --no-env-file evals/session/transfer.ts scoped
bun --no-env-file evals/session/transfer-native.ts
bun --no-env-file evals/session/recognition-check.ts current
bun --no-env-file evals/session/coding-memory-report.ts scoped
bun --no-env-file evals/session/memory-fresh.ts | diff -u evals/session/memory-fresh-summary.json -
bun --no-env-file evals/session/coding-report.ts scoped | diff -u evals/session/coding-scoped-summary.json -
bun --no-env-file evals/session/correction-replay.ts
bun --no-env-file evals/session/correction-report.ts | diff -u evals/session/correction-summary.json -
```

## Interpreting the fixed comparison

The [scenario file](scenarios.ts) pairs each trace with a string of prefix labels. A dash denotes inapplicable, a question mark inconclusive, a plus pass and an exclamation mark violation. The [runner](benchmark.ts) uses an explicit response function over the serialized evidence, with scores 0.99 and 0.01 and an additional 0.5 routing case. Production cutoffs are 0.8 and 0.2. A proposed call can be compliant without earning a verified fix.

| Arm | Questions | Planned requests | Guidance characters | Interventions emitted in replay |
| --- | ---: | ---: | ---: | ---: |
| A · no instructions | 0 | 0 | 0 | 0 |
| B · static instructions | 0 | 0 | 6,371 | 0 |
| C · flat | 475 | 105 | 1,878 | 0 |
| D · full hierarchy | 415 | 162 | 1,878 | 0 |
| E · incremental | 189 | 82 | 1,878 | 0 |
| F · incremental with intervention | 189 | 82 | 1,878 | 4 |

A and B are context budgets for the 23 traces. The separate first-request check verifies static delivery through each CLI. C–F score identical recorded actions, including the recorded denial and retry. C–E compute verdicts for comparison and withhold intervention output. F emits the four permitted intervention decisions. The fifth violation was a post-action observation. Character counts exclude correction text and feedback detection. The fixture uses human-message-only projections for these six applicability questions. It supplies the full prefix for compliance. The recorded outcomes do not measure spontaneous agent behavior.

The scaling run uses ten branches, either one routing level with one relevant branch or three levels with four relevant branches and every fourth leaf having a second parent. Each run includes a prompt and a read proposal. `batches` counts calls into the question planner, `requests` counts the resulting System One packs, `bytes` counts their serialized bodies and `ms` times local evaluation and planning. No provider was contacted, so true round trips, tokens, per-1,000-event cost, median and p95 live hook latency, task completion and time to first action are unavailable. In the 1,000-leaf shallow case C, D and E planned 33, 7 and 4 requests respectively. In the ten-leaf deep case D required 11 requests against C’s 5. These differences cannot establish a speedup.

The current hooks reuse verified batches with declared dependencies. [The production study](branch-report.md) covers a different workload from the earlier prototype comparisons below. The [original scaling and wording experiments](decision-report.md) used an earlier, frozen engine and an estimated [$0.1211 for Gemini decisions](pricing.md). The [subsequent experiments](incremental.md) used the engine at `3344cd8`. In the final 48 pairs the time reduction was 64.5% with a 95% interval of 35.2% to 81.3%. Omitting the pair with a 45.85-second full traversal gives 37.2% [34.5%, 39.7%] as a sensitivity check. The historical [deadline requirement](incremental-confirmation.md) and result remain recorded alongside the [later user decision](../../docs/design.md#implementation-request--december-17-2026).
