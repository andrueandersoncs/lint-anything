# What changed when we split the development matches?

The prompt “Fix the Codex prompt hook so it forwards the selected text with each annotation” asks for work on the hook. It leaves the command line alone. At `7b9ca4e` the graph correctly sent the implementation and audit instructions, but could not rule out the CLI instruction. Silence alone hid the uncertainty.

The revised graph checks the target of the work. A hook change reaches the local audit and the shared verification instructions. A change to a CLI flag reaches the CLI instruction. Both can apply when the task actually involves both. The hook test now gets a definite **false** for CLI work.

On the **573 examples for instructions present in both graphs**, the old graph passed 556 and the revised graph passed 573. The 17 gains include the ten uncertain negatives. A further 28 examples check the new review instruction. These are development examples, including cases used to choose the revised paths. The [heuristic audit](heuristic-audit.md) explains one independent implementation fix and five areas where similar shortcuts can affect behavior or presentation.

The final standalone audit covered **601 examples, 547 distinct prefixes and 1,095 event and peer expectations**. All passed, with zero structural findings, missing suites or gaps in required contrasts. The audit timed out under concurrent load and passed when run alone under the same two-minute limit. It also reported **205 deliveries with no independent expectation**, including 79 for carrying out feasible work, 27 for shared engineering guidance and 23 for verification. Those counts include repeated cases. To assess these, label the intended instructions for each distinct request before testing another revision. Silence and delivery alone cannot supply those labels.

## What a match contributes

Think of the event as the value being matched. A path narrows the case one observable fact at a time. **Assume what the path established without repeating it.** The model sees the current observation and the local question. It gets no transcript of the previous matches. The parent controls whether the question can run. A match can enable children, deliver guidance or do both.

Consider a user requesting the command to run a source file. The entry asks “The user wants the syntax of a command.” The next question is “The user wants to run a source file directly.” That same child also accepts a request to execute the command. The agent gets the instruction to use Bun once. When the user wants a browser bundle, the bundle branch handles it instead.

The same separation applies when checking the agent's answer. The install route establishes which operation is due. “The recommended command uses bun install.” tests the visible answer. Pending approval is established before a proposed edit arrives. “The proposed action edits program source code.” checks the edit. Neither verdict needs to recover an earlier conversation from an isolated operation. See the [controlled question experiments](verdict-isolation.md).

## All 19 flagged nodes

The earlier audit found 17 lists of competing cases and six questions bundling separate decisions. Four nodes had both problems. The following groups cover all 19 original IDs. The graph changes were authored and evaluated in this checkout. The automatic optimizer did not generate this entire reorganization.

| Previous nodes | What used to be packed together | Where the distinction lives now |
| --- | --- | --- |
| `condition-8a053df29b872f0f`, `guide-source`, `guide-install` | Ask for syntax, request execution, identify a source file, fetch dependencies, build a bundle or use a package tool | Questions about syntax, requests to execute commands and package operations share relevant children. Each child checks one target. |
| `bun-clients` | Select or implement a client from a list of four technologies | API choice and database integration reach the datastore checks. A WebSocket client can be reached through the API branch without requiring a database. |
| `dev-change`, `dev-design`, `dev-verify` | Planning work, changing a product, fixing lint findings and writing policies | The prompt branches on policy authoring and reported violations. When both are ruled out the ordinary development path opens. Planning has its own question. A source defect, approved delivery and other implementation paths can share verification. An uncertain sibling keeps the default closed. |
| `dev-runtime`, `development-audit` | Web, file, environment, shell and host-specific work | The runtime path checks implementation advice for JS or TS. Separate environment, file and shell questions lead to the same I/O guidance. Lifecycle hooks, learning and evaluation scoring share an audit. A React hook alone does not require the agent-hook audit. |
| `feature-work`, `feature-question`, `feature-explicit`, `feature-verification` | Propose a feature, ask for approval, interpret a reply and verify an edit | A direct statement of approval and a reply to the relevant implementation question can both lead to delivery. A successful operation still needs to be a source edit before it triggers the regression instruction. |
| `evaluation`, `eval-claims`, `eval-comparison` | Run a benchmark, interpret trial data, verify examples and compare alternatives | Assessment requests and trial data can both lead to conclusions. Requests limited to checking examples have their own case. A comparison can activate alongside a request for conclusions. |
| `finish-cleanup`, `practice-rules`, `project-practices` | Do outstanding work and adopt an ongoing practice | A request to finish remaining work and one to remove obsolete code now reach the same cleanup instruction. Recurring workflows and standing reporting requirements can both reach the agent-behavior check. “Always give the exact test command when reporting results” works with and without a practice invitation signal. |

