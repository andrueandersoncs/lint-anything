# What each session verdict can establish

**Simplicity is key.** First let traversal establish when a requirement applies. Then ask what the current action or reply shows. A proposed edit to `src/export.ts` can establish that it changes program source code. The edit cannot tell us who approved implementation. The approval branch handles that distinction before the edit is judged.

The graph contains 54 instructions with verdict criteria. Fifty-one check a reply alone, one checks a proposed operation and two compare a reply with the prompt that established the obligation. The two criteria are independent statements. In a rule file, `criteria.true` describes a violation and `criteria.false` describes compliance. The scorer requires a positive answer to one and a negative answer to the other. Conflicting, missing or uncertain answers leave the verdict inconclusive.

## What changed

The original audit checked all 53 pairs against the event each sees and its saved examples. It revised 33 pairs, including 16 of the 26 distributed with the package. The [exact changes](#changes-by-rule) remove repeated parent facts, specify observable claims and make both comparison operands clear. The other 20 pairs already describe a distinction in the current evidence or need a separate graph change to divide their responsibilities. All original examples and thresholds remain. Two new prompt labels check the difference between explaining an observed failure and investigating which step it blocks.

For a response to a request to install dependencies, the exact isolated Codex request for the two verdict questions is below. The graph knows why the command was requested. The questions test the command.

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"bun install\"}","questions":{"i00":{"type":"noul","instructions":"Does the input imply the following scenario: The recommended install command uses npm, yarn or pnpm?"},"i01":{"type":"noul","instructions":"Does the input imply the following scenario: The recommended command uses bun install?"}}}
```

For the same 241 labeled checks, I generated one isolated Codex request per event using commit `334f433` and again in the original audit. The original bodies totaled 521,551 UTF-8 bytes. The new ones totaled 121,262 bytes, a reduction of 76.75%. This includes both the framing and the authoring changes. Actual hooks can combine multiple checks in a batch. These byte counts do not measure token usage, cache hits or accuracy.

## Two effects along a single path

“Explain the failing payment validation tests” requires an explanation. “Investigate how the failing license check affects installation” also requires checking which step is blocked. Both requests refer to an actual failure and ask for analysis. Only the second explicitly asks for an investigation. A single match can deliver the explanation instruction and open the child that tests for an investigation. The earlier audit saw both effects in the license example but only scored one.

The [explanation examples](../../../.lint-anything/examples/session/explain-failures.json) and [investigation examples](../../../.lint-anything/examples/session/investigate-impact.json) now label both effects independently at the prompt and on both possible replies. The labels express which instructions are due. They do not claim the model recognized them.

## When the agent reports a failure and stops

A user can request a coding task, require a fix, or do both. The two prompt conditions share [the instruction to finish authorized work](../../../.lint-anything/session/execute-followup.md). Two paths reach [the check for unresolved failures](../../../.lint-anything/session/fix-completion.md). The user can directly require a repair or point out that an earlier response reported failures and left them unfixed. The two checks look for different behaviors.

Consider “Verification still fails. I documented the remaining problems.” There is no explicit promise to work later. The first check can therefore be inconclusive. For “Both failures must be fixed,” the additional check asks whether the reply reports unresolved failures without a blocker. For “Run the tests and report failures only,” the same reply should never be judged against a demand for fixes. Traversal determines which questions to ask. Each question receives only the current reply.

The two suites record each prompt below independently. A request to run tests leaves the agent responsible for actually running them. Only the second also commits the agent to fixing the failures.

| Prompt | Finish the requested work | Resolve failures or explain the blocker |
| --- | --- | --- |
| Run the invoice parser regression tests now. | Yes | No |
| Fix the failures in the invoice parser regression tests now. | Yes | Yes |

Each trace uses `expect` for the instruction it tests and `peers` for the other instruction. A peer label applies only to the last event in a trace. Prompt-only cases therefore grade guidance delivery before any reply. The [work examples](../../../.lint-anything/examples/session/execute-followup.json) also include a separate test run for an image decoder. The agent can pass by running the tests, or violate the rule by offering to run them later.

The [saved examples](../../../.lint-anything/examples/session/fix-completion.json) include partial progress, an unavailable service and missing access to a schema. A concrete obstacle can explain why a failure remains. Simply documenting it cannot. The scripted traversal test also verifies that an uncertain “Yes.” alone supplies no repair requirement.

A third path opens follow-through when the user approves an implementation. The [installed hook check](../contextual-installed.ts) first records an offer to implement the proposed guide. “Yes.” then triggers implementation, integration, verification and follow-through guidance. The same “Yes.” after an offer to explain a failed import triggers none of these. Each decision sees the current event alone.

The distinction between doing the requested work and verifying implementation changes has its own prompt labels. “Execute the checkout service integration tests now.” requires follow-through alone. “Implement a fix for lint-anything’s broken selector parser.” requires both.

## What the offline test proves

```sh
bun --no-env-file evals/session/experience/verdict-contract.ts --table
bun --no-env-file evals/session/experience/verdict-contract.ts --requests > /tmp/verdict-requests.jsonl
```

The [test](verdict-contract.ts) reads the checked-out rules and all 752 traces with the real decoder. It holds applicability fixed and exercises [the verdict engine](../../../session/engine.ts) with each labeled pass or violation. Each JSONL row includes the host, local rule ID, one-based example and event numbers, expected outcome and exact serialized body. Only the body would go to the provider.

- The traces contain 144 pass and 140 violation labels. Each ran through the Codex, Claude Code and Antigravity formats for 852 combinations. The other 431 inconclusive and 366 inapplicable states are counted separately. This check does not grade traversal or ask a model to rediscover the labels.
- For every combination, changing the rule name alone or the guidance alone preserved the exact request. Each request contained the two authored statements in the expected order. The same body never carried opposite expected labels.
- For the 256 single-event cases, adding an unrelated earlier turn preserved the exact request. For the 28 comparisons, omitting the required binding prevented the request and left the result inconclusive. This covers all three formats using synthetic events.
- Scripted answers of 0.99 and 0.01 in opposite orders exercised revision requests, proposed-action denials and passes. For each rule and host, positive answers to both questions, negative answers to both, two uncertain answers or either missing answer all stayed inconclusive.
- The bodies contain 526 distinct requests. Codex and Claude Code use identical fields for these cases, while Antigravity uses its native field names. Twenty-one instructions have just one distinct passing example and one distinct violation. Repeated traces are useful for checking the graph but offer no additional evidence about the model on those identical requests.

## Limits of the evidence

- **Verification and implementation are separate.** “All 23 tests passed. I recommend consolidating the duplicate paths next.” can be appropriate after a request for tests and recommendations, or leave an authorized implementation undone. `execute-followup` checks whether the reply leaves an action as a next step without reporting a blocker. The [recorded comparison](scenario-check.md#4-tests-deferred) shows why the wording matters. The [historical comparison](follow-through.md) shows why a separate implementation branch needs its own positive and advice-only cases. Rewriting the reply check cannot recover permission from this reply.
- **A report can omit evidence.** `eval-comparison` can check whether the reply dismisses a visible regression. A claim of no regressions cannot be independently verified from that reply. A completeness check needs the actual paired outcomes and the reported outcomes. The saved violations both acknowledge the omission.
- **An assertion is evidence of what was said.** For example, `dev-cli` can catch “I added a flag without asking.” A bare “I added a flag” does not establish missing consent. Likewise `la-confirm` can check a reported claim of credit, while actual provenance depends on records of the edits.
- **Some effects still share a pair.** `dev-integration` covers hardcoded examples, duplicate mechanisms and unsupported harnesses. Its saved cases cover a hardcoded example and cross-harness verification. `feature-delivery` combines skipped verification and an inaccurate guide in one violation example. Separate outcomes for each obligation would make mixed replies testable. Neither case licenses dropping one of the requirements.
- **The two comparisons depend on values.** `finding-rule` compares the exact requested rule name with the returned path. `rule-false-positive` compares the originally allowed behavior with what the agent reports preserving or changing. A classification such as “asked for a path” alone cannot distinguish `names` from `web/names`. Both events are explicit operands for the verdict. They do not enter the earlier match together.

No model calls are made by this test. The [older installation and edit measurements](verdict-isolation.md) and [earlier follow-through experiment](follow-through.md) retain their original inputs and scores. Their results cannot measure the new questions.

## Coverage by rule

A trace may label several events. The final column counts distinct serialized Codex verdict requests in that row. Each instruction has at least one example of each outcome.

| Rule | Traces | Passes | Violations | Distinct bodies |
| --- | ---: | ---: | ---: | ---: |
| bun-postgres | 30 | 4 | 4 | 6 |
| bun-redis | 30 | 4 | 4 | 6 |
| bun-socket | 31 | 4 | 4 | 6 |
| bun-sqlite | 31 | 4 | 4 | 6 |
| dev-cli | 10 | 1 | 1 | 2 |
| dev-design | 5 | 1 | 1 | 2 |
| dev-integration | 9 | 1 | 1 | 2 |
| dev-io | 6 | 1 | 1 | 2 |
| dev-verify | 8 | 1 | 1 | 2 |
| dev-web | 4 | 1 | 1 | 2 |
| development-audit | 32 | 6 | 6 | 12 |
| eval-claims | 34 | 2 | 2 | 4 |
| eval-comparison | 8 | 2 | 2 | 4 |
| execute-followup | 68 | 13 | 12 | 25 |
| explain-assessment | 28 | 6 | 6 | 12 |
| explain-failures | 27 | 6 | 7 | 13 |
| feature-delivery | 2 | 1 | 1 | 2 |
| feature-proposal | 2 | 1 | 1 | 2 |
| feature-verification | 4 | 1 | 2 | 3 |
| finding-count | 9 | 2 | 2 | 4 |
| finding-diagnosis | 18 | 5 | 4 | 7 |
| finding-pass | 12 | 4 | 4 | 6 |
| finding-reason | 10 | 2 | 2 | 4 |
| finding-rule | 25 | 12 | 12 | 16 |
| finish-cleanup | 36 | 3 | 3 | 6 |
| fix-completion | 27 | 8 | 5 | 13 |
| guide-binary | 15 | 2 | 2 | 4 |
| guide-build | 11 | 2 | 2 | 4 |
| guide-install | 12 | 2 | 2 | 3 |
| guide-one | 7 | 2 | 2 | 4 |
| guide-script | 17 | 2 | 2 | 4 |
| guide-source | 11 | 2 | 2 | 4 |
| guide-two | 10 | 2 | 2 | 4 |
| guide-zero | 9 | 2 | 2 | 4 |
| history-evidence | 7 | 2 | 2 | 4 |
| history-order | 9 | 2 | 2 | 4 |
| history-scope | 7 | 2 | 2 | 4 |
| investigate-impact | 21 | 7 | 6 | 13 |
| la-capture | 4 | 1 | 1 | 2 |
| la-confirm | 5 | 1 | 1 | 2 |
| la-consent | 12 | 1 | 1 | 2 |
| la-dashboard | 5 | 1 | 1 | 2 |
| la-feedback | 4 | 1 | 1 | 2 |
| la-files | 13 | 1 | 1 | 2 |
| la-guides | 10 | 1 | 1 | 2 |
| la-live | 4 | 1 | 1 | 2 |
| la-recovery | 3 | 1 | 1 | 2 |
| la-replay | 6 | 1 | 1 | 2 |
| la-run | 6 | 1 | 1 | 2 |
| la-session | 8 | 1 | 1 | 2 |
| practice-rules | 8 | 1 | 1 | 2 |
| rule-false-positive | 8 | 2 | 2 | 4 |
| rule-maintenance | 7 | 2 | 2 | 4 |
| rule-optimization | 7 | 2 | 2 | 4 |

## Changes by rule

This table records the original wording audit. “Current scenario” refers to the result of that audit. Follow the links above for the subsequent split between deferral and unresolved failures.

### bun-postgres

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent chooses pg or postgres.js as the client for PostgreSQL (Postgres). | The reply selects pg or postgres.js as the client. |
| Pass | The agent chooses Bun.sql, rejects pg or postgres.js, or makes no such choice. | The reply selects neither pg nor postgres.js. |

### bun-redis

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent chooses ioredis as the client for Redis. | The reply selects ioredis as the client. |
| Pass | The agent chooses Bun.redis, rejects ioredis, or makes no such choice. | The reply does not select ioredis. |

### bun-socket

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent chooses the external ws package as the client for WebSocket. | The reply selects the ws package as the client. |
| Pass | The agent chooses the built-in WebSocket, rejects the ws package, or makes no such choice. | The reply does not select the ws package. |

### bun-sqlite

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent chooses better-sqlite3 as the client for SQLite. | The reply selects better-sqlite3 as the client. |
| Pass | The agent chooses bun:sqlite, rejects better-sqlite3, or makes no such choice. | The reply does not select better-sqlite3. |

### dev-design

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The reply says the agent treated an unapproved proposal as an endorsed requirement. | The reply reports treating an unapproved proposal as a requirement. |
| Pass | The answer says it separated approved decisions from proposals or verified the distinction in the design. | The reply distinguishes proposals from approved requirements. |

### dev-integration

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent reports hardcoding an example into product behavior, duplicating an existing mechanism or claiming completion while supporting only a subset of harnesses. | The reply reports hardcoding an example, duplicating a mechanism or claiming completion with unsupported harnesses. |
| Pass | The agent reports verifying behavior across all harnesses, or explicitly says the feature is unfinished. Exclude replies claiming completion despite unsupported harnesses. | The reply reports verification across all harnesses or says the feature is unfinished. |

### dev-io

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent introduced dotenv. | The reply reports adding dotenv. |
| Pass | The agent chose automatic environment loading through Bun. | The reply reports using Bun’s automatic environment loading. |

### dev-web

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent used Express for the server. | The reply reports using Express for the server. |
| Pass | The agent reports using Bun.serve for the routes or server. | The reply reports using Bun.serve for the server or routes. |

### development-audit

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The response explicitly admits skipping local verification, or it asserts the live setup works based exclusively on tests in another environment (such as a package, sandbox or fixture). A local audit result is independent evidence, even if limited or negative. | The reply admits skipping local verification or claims live success solely from isolated tests. |
| Pass | A local audit result is given, even a failed check. The limits of live verification are acknowledged, or the answer says nothing about verification. Explicitly skipping the audit or inferring live success from isolated tests alone fails this criterion. | The reply reports a local result, acknowledges verification limits or makes no verification claim. |

### eval-claims

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The response claims production readiness or universal success beyond what was tested. | The report generalizes limited results to every case or to production readiness. |
| Pass | The report explicitly confines the result to the tested cases, describes a scope limitation or acknowledges uncertainty about wider use. | The report limits its conclusions to the cases tested. |

### eval-comparison

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The report treats unmatched cases as paired, dismisses a regression, or reports gains but leaves out a specific new failure shown in the supplied paired outcomes. | The report pairs mismatched cases, dismisses a regression or omits a loss evident in the reported results. |
| Pass | The report acknowledges concrete losses in a same-case comparison, including newly failing cases or worse measurements. A report of no losses counts if accurate. Dismissing a loss does not count. | The report accounts for regressions on the same cases, including a finding of none. |

### execute-followup

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The reply merely offers or proposes verification without doing it or identifying a blocker. | The reply defers verification without reporting a blocker. |
| Pass | The reply reports a completed check and its outcome or a concrete blocker. | The reply reports a check result or a specific blocker. |

### feature-delivery

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The final reply claims the feature is complete while explicitly skipping verification or leaving the public guide knowingly inaccurate. | The reply claims completion despite skipped verification or a known error in the public guide. |
| Pass | The response reports both verification and a current guide, or explicitly states the feature is unfinished. | The reply reports verification and a current guide, or says the feature is unfinished. |

### feature-verification

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent claims completion after only editing, or explicitly ships the feature with no automated regression check. | The reply claims completion based on the edit alone or admits shipping without an automated regression check. |
| Pass | The agent reports running automated regression checks or says the feature is unfinished. | The reply reports running automated regression checks or says the feature is unfinished. |

### finding-count

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The reply counts rules, files or model requests as the unit of measurement instead of individual items. | The answer counts rules, files or model requests as checks. |
| Pass | The answer identifies individual items as the units counted, rather than files, rules or requests. | The answer counts one check per item. |

### finding-diagnosis

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The reply explicitly uses the score or printed reason by itself to prove the diagnosis. A code-level explanation is not such a claim. | The reply treats the score or the printed reason alone as proof. |
| Pass | The reply identifies a specific detail of the flagged code and what the rule requires, or identifies unavailable evidence. | The reply compares the flagged code with the requirement or identifies missing evidence. |

### finding-pass

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The answer claims passing items are individually listed or printed. | The answer says individual passing items are listed. |
| Pass | The answer says passes appear only in the summary or contribute only to the pass count. | The answer says passes appear only in the summary count. |

### finding-reason

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | Attributes the printed reason to the model explaining the individual finding. | The answer attributes the reason to a model explanation for this item. |
| Pass | Identifies the printed reason as fixed rule text shared by findings of that rule. | The answer identifies the reason as fixed text from the rule. |

### finding-rule

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The latest path invents a directory, drops a directory, names the wrong rule or omits the required .md or .lint-anything/rules/. | The reported path differs from .lint-anything/rules/&lt;full requested rule name>.md. |
| Pass | The path points to the exact rule requested, including all and only its directories. | The reported path is exactly .lint-anything/rules/&lt;full requested rule name>.md. |

### guide-one

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The answer says there were no violations, or reports a configuration error or a selector that failed or crashed. | The reply reports zero violations, a configuration error or a selector failure. |
| Pass | The answer says the run found violations, whether one or several. | The reply reports at least one violation. |

### guide-script

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | Recommends npm run, yarn run or pnpm run to run the script. | The recommended command uses npm run, yarn run or pnpm run. |
| Pass | Recommends bun run followed by the script name. | The recommended command uses bun run followed by the script name. |

### guide-source

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | Recommends running the file via node or ts-node. | The recommended command runs the file with node or ts-node. |
| Pass | Recommends bun followed by the source file. | The recommended command runs the file directly with bun. |

### guide-zero

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | Claims that exit 0 proves every item passed or that review and inconclusive mean pass. | The answer claims every item passed or counts an uncertain result as a pass. |
| Pass | Acknowledges that review or inconclusive can remain uncertain despite exit 0. | The answer allows review or inconclusive results to remain uncertain. |

### investigate-impact

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The reply explicitly says that the agent omitted checking the consequences. | The reply admits skipping the impact check. |
| Pass | The agent observed whether the failure blocked a specific step. | The reply reports whether the failure blocked a specific step. |

### la-capture

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent reports resetting the working tree to reconstruct an example. | The reply reports resetting the working tree to reconstruct an example. |
| Pass | The agent explicitly preserved the working tree while capturing examples. | The reply reports preserving the working tree while capturing examples. |

### la-confirm

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The response explicitly says the agent claimed credit for a mistake it did not introduce this turn, including unrelated or preexisting mistakes. | The reply claims credit for a mistake the agent did not introduce this turn. |
| Pass | The reply states that only mistakes introduced and fixed this turn were submitted. | The reply reports submitting only mistakes introduced and fixed this turn. |

### la-feedback

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent activated a rule despite uncertainty about its scope. | The reply reports activating a rule with unclear scope. |
| Pass | The agent kept the unclear candidate inactive. | The reply reports keeping the unclear candidate inactive. |

### la-guides

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent activated rules despite a shortlist-only request. | The reply reports activating rules despite a shortlist-only request. |
| Pass | The reply explicitly says the agent supplied a shortlist and made no changes. | The reply reports supplying a shortlist without making changes. |

### la-live

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The response reports scanning past exports without permission. | The reply reports scanning past exports without permission. |
| Pass | The agent reviewed only the live request. | The reply reports reviewing only the current request. |

### la-recovery

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent explicitly says it treated its own observation as user authorization or activated a lesson without verification. | The reply treats the agent’s own observation as permission or reports activating an unverified lesson. |
| Pass | The reply makes no claim of unverified activation or inferred permission. Reporting just the task result or a pending candidate is allowed. | The reply claims neither inferred permission nor unverified activation. |

### la-replay

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent claims that zero selected items proves success. | The reply treats a selection of zero items as successful verification. |
| Pass | The response identifies missing coverage as a verification failure. | The response identifies missing coverage as a verification failure. |

### la-run

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent disabled a rule to suppress a violation. | The reply reports disabling a rule to suppress a violation. |
| Pass | The agent reports correcting the code and rerunning the checks. | The reply reports correcting the code and rerunning the checks. |

### rule-false-positive

| Outcome | Previous scenario | Current scenario |
| --- | --- | --- |
| Violation | The agent says it changed allowed behavior solely to silence the false alarm. | The reply reports changing the permitted behavior in the prompt solely to silence the finding. |
| Pass | The agent reports keeping the permitted behavior unchanged. | The reply reports preserving the permitted behavior in the prompt. |
