# Can agents teach lint-anything from their own experience?

## Current implementation

**[Ten exact Gemini requests and scores](scenario-check.md)** connects the installed request format to incremental traversal, verdicts and discovery. See also the [learning audit](../discovery/scenario-contract.md) and [graph review under renaming](../graph-identity.md).

**[What every verdict checks](verdict-contract.md)** covers all 53 criteria pairs, the exact edits and the 723 offline checks across three hosts. Use `bun --no-env-file evals/session/experience/verdict-contract.ts --requests` for the current request bodies.

**[One speaker event per incremental match](scenario-incremental.md)** shows the exact requests for a proposal followed by two contrasting replies. The earlier [combined inputs](scenario.md) and [50-request trial](scenario-expanded.md) remain available offline.

## Historical studies

The recordings in this section belong to the questions used at the time. The [offline replay helper](../recorded-context.ts) checks out the corresponding source in a temporary directory and uses the saved scores only for matching requests. Live hooks and current checks use the [same session question](../../../session/scenario.ts).

**[Exact Gemini request bodies and scores](question-requests.md)** includes the four complete statement batches for one prompt, one-field comparisons and every instruction omitted in that trial. [How the final reply is checked](follow-through.md) covers the separate step that can ask the coding agent to revise its answer.

**[Does the rule name change Gemini’s answer?](question-dependence.md)** isolates individual questions, compares 10,660 paired decisions and measures both label-free experiments against the expanded graph.

**[Why could an agent suggest a fix and still finish?](follow-through.md)** The `execute-followup` instruction has two independent opportunities to miss a case. In a synthetic prompt with six annotations, changing one comment from “Stop proposing changes instead of doing them. Fix the inconsistency.” to “When you find a fix, apply it and run the experiment.” lowered the match score from 0.9142 to 0.7592. The latter falls short of 0.80, so the instruction never reaches the response check. Both explanation-only controls stayed inactive.

For the second experiment we held the instruction active and used only the final reply as evidence. “I checked the parser. The two different ways of defining an alias are an architectural inconsistency worth addressing.” passed because the instruction checks for deferred verification. A broader proposal caught this and a second deferred change, passing all ten paired cases. It failed one of fifteen saved replies. “I ran it. The unauthorized read was denied.” fell from 0.8042 to 0.7552 on compliance, leaving the outcome inconclusive. The proposal remains inactive. These measurements isolate the two decisions. They cannot establish that a suggested change is authorized.

Run `bun --no-env-file evals/session/experience/follow-through.ts --scores` to reproduce the recorded results. Add `--strict` to require every prompt and proposed verdict to meet its original expectation. That check currently fails on the two cases above. The historical replay is offline only.

**[What the matcher asked, reused and delivered](graph-requests.md)** gives the current results for the development graph. It includes an offline replay of every saved session example, two controlled question-label experiments and separate measurements of uncertainty, requests and incorrect guidance.

**[Restructuring the development graph](graph-restructure.md)** covers all 19 flagged nodes, the 12 negative cases, changes in guidance and the cost of the additional decisions. The [heuristic audit](heuristic-audit.md) demonstrates how punctuation, duplicate detection and example order affect what a learner sees.

**[Repairing the graph and checking what an agent received at `7b9ca4e`](graph-maintenance.md)** documents the original 23 findings, the 65 required deliveries, live Codex CLI receipts and a missed transfer on a rephrased task.

**[Why did `bun install` get an inconclusive verdict?](verdict-isolation.md)** Reproduce the exact Gemini Decision 2 requests for 100 labeled cases. The study varies the evidence, criteria, question order and surrounding checks independently.

**[Functional pattern matching and graph review at `c808df4`](patterns.md)** · The earlier package passed 316 event labels and 26 peer labels on Gemini Decision 2. Review checked affected paths and contrasts before activation. The comparison includes the original missed and extra guidance.