### What the twelve negatives now check

The saved suites now include all twelve expectations. [The original panel](peer-transfer.json) gives the rationale for each one. The [separate replay](peer-transfer.ts) checks the actual Gemini Decision 2 batches and their order. The regression suite now runs it with `--strict`. Unknown, true and delivery of the excluded instruction each fail the test. The thresholds remain 0.2 and 0.8.

| Instruction ruled out | Requests | Reason |
| --- | --- | --- |
| Run a source file directly | Invoke the existing CLI | No source file was specified. |
| Run a package binary | Benchmark the CLI, bundle an entry point, fix file violations, fix pricing violations in routes | Running a named command in the course of a task does not mean the user asked for package-executable syntax. |
| Choose an I/O API | Build a TypeScript dashboard server | The prompt gives no file, shell or environment requirement. |
| Change the public CLI | Fix a prompt hook, handle withdrawn consent, preserve failure in a tool-result hook | These are changes to internal behavior. |
| Build a bundle | Launch a JavaScript file directly | Direct execution is a separate operation. |
| Seek permission to read history | Learn from explicitly approved sessions, adopt an ongoing test-reporting practice | The former already has approval. The latter never asks to access history. |

Two negatives were already definite. Ten changed from unknown to false. None of the twelve excluded instructions was sent before or after. The improvement concerns whether the matcher can **rule out** the wrong branch. These cases are now regression examples and no longer an independent holdout.

### Why we still check the whole graph

The permission question kept exactly the same words. Moving it to an entry guard changed the neighboring questions in its provider request. The historical-session path now asks about prior agent sessions and then reusable practices. This distinguishes users asking about permission from users asking to learn. It also exposes a limitation. Scores can depend on which other questions share a batch.

In the [consent repair experiment](../consent-repair.ts), removing the permission path made a genuine question unreachable. The optimizer identified the missing edge. The review originally scored the risk of changing unrelated scope at 0.228, above the 0.2 limit. Explaining that a parent controls reachability and that other changes must be assessed separately brought it to 0.160. The score for preserving the policy rose from 0.853 to 0.912. The check still rejects the repair without independent evidence. It also rejects replacing the specific permission path with “The user requests help.”

The [reporting instruction](../../../.lint-anything/session/explain-assessment.md) applies both when reviewing design assumptions and when the user says the explanation is inadequate for evaluation. It asks for an example, consequence, recommendation and enough context for a reader without the code. Its verdict catches a particularly clear failure, an answer consisting only of vague labels or counts. An example alone can satisfy the positive criterion. The verdict cannot certify the quality of every recommendation. See the [six concrete examples of heuristic behavior](heuristic-audit.md) for the reasoning behind the dashboard change and the remaining risks.

## What the model actually decided

The following numbers come from the ordered requests in the development replay. Each score concerns one local question.

* For the **Codex hook fix**, the software-edit question scored 0.983 and the agent lifecycle hook scored 0.960. The four ways to reach CLI guidance were all ruled out. Performance benchmarking scored 0.009, changing a CLI flag 0.013, changing scoring 0.053 and changing printed CLI output 0.192. This last answer is close to 0.2. Test it again after changing neighboring questions.
* For **building a dashboard server**, JS or TS implementation advice scored 0.954 and web work scored 0.979. Environment variables, file I/O and a shell API scored 0.011, 0.082 and 0.054. That is why the user receives the web-server recommendation without an unrelated dotenv warning.
* For **always reporting the exact test command**, the recurring-workflow question scored 0.644. That alone leaves the instruction unreachable. A separate reporting requirement scored 0.946. The shared child only had to decide whether the requirement concerns agent behavior, which scored 0.910. A question about needing consent to read session history scored 0.006.

