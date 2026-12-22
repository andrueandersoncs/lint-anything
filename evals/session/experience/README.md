# Can agents teach lint-anything from their own experience?

December 22, 2026 · Exploratory pilot at c340dbb · Codex CLI 0.179.0 · Bun 1.4.4

**Automatic learning with the current hooks.** See the [fresh session comparisons](automatic/README.md) for discovery, generated advice, activation and subsequent use without a human writing or approving the lesson.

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