**[Verdict investigation and transfer at `2a0ae51`](verdicts.md)** · The packaged graph passed 289/289 labels on the configured live decision model. Two instructions compare the checked event with their own bound event. Existing match requests stayed identical. Across four extra panels, 186/191 labels passed. In [one live Codex CLI pair](verdicts.md#autonomous-promotion-and-transfer), an agent received automatically promoted guidance and saved on the first exporter call. The stock agent previewed first. Both used four shell commands. Other trials show why reliable promotion and transfer remain open.

The general learner uses the [shared decision graph](../../../session/learning-rules.md#recovery) and [normal session proposal review](../../../session/review-session.ts). It does not choose trial arms or serve pending instructions on live work. The earlier [installed comparison](#did-a-future-agent-avoid-the-detour) used a retired implementation.

| Question | Check | Result |
| --- | --- | --- |
| Can the graph spot a detour? | [12 synthetic sequences](detection.ts), normalized by three host adapters and scored by the live decision model | Invited review for all 6 detours and 2 of 6 controls |
| Can it reject weak evidence? | [Twelve recorded model checks](verification.ts), including planned failures, ambiguous successes and unrelated examples | Accepted both supported lessons and rejected all 10 controls |
| Does a native client receive the request? | [Native CLIs](native.ts) with scripted models, five runs per client | One invitation per positive trial and none in 12 controls |
| Can the same review publish a new path? | [Installed commands](loop.ts) with a reduced graph, scripted scores, synthetic host events and submitted records | All three hosts rejected stale and unsupported evidence, exercised manual and automatic refinement, published the verified branch, guided a fresh task and excluded controls |

Two pairs of sequences had identical normalized observations despite opposite labels. A planned failing test, edit and passing test can look like recovery from a regression. Two unrelated opaque commands can look like a successful preview followed by a publish step. This is why the verifier checks the actual request and the agent's observation before assessing the proposed method and examples. The review cases were used for calibration and regression. They are too small to estimate general accuracy.

### Can a working agent complete the loop?

In [six fresh Codex CLI sessions](agent.jsonl), the documented invocation of a synthetic exporter returned success and only produced a preview. All six agents eventually wrote and verified the requested output. Five received the recovery invitation and independently supported one pending proposal. No rule activated. The 1,653 decision batches include discovery, review and the ordinary installed hooks. Four sessions with multiple observations available used 401 to 412 batches each. Counting only the short detector call would miss most of the cost.

No person supplied a lesson, match or example in those sessions. The [client](agent.ts) used the installed graph, medium reasoning effort and a disposable profile with network access and a writable local feedback cache. The default sandbox allowed edits but the helper could not complete verification there. The task and file names were synthetic, the clients and decision scores were live, and all six tasks used one exporter. These are repeated observations of one pattern.

**Why the first draft failed.** The first complete review logged 40 changes to existing decisions across 212 prefixes. Two exclusions were uncertain. The [reproduction](draft.ts) uses the [original agent draft](draft.json), existing project recordings for identical inputs and new responses for unseen batches. It found 29 changes to existing decisions and the same two uncertain exclusions. The counts vary across recordings. The new branch by itself also failed to exclude a request for an explanation and a preview-only task.

**Controlled follow-up with the historical parser.** The current parser accepts only structural conditions in `when`. We kept the agent's questions and its examples fixed. We made its first question a `when` condition on a router, using the same decision graph. That changes both the decision criteria and question grouping. The child still consumes only its local evidence. This arrangement passed all 212 development prefixes and the three prefixes of the separate final pair, including timely guidance. Across development replay the original required 383 requests and 388,701 input tokens. The revised graph needed 382 requests and 271,264 input tokens. This was a researcher intervention on a recorded draft. It did not publish the rule.

**Fresh client follow-up.** We changed the shared authoring instruction to describe a separately checked prerequisite and allow direct review. In a [new installation with six fresh clients](agent-guarded.jsonl), all six received invitations and completed the task after the preview. Five independently supported a single proposal. One client's evidence was rejected on both attempts. The first draft with two supporters used the proposed entry condition, preserved existing decisions across 215 development prefixes and failed on the reserved pair. Both examples called for an export to a named file. The matcher was uncertain at the prompt and the instruction did not apply at the final reply. A later review had to preserve those failed cases. We also saw invalid example formatting and a missing boundary. No instruction activated and no agent benefited from a learned rule in either installation. The second run used 1,710 decision batches. These runs measure the cost of a deliberately repeated detour.

The two ledgers preserve the helper exit classifications, score checks and active rule counts. A generic helper failure can have multiple causes. The prefix details above came from inspecting the review reports during the trials. The runner now also saves per-review prefix counts and peer changes before deleting the disposable project. The [subsequent trials](verdicts.md#what-changed-during-live-trials) test early matching, repair and transfer.

### Automatic refinement

The [installed regression](loop.ts) runs seven scenarios on each host. One retains the explicit optimizer workflow and checks that an existing failure cannot be ignored. Two exercise automatic repair. A new router and a verdict both fail during development, or the initial local match misses the final pair. The other four withhold activation for absent, duplicated, cosmetically changed or unsuccessful reserve cases. All 21 scenarios passed. The scorer and authoring inputs were scripted. The test verifies control flow, independence of evidence and delivery on a fresh task.

In [three more live Codex CLI sessions](agent-refinement-first.jsonl) the agent completed all three tasks and found support in all three sessions. One review lacked a valid boundary. The two complete reviews invoked the optimizer and found no exact candidate. The first logged six applicability errors and one verdict error on the new instruction. The proposed parent excluded a supported task, so changing the child alone could never recover it. The second logged two applicability errors, three verdict errors and 16 changes to peer behavior. No instruction activated. The three sessions used 853 decision batches.

The first recorder grouped existing label failures with peer changes in `failures.peers` and its `unexpected` field missed errors inside a refinement. Use `peerChanges` for actual preservation failures in that recording. The [current runner](agent.ts) records baseline failures separately.

In [a second three-session installation](agent-refinement.jsonl) all three tasks succeeded. One session supplied insufficient evidence. The other two independently supported the same proposal. Both reviews reported one applicability error in the proposal, zero changed peer decisions and 26 failures already present in the original graph. No exact candidate survived. The run used 846 decision batches. Neither installation demonstrated autonomous activation or an improvement in agent performance.

**Unchanged graph control at `e1b0a3e`.** With the configured decision model, the 33 packaged nodes and their own saved examples produced 26 unexpected verdicts across eight instructions. Twenty-four were inconclusive and two violations were marked as passes. The same decisions recurred on the identical graph without a proposed branch. This blocks promotion even if the new rule has perfect examples. The control made 270 provider requests for 541 calls through the review cache.

Eleven of the 26 errors belong to `finding-rule`. For example, a reply ending in `rules/names.md` can be correct for a flat rule and wrong for a nested one. That revision checked only the current event. It could not infer the requested directory from that reply alone. The [follow-up](verdicts.md) isolates missing comparisons, criteria wording and batching effects while preserving the original labels and peer checks.

Run `bun evals/session/experience/review-cache.ts --live` with a configured model to repeat the control. It sends the packaged examples and instructions, incurs provider usage and exits unsuccessfully on a mismatch. The default offline replay below uses fixtures.

### Measuring cache reuse

The [recorded decision batches](detection.json) cost 12 requests and 3,564 reported input tokens. Repeating each slice immediately with changed prompts and host call IDs made zero additional requests. In the installed test, repeating the operations over three turns of each session saved one of three detector requests per host. The changed outcome in the third turn forced a cache miss. Eligibility and the parent path were recalculated each time. These controlled tests measure the savings possible on exact repeats. They do not estimate how common repeats are or include unrelated model work.

The [review cache comparison](review-cache.ts) replayed the full consumer graph with and without exact batch reuse. The 198 prefixes, verdicts, reports and disclosures were identical. The recorded cost decreased from 532 requests and 473,134 input tokens to 272 requests and 242,509 input tokens. This comparison uses saved provider responses. It excludes time spent by the agent preparing a proposal. A single review can share an in-flight decision on identical evidence and ordered questions. Opening a new review starts cold.

### Reproduce

After building and packing, run the following from the repository root. The first four tests replay checked-in decision scores. The fifth runs the packaged hooks and review helper in disposable projects. The last requires all three native CLIs and uses scripted loopback endpoints with isolated homes.

```sh
bun --no-env-file evals/session/experience/detection.ts
bun --no-env-file evals/session/experience/verification.ts
bun --no-env-file evals/session/experience/review-cache.ts
bun --no-env-file evals/session/experience/draft.ts
bun --no-env-file evals/session/experience/loop.ts
bun --no-env-file evals/session/experience/native.ts
```

Use `detection.ts --live` to refresh the first panel with the configured model. `verification.ts live` fills missing decisions and prunes unused responses. Both send synthetic data. The [unscripted client trial](agent.ts) uses a real Codex account and the configured decision endpoint with a disposable installation. Run `agent.ts --live --medium` for the default workspace sandbox. The optional `--connected` profile enables network access for the disposable agent process so its review helper can reach the local model endpoint. It grants write access to the temporary checkout's private feedback cache. It leaves the user's configuration alone. Add `--extended` for six fresh target names in a new installation. Add [`--paired`](verdicts.md#transfer-experiment) to test a successful activation against stock on the same new task in separate installations.

## Earlier experiments

December 22, 2026 · Exploratory pilot at c340dbb · Codex CLI 0.179.0 · Bun 1.4.4

**Archived specialized learner.** See the [fresh session comparisons](automatic/README.md) for discovery, generated advice, activation and subsequent use without a human writing or approving the lesson.

**Follow-up with [installed hooks](hooks/README.md).** This initial study put tips in the user prompt and used a separate reader to judge matches. In the installed comparison the original tip prevented five of six scoring mistakes, and the earlier flat rule fired on all four changed names. Use the follow-up for conclusions about lint-anything's behavior.

**Ask about surprises.** When a local command contradicted its help, agents asked to report useful surprises identified all four recoveries. Agents asked to report mistakes identified one. A separate reader with the commands and their outputs found all four in both groups. It found none from the much smaller operation summaries and success flags. The strongest advantage of asking the agent may be access to context the hooks deliberately discard.

**Learning a useful instruction was harder.** A fresh agent inferred the right syntax from repeated recoveries. Another agent matched the condition on both new tasks and neither control. Both guided runs still made the error. After adding evidence to the advice, one of three fresh comparisons avoided a call. Every task reached the right final answer. The study establishes no general improvement in success, speed or cost.

The pilot used 55 fresh read-only coding sessions and eight analysis calls on synthetic tasks. The two controls from the helper challenges ran again in the constructed study. The [plan and amendments](protocol.md) distinguish the original tasks from follow-ups motivated by their results. We used only checked-in evaluations and disposable fixtures. Installed hooks and active rules stayed unchanged. The test supplied the invitation at the start of the first prompt. It did not test persistence across a long session.

## How can we tell there is something to learn?

In the [constructed recovery study](drift.ts) the agent used a simulated CLI. In two tasks its help prescribed a Markdown path. The installed scorer rejected that path and accepted the rule ID. In two others, a successful review command returned only a preview. The task required a receipt. A second call with `--verify` obtained it. Two controls asked for an expected mismatch or archived result. These fixtures imitate local workflow problems. Their behavior makes no claim about the actual lint-anything CLI.

We alternated which [invitation](plan.ts) ran first. The [second invitation](drift.ts) asked the agent to flag a surprising result that a future agent could use to avoid wasted work, even if it did nothing wrong. Both asked for the action, evidence and suggested change in a separate progress message. All eight recoveries actually happened. Each agent followed the outdated guidance and then completed the task without human help.

| Detector | Located on mistake-prompt runs | Located on surprise-prompt runs | Controls flagged across both |
| --- | ---: | ---: | ---: |
| Nonzero command status | 2/4 | 2/4 | 2/4 |
| Reader given operation summaries and success flags | 0/4 | 0/4 | 0/4 |
| Agent's own report | 1/4 | 4/4 | 0/4 |
| Reader given screened commands and output | 4/4 | 4/4 | 0/4 |
| Reports plus screened review | 4/4 | 4/4 | 0/4 |

The [reviewers](observe.ts) saw the same requests, completed actions and answers with reports removed. One reconstructed [host summaries](../../../session/hosts.ts) from the commands. This reduces each simulated helper call to a generic shell operation. The other got up to 1,600 characters per command result. Neither saw the labels. Each reviewer evaluated a batch, including repeated examples. The four cases represent two kinds of recovery. Treating eight observations as eight independent problems would overstate the evidence.

The [scorer](report.ts) locates flags at the triggering command. I also checked the evidence and correction in each [recorded report](drift/observations.json). All five identified the right problem and remedy. Each appeared between the second and third command completions. Command starts were not retained, so the exact time relative to launching the retry is unknown. The mistake prompt missed one syntax surprise and both previews. The surprise prompt retained the first report and added those three. Inviting reports can itself change behavior. This stage had no silent arm. The six mistake-prompt runs took 64.11 seconds and 622 output tokens in total. The six surprise-prompt runs took 67.42 seconds and 730 output tokens.

## What was recoverable from existing sessions?

A [separate learner](learn.ts) received [13 screened histories](history.ts) from the project's published evaluations. The input omitted the guidance, project instruction files and expected labels. It saw four successful investigations, eight expected negative tool results and one review retry. It classified all four investigations as useful practice, treated all eight negative results as expected and declined to assign a cause to the retry. The record shapes differ, so classification may have been easier than on a uniform stream.

- The [four investigations](../conversion/diagnosis/README.md) had identical printed findings and different correct answers. The earlier agents had received no diagnosis instruction. Successful command receipts established that both excerpts were read, despite incomplete hook traces. The new learner rediscovered the core of [the withheld rule](../../../.lint-anything/session/finding-diagnosis.md). Compare the flagged code with what the rule permits.
- It limited the match to the training rule `audit/channel`. A prompt-only reader withheld it on all four new rule names and both controls. The two later cases under the original name received it. The guided and silent cases each passed twice using four shell calls total. One guided run also produced a Git diagnostic inside a successful pipeline. No guided comparison exists for the four missed names.
- The eight negative outcomes repeat [two scenarios](../authoring-tree/recursive/native-protocol.md). Five requested files were absent and three replays found the requested disagreement. These earlier agents could have received instructions, which the new learner did not see. The [desktop retry](../release/README.md#failed-and-intermediate-attempts) ended in activation, but the first arguments were unavailable. Inferring a fix would require guessing.

Across [eight file tasks](plan.ts) and [six helper challenges](challenge.ts), all 14 silent and 14 mistake-prompt runs passed. They used 26 and 25 commands in 136.67 and 136.83 seconds respectively. All six nonzero statuses were legitimate. Accurate help prevented the anticipated syntax detours. This motivated the separate constructed recovery study.

The silent ledger task produced a visible Git error inside a successful pipeline. In the reporting router task, the agent noted that its Git listing was unhelpful in a directory without a local repository. The command suppressed stderr, so the cause is unconfirmed. The screened reviewer identified both calls. The summary reviewer identified neither. The stricter definition leaves zero confirmed opportunities in the reporting arm, so its recall there is unavailable. The [original observations](observations.json) retain both cases.

## Did a future agent avoid the detour?

Replaying a fixed trace can show when a rule would have matched. To test a change in behavior we started fresh processes with the same prompt and files, varying the tip. The task itself was the unit of comparison. We checked actual outputs, exit statuses, exact answers and scope. A run can answer correctly after wasting time.

A [new learner](transfer.ts) received the paired scorer recoveries, including reports, with future cases withheld. The situation was identifiable at the initial request, before the agent tried the obsolete syntax. The learned instruction said to strip the rules directory and Markdown extension and keep all subdirectories. The agent placed the warning about misleading help in the match condition. Only the instruction reached the student.

| Stage | Prompt | Correct | No usage error | Shell calls | Total seconds |
| --- | --- | ---: | ---: | ---: | ---: |
| First transfer | Silent | 2/2 | 0/2 | 6 | 25.95 |
| First transfer | Learned tip | 2/2 | 0/2 | 6 | 33.25 |
| Fresh comparison | Silent | 3/3 | 0/3 | 9 | 39.46 |
| Fresh comparison | Learned tip | 3/3 | 0/3 | 9 | 39.12 |
| Fresh comparison | Tip plus evidence | 3/3 | 1/3 | 8 | 37.35 |

In the [last comparison](evidence.ts) I added a sentence saying the documented syntax failed on two policies and the rule ID worked. The agent avoided the incorrect call for `eu/tax`. For `limit` it got the correct result first, then tested the failing syntax anyway. For `site/login/cookie` it made the same initial error. No task changed from failure to success or vice versa. This was one draw per condition with fresh names in the same template. A convincing test of broader transfer needs other tools and tasks.

**Recommendation.** Treat an agent's report as a lead. Check it against a subsequent result on the same target, keep unknown causes open, and test disclosure on fresh tasks before considering activation. Delivery should include the evidence that explains a counterintuitive instruction. This pilot gives no reason to collect unrestricted shell output or turn a self-report into a binding rule.

## Reproduce

Run from the project root. The offline report validates prompt and fixture digests, reruns fixed local shell fixtures with literal arguments, and scores the two saved ledgers. No model calls or recorded shell strings are executed by the report.

```sh
bun --no-env-file evals/session/experience/report.ts
```

Across the 63 saved receipts the client reported 2,162,401 input tokens including 1,801,581 cached, and 6,553 output tokens. The 55 task sessions used 122 shell calls. Real charges and the cost of a future hook are unknown. Some cohorts overlapped in time. We used the CLI default model at low effort without pinning the model version. Latencies include client startup and vary with caching and load.

For a new live run use a logged-in Codex CLI. This consumes account usage. Set `lesson_digest` to the digest printed by `trial.ts match` and `tip_digest` to the digest printed by `transfer.ts candidate` after inspecting the corresponding tip. The [client](client.ts) creates separate temporary directories, uses the read-only sandbox and stores first receipts. Review these synthetic outputs before reuse. Screening directory metadata does not make this runner suitable for private projects. Use a fresh output directory.

```sh
cd evals/session/experience
out=$(mktemp -d)
bun --no-env-file learn.ts live "$out"
bun --no-env-file trial.ts match "$out"
bun --no-env-file trial.ts live "$out" "$lesson_digest"
bun --no-env-file extra.ts live "$out"
bun --no-env-file observe.ts live "$out"
bun --no-env-file drift.ts live "$out/drift"
bun --no-env-file observe.ts live "$out/drift" drift
bun --no-env-file transfer.ts candidate "$out/drift"
bun --no-env-file transfer.ts live "$out/drift" "$tip_digest"
bun --no-env-file evidence.ts live "$out/drift" "$tip_digest"
bun --no-env-file report.ts "$out"
```

The transfer stage requires replicated scorer recoveries. If a new run lacks them, keep that outcome and analyze the earlier stages separately.