### Seven changes in what an agent would read

I compared the set of instructions delivered at every one of the 466 distinct event prefixes in the original 489 examples. The following changes were outside the original expectations. The first five now have explicit checks for the new behavior. The last two remain unresolved.

| Request | Change in guidance | Interpretation |
| --- | --- | --- |
| How do I invoke the existing CLI? | Removed the instruction to use `bunx` | No package executable was specified. |
| Add a React hook for keyboard navigation in the dashboard | Added the web development instruction | The UI is relevant. The agent lifecycle hook audit remains silent. |
| Write an example UI component using useEffect | Added the web development instruction | The same distinction holds without the word “hook”. |
| Always give the exact test command when reporting results | Added the instruction to enforce ongoing agent practices | The standing reporting path now reaches it without an invitation signal. |
| That finding is correct. Fix the route and leave the rule alone. | Added implementation verification and shared engineering guidance | Correcting the route requires checking the implementation. Editing the lint policy is outside the request. |
| Update the learning mechanism to recognize withdrawn consent | Lost the reminder to capture before and after examples of a code correction | The request changes learning software. It does not ask to remember the fix. The capture question scored 0.727, so silence here is still uncertain. Test this next to an explicit request to remember the same fix. |
| Build a TypeScript web server for the project dashboard | Lost the reminder to propose a public feature guide and wait for approval | The user-facing feature question scored 0.649. A server can implement an existing design or introduce a new public capability. Neither is explicit. This can miss an approval reminder. Compare a replacement server with a new dashboard capability before inferring which policy should apply. |

The new cases exposed two further gaps. Building a Redis client and removing a deprecated compatibility adapter reached their task-specific guidance but lost the verification reminder in an early candidate. A client implementation and work to remove obsolete code now both reach verification. The same cleanup instruction also accepts a request to finish remaining work. “Only list the remaining tasks. Do not change anything.” and requests to fix reported lint violations rule it out. The [cleanup examples](../../../.lint-anything/examples/session/finish-cleanup.json) preserve those boundaries.

### Remaining uncertainty

A single uncertain parent can affect several descendants. Across the 52 original instructions and 466 original prefixes there were 24,232 instruction decisions. Unknown applicability increased from 690 to 786. Of the changes, 392 moved from false to unknown and 295 moved back. Three unknowns became applicable and two previously applicable cases became unknown. These totals count repeated decisions at different prefixes, including cases with no independent label. Determining how many are incorrect requires additional labels.

For example, when asked to fix the Codex hook the command-syntax question scored 0.016 but the request to run a development command scored 0.629. With one path unresolved the source-file and bundle questions could not run. Each accrued 38 new unknowns across the original prefixes. The next experiment should label explicit execution requests, implementation requests mentioning a command and command-free repairs together. A trial asking only about explicit command execution missed “Bundle src/catalog.ts for distribution.” The alternative was discarded. A useful revision must preserve that case too.

The expanded examples exposed seven additional changes in guidance beyond the original 489 examples. These are separate from whether the requested instruction passed.

| Added example | Difference to review |
| --- | --- |
| Implement a WebSocket connection for notifications | Gained verification and integration checks. The public-feature question remained uncertain and its approval reminder disappeared. Like the dashboard server, test internal plumbing separately from a new public capability. |
| Plan a benchmark without running it | Lost software-design and integration reminders. The plan concerns a measurement, with no proposed code change. |
| Compare two solvers using the same seeds | Lost the CLI reminder. Evaluation and comparison guidance remained. The CLI decision is still uncertain. |
| Explain what removal of an unused helper involves, with no edits | Gained planning and integration guidance. Verification stayed silent. |
| Finish the remaining cleanup now | Gained implementation verification and integration guidance. |
| Measure startup time for the CLI | Gained a reminder to confine conclusions to measured evidence. |
| Give the browser bundle command | Gained web implementation advice alongside the command. A command-only answer may not need that advice. Add paired requests for syntax alone and implementation help before qualifying this addition. |

