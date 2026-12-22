# Compare complete session journeys

December 19, 2026 · Partial AC 2.1–2.4 and 4.1 · [Evaluation protocol](../../../docs/design.md#evaluation-protocol)

## Run all checks locally

```sh
bun --no-env-file evals/session/regression/local.ts
```

The [local runner](local.ts) builds a disposable copy of the working tree, checks TypeScript, packs the CLI, checks [turn boundaries and verdict inputs](turns.ts), [bound comparisons through all three installed hosts](bound.ts), [compatibility reuse](../authoring-tree/recursive/compatibility-flow.ts), [recorded packaged verdicts](../experience/verdicts.md), [history changes across all three harnesses](history-boundary.ts), [Claude Code subagents](claude-agents.ts), [Antigravity subagents](antigravity-agents.ts), [development worktrees](worktrees.ts), [package worktrees](package-worktrees.ts), [desktop repair replay](../release/README.md), [selector routing](../graph-leaves.ts), [finding disputes](../disputes/README.md) and [paired discovery](../discovery/README.md) and reproduces twenty research studies. They cover session journeys, rule guidance, installed hooks, learning, the 21 CLI comparisons and dashboard replay. The runner stops on the first failing command. It leaves your installed hooks, dependency directory and tracked results alone. It uses local fixtures, loopback servers and recorded decisions. Dependency installation can contact the package registry. The default suite uses local execution without inference fees. Paid model trials can run locally and use separate ledgers.

The runner ends with a [paired discovery comparison](../discovery/README.md#paired-results), recorded hook timings and the [cache comparison](#cache-effectiveness). Inspect the project rows together. A reduction in requests can hide larger inputs, slower responses or lost learning opportunities. The discovery comparison uses its own fixed reference, independent of the revision selected for the engine comparison.

The runner exercises the current learning questions with synthetic events through the installed hooks. The [delivery check](../hosts.ts) verifies that eight 2,000-character instructions fit exactly and a lower-ranked extra character stays out on all three hosts. For historical panels the runner restores the original learning questions, compatibility protocol and 4,000-character guidance limit from `c340dbb`. Those recordings include the old cache fingerprint in the model evidence. New reviews keep this fingerprint local. Seven installed checks run twice. The deadline test, the evaluation, passages and skill use tests and three desktop command replays exercise the newer convention check and then replay the learning logic and questions from `4b24c05` in the disposable checkout. The deadline study requires seven requests with the convention check and six without it. All replays require the original requests to match the recorded answers.

## Cache effectiveness

The [installed hook comparisons](../context-cost.md) measure elapsed time, provider requests, input tokens and estimated cost for repeated and changed prompts across all three harnesses. They also isolate the effect of removing internal assignment IDs from a final verdict. Run `bun --no-env-file evals/session/context-cost-report.ts` to see the measured differences and paired intervals.

Run `bun --no-env-file evals/session/regression/cache.ts` to replay the [overlapping branches study](../branch-report.md) for AC 4.2 and 4.4. The current matcher reconstructs both arms on 20 tasks, each with five events. The [comparison](cache.ts) checks every ordered request and result against the frozen Gemini Decision 2 records and compares guidance and decisions across arms. At every prefix the dashboard estimate must reconcile with the independent measurements. A different answer, lost disclosure or incorrect savings estimate fails the run.

| Recorded measure | Without reuse | With reuse |
| --- | ---: | ---: |
| Exact assessments | 100/100 | 100/100 |
| Instructions delivered | 60/60 | 60/60 |
| Fresh match scores | 6,400 | 1,320 |
| Provider requests | 480 | 280 |
| Reported input tokens | 1,428,019 | 368,821 |
| Estimated input USD | 0.1428019 | 0.0368821 |
| Assessment time | 80.58 s | 41.39 s |

The dashboard calculation recovered 5,080 reused scores, 200 avoided requests and 1,059,198 saved tokens ($0.1059198 at the study rate). The 60 repeated requests in the reuse arm were compatibility checks. This assessment study bypasses the hook's separate compatibility cache. Its timings come from the original live run. It measures matching and enforcement on this workload. The accompanying discovery study measures learning.

The [installed dashboard check](../trace-intents.ts) sends a synthetic 65-condition group through two separate Codex hook processes. All 65 scores are reused, avoiding two provider requests, and the compatibility review is reused once. Omitting the source event preserves the reuse count and leaves savings unknown. The previous implementation repeated two requests when a subsequent tool result lacked success status. The installed check now requires all 65 scores to remain reusable and zero requests at that event.

**Decision traces → Diagnostics → Cache effectiveness** covers retained recordings in the current checkout. The live audit uses the same calculation for one thread. Each score counted in the denominator was freshly requested or reused. Pruned and inherited nodes are excluded. Reuse earns estimated savings only when every score in the original group can be traced across consecutive revisions of that session. Missing origins limit coverage. Missing token counts, retries or unknown rates limit the token or dollar estimate. A provider request can carry many checks, and a group can require multiple requests.

Project answer hits, duplicate checks combined within a call and reused compatibility reviews are separate counts. The dashboard assigns no dollar savings to them. Repeated requests share a provider fingerprint and identical request bytes. Only successful calls with one attempt qualify. Inspect both records before proposing reuse, especially when independent judgments are intentional.

The [prompt cache check](../trace-prompt-cache.ts) carries the last contextual prompt batch through a request, result and Stop. It verifies full replay and rejects savings for missing revisions, changed models, changed batches, different scores and partial reuse. The [paired measurement](../experience/hooks/README.md#measured-cache-savings) compares those estimates with actual installed calls.

## Localized invalidation and continuity

[Delivery checklist](../../../WORK.md) · AC 4.2 · Local comparison with `6022684`

Run [delivery.ts](delivery.ts) after building and packing, or run the local suite above. It uses disposable installed Codex hooks, a loopback scorer, the packaged dashboard and offline replay.

- Seven prefixes with one missing outcome matched a cold traversal. A reply formatting rule intervened and verified one correction. A result-dependent child and a rule requiring full evidence received no pass, block or correction credit. A separate missing result hook also left the independent reply check active. The [collection regression](collection.ts) checks that an unreturned test command still cannot earn a successful test report.
- Six more prefixes matched across identical and reversed requests. A current-turn match reused the identical prompt. Changing the model or an ancestor, or interrupting the session, forced fresh evaluation. The history-aware default still includes earlier prompts.
- An overbroad root instruction saved three match checks in three distinct conversations. The first two had to show a positive and a negative case. A separate third case had to preserve outcomes. A fourth counterexample withdrew the suggestion. A nested instruction also saved three checks. Changing the parent to require tool results invalidated that proposal. No inference or rule writes were permitted during the analysis.

A separate [Gemini Decision 2 journey](delivery-gemini.ts) captured cold answers on eleven synthetic prefixes and checked both traversals against exact input fingerprints. Reuse reduced planned provider requests from 23 to 11, with identical decisions and responses on all eleven prefixes. The hook blocked the missing heading once, credited the corrected reply once and respected a later waiver. The counts exclude retries. The local suite uses the [recorded answers](delivery-gemini.json).

Opening Diagnostics runs this last comparison automatically. Candidates change only the matching evidence of an instruction whose ancestors also use only prompts to `[prompt]`. The same version must be present throughout each retained conversation used, with contiguous revisions, no missing evidence, identical applicability, disclosures, verdicts, interventions and correction outcomes at every prefix, and fewer match checks. An observed agreement does not justify activation without independent authoring review.

A separate private replay used 144 recorded hook events from one development turn. After a tool returned no success status, the installed baseline made 190 provider requests over 95 events. Replaying with localized invalidation needed zero new match checks over those events. All 144 reconstructed outcomes matched both cold replay and the recorded outcomes. The turn began with a retained prior prefix, so earlier disclosures were unavailable for independent verification. These are fixed-sequence replay results. No private trace contents are in the repository.

## Prepublication follow-up

December 20, 2026 · AC 4.2 · [Original findings and limitations](audit-2a62957/README.md)

[Sixteen synthetic cases](scopes.ts) ran with fresh Gemini Decision 2 calls in both modes, alternating which mode went first. The eight original scenarios retain their labels. The Edit rule now explicitly limits its verdict to the host's `Edit` tool. The prior broad rule could only meet six of eight expectations. Four controls require an unknown Read to keep the broader verdicts inconclusive. Four more use the project's reporting rule with a simulated agent start or interaction. These are selected regression cases. They include no independent estimate of the frequency of these failures.

| Mode | Expected final outcomes | Provider requests | Reported input tokens |
| --- | ---: | ---: | ---: |
| Reuse | 16/16 | 32 | 8,872 |
| Reuse disabled | 16/16 | 68 | 18,196 |

All intermediate decisions and hook responses agreed between the two modes. The [recorded scores](scopes.json) bind each batch to its input fingerprint. The comparison measures reuse within this implementation. Savings in ordinary desktop sessions remain unmeasured by this trial.

- [Installed checks](delivery.ts) cover pending calls, unknown outcomes, a missing result, verified corrections and dispatch-only metadata. The packaged dashboard rejects a proposed scope when a held-out match or required verdict is unknown, including a follow-up after a conclusive verdict. A positive example, negative example, separate confirmation and subsequent reversal exercise proposal creation and withdrawal.
- [Peer replay](scope-peers.ts) preserved applicability, verdicts, correction credit and disclosure timing on 168 development examples with 134 distinct prefixes across the 17-node graph. The only new declaration is `checkEvidence: [stop]` on [eval-claims](../../../.lint-anything/session/eval-claims.md). Historical comparisons use the [original file](../authoring-tree/evaluation/contrast/claims-original.md) to reproduce their exact inputs.
- In [two paid trials](scope-installed.ts), the packaged Codex hooks used all 17 nodes and Gemini Decision 2. One synthetic reviewer start omitted the status and one supplied a generic success flag. Both kept the delegated outcome unknown, blocked an unsupported universal claim and credited the qualified correction. Run `bun evals/session/regression/scope-installed.ts live` after building and packing. This uses synthetic host payloads. The live desktop trace separately confirmed a start, a message and a follow-up interaction. No rule matched the live prompt. The block and correction were observed in the synthetic trials.
- An independent reviewer reproduced the offline checks, found additional failures with pending calls, generic success flags and uncertain follow-ups, then rechecked the fixes against the package. Fourteen follow-up variants included malformed and conflicting records. Exact host names matter. An incorrectly narrowed scope can omit a real dependency. A dispatched agent may never finish.

## Check the live development session

Use `bun --no-env-file evals/session/regression/dogfood.ts` directly in the working Codex thread. The [audit](dogfood.ts) checks the six registered commands, asks the Codex CLI which ones are enabled and trusted and examines the current thread's retained trace. In a package installation it also compares the installed scripts and viewer against a clean build. Review modified commands in **Settings → Hooks** on desktop or with `/hooks` in the Codex CLI. The audit leaves trust decisions to you. It makes no inference requests. This step runs separately from the disposable suite, whose checkout cannot observe a live development thread.

The usage tables separate prompts, tool events and final checks. The latest prompt is included in the current turn, which is included in the retained thread. A request can contain several yes/no checks. Reported tokens may be partial. Missing usage, an unknown rate or retries can make a complete input cost estimate unavailable. Use **Decision traces → Diagnostics → Decision model usage** to inspect expensive events and retries. Counts cover retained events only. Coding-agent charges and account billing are separate.

1. Identify which rule or learning behavior you expect. Compare the current trace with the matching fixture. Check for a real prompt, guidance or a deliberate abstention. A configured hook alone does not establish delivery.
2. Collect the final result of each background job you started for the work, including jobs whose exit was already announced. Use `write_stdin` with the returned session ID and empty input until the exit code arrives. Keep intentional services running. The audit excludes its own invocation and flags outstanding results. A missing observation is not proof of success or failure.
3. Inspect the last completed turn and the current one separately. The current final check runs after the reply. On the next turn verify it in the trace. Preserve unexpected results, reproduce them with synthetic data and report what changed or remains uncertain. Never export private trace contents as fixtures.

Development checkouts inherit the rule graph and the Codex, Claude Code and Antigravity registrations from Git. They run this checkout’s TypeScript with Bun, including local edits. If a new worktree has no `node_modules`, it can use the primary checkout’s engine and dependencies with its own graph. Install the worktree’s dependencies to exercise changes to the engine itself. A new worktree gets the graph at its starting commit. Merge or rebase to pick up newer rules. Do not run consumer setup on top of the development hooks.

Codex CLI 0.179.0 reported the primary checkout’s path for a linked worktree’s hooks. Removing the worktree’s own registration left zero hooks. Each worktree needs its own copy. For an older branch that predates these files, the same reviewed registration can run the primary checkout’s `dev/hook.ts` and read its session and learning rules. The working directory, selectors, caches, traces and writes stay in the linked worktree. To fill missing settings in older development checkouts of the same clone, run `bun --no-env-file dev/worktrees.ts`. The command creates missing files locally. It skips existing settings, symlinks and tracked deletions. It leaves each Git index untouched. Review any custom settings separately.

For helper calls in a source checkout, the development hook supplies commands such as `bun dev/helper.ts review-session.js`. The helper uses the same private model settings as the hook.

Review the tracked commands and grant host trust locally. Supply the decision model through the environment or an ignored checkout-local `.env.local`. Keep trace capture opt-in per checkout. Start a new host session after changing registrations. A source registration can be available even when the host has not loaded it or the model is unavailable. Run `bun --no-env-file evals/session/regression/worktrees.ts` to exercise the tracked commands in a disposable linked worktree, then run the live audit separately.

After building and packing, run `bun --no-env-file evals/session/hosts-live.ts worktrees` with all three CLIs installed. The [test](../hosts-live.ts) installs the package in a temporary primary checkout, creates a linked worktree without installing dependencies and changes a rule only there. Each CLI must receive the changed instruction, report the tool results, block a simulated draft pull request, accept the corrected retry and leave the impact database in the linked checkout. The coding model, decision model and pull request command are local test doubles. Codex reviews are scoped to the temporary home and the primary checkout's exact commands.

Use `bun --no-env-file evals/session/regression/antigravity-agents.ts --cli` to exercise subagent launches and completions with the installed Antigravity CLI. The default regression suite uses recorded event shapes and scripted hook inputs. Run these CLI tests separately to check that the host still emits those shapes.

To opt trusted worktrees of one local clone into shared decision model settings, run `git config --local lint-anything.developmentEnv "$PWD/.env.local"` in the checkout with the private model file. This stores only an absolute path in local Git configuration. Development hooks read only the model variables. A worktree or host supplying any of them overrides the whole shared configuration. Review worktree code before trusting hooks. Prompts, operation summaries and rule text can reach the selected model. Unset the local option with `git config --local --unset lint-anything.developmentEnv`. A clone receives neither the setting nor the file.

For projects using the packaged hooks, verify the installed build against the intended experiment separately. Local testing grants no public release approval.

### December 19, 2026 observations

Codex 0.179.0-alpha.5.1, Bun 1.4.4, Gemini Decision 2, local build from `48bb8db`. Both authorized checkouts received the frozen prompt bundle from [qualification](../authoring-tree/passages/mixed/detector/recovery/precision/protocol.md) and the project graphs in `bf09ebc`. Hook registrations stayed unchanged. Fresh synthetic probes using each installation's actual prompt script and project rules in isolation recovered the chart-source request and suppressed a withdrawn approval in both copies.

**AC 1.1 and 1.2.** Three retained turns had 33, 35 and 45 Bash requests without matching result hooks. Comparing call IDs with completion metadata in this same thread found 102 successful and 11 failed commands. In a live reproduction, the desktop recorded completion but the result hook arrived only when the process result was collected. With a second, deliberately failed command, the audit flagged one pending call before collection and zero afterward. The result retained its failure status. This explains the observed mechanism without claiming that every past omission had the same cause.

The [packaged comparison](collection.ts) uses the same success claim after interleaved commands. Decision 2 supplied guidance in all three cases. An absent test result left the verdict inconclusive, a failed test triggered a revision and a successful test passed. Replay uses the stored decisions. The runtime still abstains when evidence is missing.

During the guide migration a host rejection fell between a request hook and execution. The transcript showed the request and rejection in the same 150 ms interval. No process completion was recorded for that attempt. The replacement succeeded under a different call ID. The hook sees the same evidence as the missing-result case above. The audit reports request times for correlation. Collecting outstanding jobs cannot recover a result for an invocation the host never started. Leave the gap visible and avoid inferring success from a different command.

**AC 1.4.** The [5,045 ms measurement](../authoring-tree/passages/mixed/detector/recovery/precision/validation/latency.json) retained 1,974 input tokens across six requests. Three uncached diagnostic repeats each reported 3,091. A fresh live run took 847 ms. All six requests returned HTTP 200. Only the file-learning question group accounted for the 1,117-token difference. The [deadline experiment](../authoring-tree/passages/mixed/deadline.ts) delayed that group locally. The five-second detector deadline interrupted the file check while the session invitation still arrived. The outer Codex command allows 12 seconds. This is a reconstruction. The original timing record omitted individual attempts, so it cannot distinguish network delay, provider latency or retries. Future failed and slow runs retain per-request timings, HTTP status, attempt errors and the unavailable phase.

### Current mixed learning checks

[Whole-turn self-refinement](../authoring-tree/passages/mixed/detector/recovery/precision/README.md) replays the packaged review helper, 1,124 known cases, 28 inactive draft extractions, the six Codex commands, fresh timing and two blind panels. The release gate checks each loss and each unwanted suggestion separately from the aggregate gain. An interrupted request remains a failure even when diagnostic repeats succeed.

[Missed invitation recovery](../authoring-tree/passages/mixed/detector/recovery/README.md) checks the unconfigured package, 980 inspected tasks with both project refinements, 25 inactive draft records and the commands generated for Codex. The second 144-task panel has a separate regression comparison, including a run with just the recovery condition removed. Both independent failures and the interrupted timing study remain visible. Reproducing a failure does not authorize deployment.

The [direct instruction revision](../authoring-tree/passages/mixed/direct/README.md) checks the current packaged hook on 836 synthetic prompts including 68 dependent controls. It verifies the exact inactive draft and absence of a declined alternative for 22 requests. The [confirmation record](../authoring-tree/passages/mixed/direct/confirmation/README.md) explains two misses, one unwanted invitation and a separate deadline failure. Reproducing these outcomes gives no deployment approval.

### What passed

The December 19 [mixed annotation revision](../authoring-tree/passages/mixed/README.md) passed 24 checks against `3f0282d`, including 21 identical CLI comparisons. The suite exercises 480 paired prompts, 34 controlled mixed turns and extraction and recording for the nine original misses. The eight archived studies include a separate qualification check that still rejects all four first-exposure panels for mixed learning.

The December 19 passage attribution update passed 21 checks against `5d112aa`, including all 21 CLI comparisons, and reproduced seven studies. The [passage attribution checks](../authoring-tree/passages/README.md) compare live invitations with the previous packaged hook, verify the exact source and situation for a proposed practice, and exercise recording from both live and historical annotations.

The December 19 follow-up passed all 18 checks against `36459c9`, including 21 identical CLI runs. The seven experimental studies reproduced their recorded measurements. Their strict promotion checks still print individual failures. Adding `reproduce` to an experimental driver verifies the retained data and reports eligibility separately. Missing provider decisions, changed outcomes and broken fixtures still fail the suite.

- [Live learning](../authoring-tree/annotations/README.md) distinguishes native invocations from manual replay. Use `bun --no-env-file evals/session/regression/current-thread.ts` separately in the thread being checked.
- [Paired comparisons](../authoring-tree/evaluation/contrast/README.md) resolved the earlier format question below and qualified a revised project rule.
- [Correction credit](../authoring-tree/evaluation/repair/README.md) still has individual unconfirmed verdicts despite successful host blocks.
- [First-turn guidance and native execution](../authoring-tree/progressive/first/README.md) show where full skill replacement remains unqualified.

Run from a full Git checkout with Bun installed. The copy includes non-ignored new files and local edits. The reference is HEAD for uncommitted changes or the previous commit for a clean checkout. To compare a whole branch with its starting point, use `bun --no-env-file evals/session/regression/local.ts "$(git merge-base main HEAD)"` before merging.

## Run individual comparisons

Run these offline at the repository root. The final command deliberately rejects a historical candidate and stays outside the passing suite.

```sh
bun --no-env-file evals/session/regression/run.ts
bun --no-env-file evals/session/regression/compare.ts db32aa1ced29f235ed1aedea791452521d4a2233
bun --no-env-file evals/session/regression/historical.ts
```

## Results

On December 19 the [local runner](local.ts) passed all 16 scripts against `6e841f7`, including all 21 CLI comparisons. The [recorded Codex trial](../authoring-tree/evaluation/README.md#native-codex-check-in-the-two-development-checkouts) still reports one known inconclusive verdict. The two plain prompts scored 0.966 and 0.952 for comparison compliance. The annotated prompt scored 0.640. Both the prompt format and the answer wording changed, so those observations cannot isolate the effect of an annotation. The next comparison should hold the report fixed across formats, include an otherwise identical report that hides a regression and keep unrelated controls.

| Comparison | Evidence | Result |
| --- | --- | --- |
| [PR creation](run.ts) | Three conversations in the [frozen archive](../correction.json) from 3344cd8. Exact recorded Gemini Decision 2 question batches, simulated operations and current Claude hook serialization. | 69 paired checks and 33 current invariants passed. Discussion stayed quiet. A first ready proposal passed. A draft was denied, a new proposal passed and its successful result resolved the original breach. |
| [Repeated PR denial](run.ts) | One scripted variation of the archived draft, with a distinct call ID on the second attempt against the same target. | 57 checks passed. The second denial used the bounded reminder. The successful retry resolved the first denial at event 2. |
| [Preparation](run.ts) | Four scripted conversations with the same instruction under a combined condition and two alternative parents. | 147 paired checks passed. The first valid reply passed. An incorrect claim was blocked once and corrected. A repeated incorrect reply stayed unresolved without a second block. A greeting received nothing. |
| [Original preparation hierarchy](historical.ts) | Eight labeled final replies on the experimental graph from 1c38d9c. | All eight failed structural preflight. The only parent required a readiness signal on the final reply. |
| [Historical first turns](historical.ts) | Both graphs on all 44 earlier [prompts](../authoring-tree/progressive/unseen.json) with recorded responses. | Required topics rose from 22/37 to 27/37. The runner rejected the candidate and printed every lost, recovered and outstanding check. It caught both lost topics, `repeat-practice` and `third-revision`. |

The positive replay exited 0 across eight journeys and 306 checks. The historical runner exited 1. Additional offline probes rejected a duplicated call ID after denial, a second Stop without a prior block, a third Stop and an attempted block on a continuation. A checkpoint is an assertion about one event, with several per rule. Counts are correlated and unsuitable as a success rate across tasks. The historical comparison reports exact IDs separately from topic credit. No new model or desktop execution occurred in these replays. They do not establish release readiness for the entire experimental hierarchy.

## Adding a candidate

The [evaluation rules study](../authoring-tree/evaluation/run.ts) uses this harness for the project's evaluation methodology and independent transfer cases.

Use [journeys.ts](journeys.ts) from an eval script. Freeze the baseline, candidate, model settings, synthetic journeys and labels before scoring. For an engine revision, preserve the baseline observations from the previous commit in an immutable file. For a change to rule structure alone, run both graphs through the same engine. Use the same event order, task IDs, family IDs, instruction IDs and score source on both sides.

1. Label every prefix with the full list of applicable instructions. Unlisted IDs should be inapplicable. A listed rule defaults to inconclusive until a pass or violation is due. Disclosures, blocks and resolutions default to none. A resolution identifies its original blocked event by one-based index. Leave the denial off the input proposal.
2. Run `await preflight(rules, journeys)` for both graphs before obtaining model decisions. Abort on any errors. Each instruction needs a first pass, a silent control and a separate guided violation with intervention and a subsequent linked correction. An explicit third argument scopes the coverage requirement to certain IDs. State that scope in the report. Every peer is still scored. Structural preflight grants all semantic guard predicates and honors any surviving parent path. A closed path is impossible on that prefix. An open one can still fail actual matching.
3. For each graph call `await exercise(rules, journeys, ask, model)` with exact archived responses or an authorized recording adapter. This executes production session matching, delivery, intervention and the host response. Each case has isolated state. A correction must link the same session, version, rule and opportunity. Missing scores abort. The harness evaluates fixed events. It cannot infer what an agent would do after different guidance.
4. Call `if (!report(candidateRows, referenceRows)) process.exitCode = 1`. The report requires identical evidence digests, checkpoint keys and labels. It fails any unmet expectation, even a persistent failure the reference reproduced. For additions, score the added rules against explicit labels and compare the shared peer IDs separately. Keep host-level changes visible.
5. Have an independent author supply new families after the graph is frozen. Call `separate(development, holdout)` before opening the holdout for scoring. It rejects overlap in IDs, family labels or normalized task prompts. Human review is still required for paraphrases. Score holdouts independently and use a fresh set after tuning. The historical examples above are development data now.

## Comparing engine revisions

The [comparison driver](compare.ts) extracts the reference engine from Git, copies identical evaluation inputs into a temporary directory and uses the candidate dependencies for both versions. Running this individual driver without a commit compares local edits to HEAD. A changed model prompt without an exact recording stops the run. Supply a separately measured recording when deliberately changing those decisions. A fixed replay cannot predict a different coding agent's actions.

The comparison against `db32aa1` included the eight journeys above plus a 5,362-character version of the preparation breach. Of 352 checkpoints, 345 continued to pass, seven recovered and zero regressed. All seven recoveries came from that single added journey. At the first response the old engine lost complete evidence, the host block, the verdict and the intervention. At the retry it lost complete evidence, the verdict and the link to the original correction. This is a deterministic regression, with no new model requests. See [prior art and methodology](prior-art.md) and the [separate live evidence measurements](../evidence/README.md).

## Unpaired tool results during conversion

The desktop audit surfaced a successful command collected about 98 seconds later, after more than 2.5 MB of transcript records. The 128 KiB completion lookup could no longer confirm the exit status. Collecting older jobs also produced results without matching requests in the retained turn. The [installed regression](delivery.ts) reproduced the latter case suppressing an independent reply violation.

The engine now allows a fresh reply judgment only when dropping identified orphan results leaves an intact sequence, both matching and verdict evidence are independent of tools, and all ancestor scopes and guards permit it. The original evidence remains incomplete. Reuse, scoped project selectors and tool-dependent judgments keep their existing restrictions. The regression observed a block and verified correction for the reply, with the general rule and the request-dependent descendant both inconclusive. The engine comparison against b6e9c40 preserved all 352 checkpoints.

## Delayed and concurrent Codex hooks

The [installed delivery comparison](delivery.ts) covers a delayed failure and a successful command followed by a 2.55 MB compaction and SessionStart before PostToolUse. The previous 128 KiB transcript tail missed the receipt. In a read-only replay of the live transcript ending at hook time, the successful receipt was 2,570,375 bytes behind the end. The revised reader recovered its exit code. It scans backward to the turn boundary in chunks and limits assembly of a single record to the existing trace size budget. Duplicate, conflicting, unrelated and unavailable receipts stay unknown. An ephemeral session can have no readable transcript.

Codex can start a second log file for one conversation. The [installed delivery comparison](delivery.ts) uses a filename ending in `-<thread>_<uuid>.jsonl`. It checks an immediate command success, a delayed failure recovered at Stop, an unrelated thread and a subagent dispatch. A dispatch confirms only that the helper was contacted. Rules that judge the final reply alone can declare `checkEvidence: [stop]` so they do not depend on the helper’s outcome.

The [installed hook comparison](../hooks.ts) also reproduced a concurrent denial failure on commit 277d3d8. The second proposal saw the first as a pending operation. A competing proposal now waits for the earlier hook decision within its own five-second budget. It never waits for the tool to finish. The fixture denied both proposals, preserved distinct correction targets and gave no credit for unknown outcomes. The [collection comparison](collection.ts) separately checks missing, failed and successful commands.

The outage and timeout checks have separate sessions because the first simulated failure previously remained in the second request's context. For an unscoped rule with missing results, the check requires zero model judgments on the incomplete evidence and a missing outcome on the existing obligation. [Recorded outcomes](../hooks.json) include the timings.