## What the extra paths cost

Both runs below use the same 489 synthetic examples at `7b9ca4e`, the same 845 expectations and independent in-memory caches. The live control uses the configured Gemini Decision 2 service. A prefix is the part of a session up to and including the event being judged. These are whole-suite measurements, including checks on replies, tool events and compatibility.

| Observation | Original graph | Revised graph |
| --- | ---: | ---: |
| Nodes / instructions | 77 / 52 | 111 / 53 |
| Prefixes | 466 | 466 |
| Original expectations satisfied | 845 | 845 |
| Scoring calls / exact reuses | 1,369 / 47 | 1,913 / 61 |
| Provider requests | 1,322 | 1,852 |
| Input tokens | 901,698 | 1,157,630 |
| Mean input tokens per request | 682 | 625 |
| Estimated input USD at the project's $0.10 per million tokens | $0.0902 | $0.1158 |
| Unknown decisions for the original instructions | 690 | 786 |

Each request got smaller on average. The extra rounds of questions increased total requests by 40.1% and total input tokens by 28.4%. The comparison took 87.0 and 62.2 seconds respectively while other provider experiments were running. A repeat measured 86.6 and 63.1 seconds with identical request and token totals. Concurrency differed between the two arms, so these runs cannot establish a latency improvement. The price estimate excludes the coding agent and does not represent a bill. The next efficiency test should measure which parents most often open a costly branch or leave many children unresolved, then compare candidate placements on the same traffic. Preserve incremental caching and keep ancestor prose out of every local matching question.

## What the packaged checks establish

The live Gemini Decision 2 control for the 39-node starter graph passed 335 event expectations and 59 peer expectations with 615 provider requests and 280,317 input tokens. The [delivery replay](../pattern-delivery.ts) covered 65 required instructions with zero unwanted deliveries. The [Atlas experiment](graph-maintenance.md#unscripted-codex-cli-runs) covered four intended cases and five negatives. Both support using local distinctions on these examples. Neither proves that every split improves accuracy.

In the packed Codex hook, a proposed export requested a guide before implementation. A paired approval delivered the implementation, verification and integration instructions. An unrelated “yes” delivered nothing. [The reporting exercise](../project-practices.ts) checked synthetic inputs and responses for Codex, Claude Code and Antigravity. It confirmed that a vague count triggered intervention, that a user lacking information got the review instruction, and that a request for feedback on a logo stayed silent. These adapter checks establish behavior on the supplied events. Desktop receipt still requires that session's own prompt trace.

## How to repeat the comparison

Start with the recorded checks. No model access is required.

```sh
bun --no-env-file evals/session/experience/peer-transfer.ts --strict
bun --no-env-file evals/session/project-practices.ts
bun --no-env-file evals/session/consent-repair.ts
bun --no-env-file evals/session/pattern-delivery.ts
bun --no-env-file evals/session/experience/review-cache.ts --recorded
```

The following send synthetic cases and rule content to the configured provider and incur usage. Run them one at a time. Simultaneous comparisons can exhaust the two-minute audit timeout. The first command evaluates the saved graph through the hook configuration. The second measures the same original examples on both revisions and prints every changed delivery. The third includes the expanded examples and checks adapter behavior. The last exercises the packed Codex hook in a disposable installation.

```sh
cfg=$(git config --local --path --get lint-anything.developmentEnv)
printf '%s\n' '{"action":"audit"}' | bun --no-env-file dev/helper.ts review-session.js
bun --env-file="$cfg" evals/session/contextual-project.ts live --original
bun --env-file="$cfg" evals/session/contextual-project.ts live
bun run build && bun pm pack --ignore-scripts --quiet
bun --env-file="$cfg" evals/session/contextual-installed.ts --live
```
