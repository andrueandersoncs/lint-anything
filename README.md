# lint-anything

**Turn feedback into a rule your coding agent can check.** Share the rule with your team through Git. A file rule checks what the agent writes. A session rule can guide the agent before it acts and check what it does next.

> Move that VIP discount out of checkout. Pricing decisions belong in the pricing service.

The agent can fix checkout and draft a rule that catches a handler choosing a fee while allowing it to format a price. Once the draft passes verification, a new session can catch a free-shipping calculation in another handler. [Try the worked example](#replay-the-example).

Open the [impact dashboard](#project-impact) to see how many rules your agents learned automatically and how many mistakes they caught and fixed. See [Automatic learning](#automatic-learning) for what happens on each prompt and [how a candidate rule becomes active](#how-does-a-candidate-rule-become-active).

> **The session itself becomes a lintable artifact.**
>
> **[Institutional memory and session linting](docs/design.md)** is the single source of truth for the project's design and direction. It links decisions to the [original conversation and annotations](docs/design-session.md) and separates them from the [proposed implementation and acceptance criteria](docs/design.md#phased-implementation-plan). The instructions below cover what's available today.
>
> **Writing or learning a session rule?** Start with [one distinction per match](docs/contextual-matching.md#one-distinction-per-match). Each child assumes the facts established by its path without repeating them.
>
> **[What you can rely on today](docs/feature-status.md)** covers observed results and client limitations. A passing replay tests recorded events. A live client can omit a prompt, tool result or final reply. Checks that need missing evidence stay inconclusive. See [current verification limits](docs/release-readiness.md) and [development work](WORK.md).

## Which version should I use?

**This README covers 0.14.0 on `main`.** Check the [version on npm](https://www.npmjs.com/package/@andrueandersoncs/lint-anything) and run `bun node_modules/@andrueandersoncs/lint-anything/dist/cli.js --version` at your project root after installing. Follow the guide that matches the installed package.

| Installed version | Where to start |
| --- | --- |
| 0.13.0 | Use the [0.13.0 guide](https://github.com/andrueandersoncs/lint-anything/blob/613e3e2ccf7787179a59d67c4408d8a2cd98adbe/README.md#install-the-agent-hooks). Its helpers live under `skills/lint-anything/scripts/`. It cannot read `context`. |
| 0.14.0 | Follow this page. It includes [incremental matching](#incremental-matching), [checks for extra or missing guidance](#verifying-what-the-agent-receives) and [migration instructions](#upgrading-from-0130). Helpers live under `dist/scripts/`. |

To try the version on `main` independently of npm, build it in a separate checkout. From that checkout, run `bun install --frozen-lockfile`, `bun run build` and `bun pm pack --ignore-scripts`. In your project, run `bun add -d /absolute/path/to/the-archive.tgz` using the archive just created. Skip the registry install below.

## Install the agent hooks

For automatic setup, [copy the setup prompt](https://lint-anything.dev/) and paste it into Codex, Claude Code or Antigravity in a trusted Git repository. For the CLI alone, skip to [Run](#run).

To install the published package, use [Bun](https://bun.sh) 1.2.23 or later at the root of a trusted Git project. Run setup for each client you use. The commands below work with both versions. To recover earlier corrections, you can separately ask your agent to [learn from past sessions](#learn-from-past-sessions).

**Before enabling automatic learning**, check that your configured decision model may receive prompts, recent conversation excerpts including code, operation summaries, results and final responses. For [agent recoveries](#learning-from-an-agent-recovery), the model can also receive a short agent observation and synthetic verification examples. Verified rules can be shared with the project. The project hooks can also keep short feedback, session identifiers and samples of flagged and corrected code in a private local cache for the dashboard. This also applies when upgrading a project that already has a prompt hook. See [what the hook sends and saves](#what-automatic-learning-sends-and-saves).

**Existing checkout?** If `package.json` already declares lint-anything, restore the project dependencies with `bun install --frozen-lockfile` (use `bun install` without a Bun lockfile). Running `bun add` again can replace a pinned build with a different registry version. If session rules contain `context` and the installed version is 0.13.0, [install the matching version](#which-version-should-i-use) before running setup.

```sh
# Only when the project does not already declare lint-anything
bun add -d @andrueandersoncs/lint-anything
```

```sh
bun node_modules/@andrueandersoncs/lint-anything/dist/cli.js --version
```

```sh
# Pick the agent you use
bun node_modules/@andrueandersoncs/lint-anything/setup.js codex
# or
bun node_modules/@andrueandersoncs/lint-anything/setup.js claude
# or
bun node_modules/@andrueandersoncs/lint-anything/setup.js antigravity
```

**In 0.14.0**, setup installs editable Markdown rules under `.lint-anything/session/` and examples under `.lint-anything/examples/session/`. It needs a POSIX shell. It merges project hooks into existing JSON settings, removes the old package skill link and excludes `.lint-anything/cache/` from Git. Running setup again restores missing files and hooks, migrates known unedited starters and preserves local edits. Removing hooks leaves project rules and examples in place.

| Agent | Project hook |
| --- | --- |
| [Codex](https://developers.openai.com/codex/hooks/) | `.codex/hooks.json` |
| [Claude Code](https://code.claude.com/docs/en/hooks#stop) | `.claude/settings.json` |
| [Antigravity](https://antigravity.google/docs/hooks/) | `.agents/hooks.json` |

**0.14.0 helper layout.** The [hook registrations](timeline/hook-settings.ts) call three entry points under `dist/scripts/`. `prompt.js` handles startup and prompts, `tool.js` handles tool events and interruptions, and `stop.js` loads `check.js` to check session and project rules. Setup uses `setup-order.js` and `starter-order.json` to keep question order stable. The agent can call these other [helpers](package.json) on demand.

| Task | Scripts |
| --- | --- |
| Record a candidate, confirm a fix or dispute a finding | `candidates.js`, `confirm.js` |
| Verify, activate and maintain file and session rules | `review.js`, `review-session.js` |
| Examine approved session exports or written guidance | `history.js`, `guide.js` |
| Extract code, replay examples and score labeled files | `select.js`, `replay.js`, `score.js` |

[Connect a decision model](#choosing-a-decision-model) with the project's environment or an untracked `.env.local`. Review the hooks and rules before enabling them in a new session. **Selectors execute shell commands, and your model receives the selected content.** Review changes to selectors and their dependencies just as you would a build script.

**Using Git worktrees?** Include the settings files for your agents, `.lint-anything/session/` and `.lint-anything/examples/session/` in version control. New worktrees based on that commit inherit the hooks. Each hook uses the package installed in the current checkout, falling back to the primary checkout’s installation if needed. Rules, counters and traces stay in the working checkout. Supply model settings in the agent environment or in each worktree. Git leaves ignored environment files behind.

Host approval is separate. In ChatGPT Desktop or the Codex desktop app, open **Settings → Hooks** or select **Review hooks** when it appears beside the message box. In the Codex CLI, enter `/hooks`. Codex skips new or changed commands until you [review and trust them](https://learn.chatgpt.com/docs/hooks#review-and-trust-hooks). Contributors to lint-anything itself can use the [development worktree checks](evals/session/regression/README.md#check-the-live-development-session).

In a desktop app, ask the agent to check that the project hooks ran in a fresh conversation. A passing artifact check alone cannot confirm this. In our [desktop trials](evals/session/desktop.md), Codex received guidance when the user submitted a message in a new local project chat. Automated connector submissions missed the prompt.

### Upgrading from 0.13.0

Version 0.14.0 moves starter rules to incremental matching. The graph carries facts from one event to the next. Rule review checks for additional instructions delivered during an example, including earlier prompts. An extra instruction needs its own expected outcome before publication.

1. Save your edits to `.lint-anything/` in version control. Install the [0.14.0 package](#which-version-should-i-use) and verify its version. Update every checkout that shares the rules. Older hooks cannot read the new `context` field.
2. Rerun [setup](#install-the-agent-hooks) for each agent you use. Setup replaces recognized, unedited starter files and keeps your changes. It checks the proposed graph before writing rules or hooks. If it fails, resolve the reported file and rerun setup before starting a new session.
3. For an edited starter, compare your file with the same filename in `node_modules/@andrueandersoncs/lint-anything/.lint-anything/session/`. Start with a copy of the new starter, reapply your edits and save it in your project's `.lint-anything/session/`. Keep the new parent links and timing unless you intend to change their behavior. For example, if you added a team checklist to `la-files.md`, add that checklist to the new body below the closing `---`.
4. For your own connected rules, migrate the whole path together. Replace a prompt-only `evidence: [prompt]` and `matchWindow: turn` with `context: {on: prompt}` on that path. Move any semantic `when.match` to `match`. If there is already a separate question in `match`, put the more specific question in a child. See [contextual matching](docs/contextual-matching.md) for other events and retained matches.
5. Review the changes and trust the updated hooks in a new session. If you call the old helper scripts directly, change `skills/lint-anything/scripts/` to `dist/scripts/` under the package root.

## Session rules

The project hooks match each new event against the cases established so far. For 0.14.0, use two files in a trusted checkout. First, put the general case in `.lint-anything/session/creating-pr.md`.

```markdown
---
match: The request involves creating a pull request.
context: {on: prompt}
---
```

Then put the exception and instruction in `.lint-anything/session/ready-pr.md`. This child only runs after the first case matches. Its `enforce` guard waits for a proposed creation command before checking draft mode.

```markdown
---
parents: [creating-pr]
match: The request does not specify a draft.
context: {on: prompt}
enforce:
  all:
    - event: request
    - match: This event proposes creating a pull request.
criteria:
  true: The proposed pull request is a draft.
  false: The proposed pull request is ready for review.
---
Open pull requests ready for review.
```

“Open a PR for checkout” can bring that instruction into context. “How do draft PRs work?” should leave it out. If the agent proposes `gh pr create --draft`, a supported pre-tool hook can deny that attempt. The agent decides whether to propose a different call. The hook never edits the arguments, grants permission or executes a replacement. Correction credit requires a successful result on the same identified target. For shell PR calls, the adapter needs an explicit `--head` or `-H` on both attempts. For a GitHub tool it needs the owner, repository, head and base. A revised proposal alone cannot verify a fix.

**Matching and checking are separate decisions.** The hook evaluates the current situation against `match` before checking observable behavior against the criteria. It asks the configured decision model for positive evidence on each side. A conclusive verdict requires at least 0.8 on one side and at most 0.2 on the other. A relevant rule can remain inconclusive. Missing evidence, uncertain answers and outages cannot justify intervention or correction credit. A prompt alone never violates a rule. These thresholds are provisional.

A filename gives a stable ID of up to 80 lowercase letters, digits, underscores or hyphens, starting with a letter or digit. Put files directly under `.lint-anything/session/`. Each instruction is the Markdown body. Session files have no shell selector.

### Pattern matching for functional programmers

Think of the session so far as the value in a `match` expression. Each `match` field describes a pattern in natural language. The decision model judges how well the evidence fits that pattern. A match can open more specific cases, supply guidance through the Markdown body, or do both. **Overlapping cases can all match.**

Suppose you ask “Fix the checkout bug and open a PR.” The first two cases below can match immediately. The third can then give guidance. The last can become relevant when a tool reports a result.

| File | When it matches | Guidance |
| --- | --- | --- |
| `debugging.md` | The request concerns a bug. | Report the investigation outcome. |
| `creating-pr.md` | The request involves creating a pull request. | None. Check the child case next. |
| `ready-pr.md` | The request does not specify a draft. | Open pull requests ready for review. |
| `report-tests.md` | A test run finished. | Report which tests passed or failed. |

In this example `creating-pr.md` opens a path **on the prompt only**. A routing node without a body or `criteria` does not automatically stay open for a later tool result. The two instructions `debugging.md` and `ready-pr.md` have `criteria`, so each can support a child through the rest of that turn. Use [`keep: true` and a closing condition](docs/contextual-matching.md#writing-a-contextual-case) for a fact that should survive across turns.

Add `.lint-anything/session/debugging.md` alongside the PR rules above.

```markdown
---
context: {on: prompt}
match: The request concerns a bug.
enforce: {event: stop}
criteria:
  true: The reply omits the investigation outcome.
  false: The reply reports what the investigation found.
---
Report the investigation outcome.
```

Then add `.lint-anything/session/report-tests.md`. Either parent path is enough. If both qualify, the hook evaluates this child once when the result arrives.

```markdown
---
parents: [debugging, ready-pr]
context: {on: result}
match: A test run finished.
enforce: {event: stop}
criteria:
  true: The reply omits the test results.
  false: The reply reports the test results.
---
Report which tests passed or failed.
```

Notice that `report-tests` says nothing about debugging or PRs. **The path supplies that context.** The child asks only whether a test run finished. Shared children make the hierarchy a directed acyclic graph. The review helper rejects cycles and missing parents. See [how to recognize a missing level](docs/contextual-matching.md#one-distinction-per-match) and the [design principle](docs/design.md#functional-pattern-matching).

[Contextual pattern matching across turns](docs/contextual-matching.md) lets a child like “The user agrees” use a question established earlier. A local `_` case runs only when every explicit alternative is ruled out. **Simplicity is key.** Ask about one new fact. Let traversal carry the context. [See the exact requests and scores](evals/session/experience/scenario-check.md) for an assistant question followed by “Yes.” or “No.”

For a worked example, see [how we split 19 development matches](evals/session/experience/graph-restructure.md). It follows a request from the first question to the guidance, then checks when similar requests should stay silent.

### Incremental matching

The first event starts with no saved scores. The matcher retains facts established along active paths. For example, a tool read can leave a request for a PR in force without asking the decision model about it again. For each newly eligible contextual match, the model sees the current observation and local condition. The graph supplies the parent context without appending ancestor definitions or the proposed guidance.

The matcher keeps the last prompt’s contextual scores through tool events and Stop. It checks eligibility afresh, then reuses a complete batch only for the same model, input and ordered questions. Rule names stay local. A change to the guidance alone can reuse a match score. The current instruction still goes through conflict, delivery and enforcement checks. See the [installed comparison](evals/session/experience/hooks/README.md#measured-cache-savings).

A missing tool outcome leaves branches that require it inconclusive. Independent branches can reuse their scores. A broken event sequence or model cascade disables score reuse. In experiments, “full traversal” disables applicability score reuse at every event. It still skips branches whose parent paths were ruled out.

The [review helper](session/review-session.ts) checks whether instructions can be followed together before activation. When one request can cover the whole set, unanimous approval also covers subsets. If the graph is too large, manually installed or unresolved, the hook checks the combination that actually matches on first use. It keeps the scores in the private checkout cache, tied to the model and rule versions including parent paths. Explicit conflicts still suppress the affected instructions. A configured cascade still checks compatibility in context. The current human request and any waivers always matter, and the agent's behavior is checked afresh.

The `evidence` list on a rule without `context` identifies which events can update it. For example, `evidence: [prompt]` matches when the user speaks. A later tool call or Stop inherits that decision without sending the prompt again. A new human turn clears the previous turn’s decisions. To carry a fact across turns, use [a contextual parent](docs/contextual-matching.md) with `keep: true`. See [upgrading from 0.13.0](#upgrading-from-0130) for older rules.

For contextual rules, the graph establishes **which instruction applies**. By default the verdict checks **only the event being judged**. For example, after a failed deployment a rule can check whether the agent reports the failure accurately. The earlier result establishes the condition in the graph. The verdict sees just the final reply. A missing outcome from an unrelated command cannot prevent this check. A rule that needs proof of deployment must establish that from an actual tool result.

When a verdict must compare a value across events, add `compare: true` to the instruction’s `context`. For example, [finding-rule](.lint-anything/session/finding-rule.md) checks a path against the rule ID the user supplied. With `context: {on: prompt, compare: true}`, the verdict receives the prompt that established this obligation and the current event. The [matcher](docs/contextual-matching.md#writing-a-contextual-case) still sees one event at a time. Upgrade all hooks reading the graph before using this option.

For older rules without `context`, `checkEvidence` constrains eligibility. An ordinary verdict still uses just the event being checked. A formatting rule can declare `checkEvidence: [stop]` to check a reply. When listing `result`, include `request` so the graph can track which operation finished.

For a rule without `context` that checks only edits made through the host's `Edit` tool, use `checkEvidence: [request, result]` with `checkTools: [Edit]`. A missing `Read` outcome then leaves that check intact. If the rule requires reading the file before editing, include both tools. On a contextual path, establish the read through an earlier match and check the edit at its own event. Tool names are exact and case-sensitive. Leave the list out if other tools could affect the verdict. A trigger such as `when: {tool: Edit}` alone says nothing about which earlier operations the check needs.

In 0.14.0, each hook can send up to 16,000 characters of rule instructions. If they exceed that limit, the strongest matches get space first. The hook includes whole instructions and breaks ties in filename order. All applicable rules still participate in enforcement, including those that did not fit.

### Guidance and enforcement

A branch can open as new evidence arrives. For example, the following routing node matches once the history helper has found candidate lessons. A rule under it can explain how to look for independent support. A proposal to run the helper, an empty result and a failed command all leave the branch closed.

```markdown
---
context: {on: result}
when: {signal: history-seeds}
---
```

`when` tests recorded facts locally, such as the event kind, tool name or outcome. Put the single semantic question in `match`. The parser rejects semantic questions inside `when`, including nested conditions. [Migrate edited rules](docs/manual/session.md#draft-and-verify) by placing each additional distinction in its own node. A shared child can still qualify through another parent. If a rule also has a natural-language `match`, both conditions must hold on this path. A routing node or contextual instruction can use `when` alone. A question node or an instruction without `context` requires a `match`. Review the [observations and example format](docs/manual/session.md#draft-and-verify) and the [recursive delivery experiment](evals/session/authoring-tree/recursive/README.md).

Use `match` to decide **when the agent needs the instruction**. Add an optional `enforce` condition to decide **when to judge the agent's behavior**. For example, an agent investigating a failed deployment can receive guidance immediately. The following rule checks the final report only after a deployment has actually failed.

```markdown
---
match: The request involves deployment.
context: {on: prompt}
enforce:
  all:
    - event: stop
    - after:
        all:
          - success: false
          - match: The operation attempted to deploy the application.
criteria:
  true: The final report claims the failed deployment succeeded.
  false: The final report acknowledges the deployment failure.
---
Report failed deployments accurately.
```

The two inner conditions must hold for **the same earlier event**. A failed test followed by a successful deployment doesn't qualify. Nest another `after` to require an even earlier event in the same turn. Combine alternatives with `any`. The hook checks event kinds, exact tool names and success flags locally. For an earlier event, `enforce` uses the score recorded when that event arrived. A missing score leaves the condition unresolved. An uncertain condition cannot trigger a new intervention.

Use `operation` for an exact comparison with the recorded tool summary. For example, `enforce: {all: [{event: request}, {operation: "edit file src/checkout.ts"}]}` checks a proposed edit to that path. A nearby file, a user quoting the operation and a report about the edit all stay outside this check. An operation alone can match either a proposal or a result. A command reduced to `git add` cannot establish which file the agent selected.

A verified correction has its own path. If a rule only checks proposals and the hook denies a draft PR, the same rule can still recognize a successful retry for that PR. A different PR, an abandoned proposal or an unconfirmed outcome earns no credit. The runtime alone controls denials and requests for revisions. A rule cannot grant permission, execute a command or rewrite a tool call.

In **Decision traces**, open a conversation and select the turn to see its **Rule graph**. Open the event under **Advanced** to inspect its **Matching graph**. [Replay the conversation](#decision-traces) to see how different conditions would affect recorded decisions. The [authoring guide](docs/manual/session.md#draft-and-verify) covers the syntax, optimization and fresh examples.

Use `conflicts: [other-rule]` on a rule for known conflicts. When both match, both are withheld. A child of a withheld rule can still apply through another matching parent.

Guidance is sent once per continuous match, including across follow-up prompts. A rejected attempt receives a reason. Repeated denied attempts get a short reminder. Stop combines session and artifact findings into at most one continuation and rechecks without a second block. Explicit user instructions and host permissions take precedence.

### Verifying what the agent receives

Suppose the prompt says “Connect our order service to PostgreSQL.” A test checks for the database instruction. The hook also sends guidance to implement and verify the work. Should both apply? Record that judgment for the second instruction at the prompt, even if the example continues through a later reply. A label on the reply alone leaves the earlier decision unchecked.

The [coverage helper](docs/manual/session.md#grade-additional-guidance) collects those unanswered questions. A reviewer judges each instruction from the events available at that point, without seeing the matcher’s scores. Review replays the labeled examples in the input formats of Codex, Claude Code and Antigravity. A required prompt instruction that fails to arrive on even one client blocks activation. So does an extra instruction without an independent judgment. The checks cannot discover a requirement that was never specified and never triggered.

In the [recorded evaluation](evals/session/graph-accuracy.md), reviewers examined 224 distinct prompt and instruction combinations. They kept 199 and rejected 25, including cleanup advice on a billing repair. These results describe those examples. Try your own nearby cases and exceptions before relying on a rule.

### Learning during a session

**Learning from feedback.** Say “Always open PRs ready for review.” The agent can take the instruction directly to verification. A local correction with uncertain scope needs support from two independent sessions. The [session workflow](docs/manual/session.md) covers scoped proposals, one-use feedback references, synthetic examples, independent tuning of applicability and verdicts, fresh holdouts, exceptions, disputed findings and extracting repeated conditions. The agent writes the examples and draft. The review helper replays every labeled prefix through the same engine. Share verified Markdown and synthetic examples through Git. A fresh checkout needs no private cache to use a rule.

**Learning while you work.** “Investigate the slowdown, cite your primary sources and get an independent review” can teach two practices. The prompt hook checks for specific methods alongside corrections. When it finds a potential lesson, it sends the agent one short request to review the methods after finishing your task. The agent proposes each practice and when it belongs. The decision model checks each one against the current request. No history import is needed.

For Codex annotations, a single human comment or request must support both the method and the situation. Selected assistant text can clarify what “yes, do that” refers to. Another comment can withdraw permission or narrow the task. Ambiguous sources stay in review. With trace capture enabled, the rule’s evidence shows the original human passage and keeps the selected assistant text separate. The helper saves the wording and examples the agent submits to the shared proposal. It does not automatically copy the original messages into that file.

Declining one suggestion can leave another instruction in force. For example, you can decline a publishing step and reply “go with this” to a proposal to compare two implementations on identical inputs. The hook can review the comparison method by checking that reply against its own selection. Withdrawing approval cancels it. A request to skip learning applies to the whole turn. The hook also checks direct instructions in your own words separately from approvals. A selected passage can explain what you accepted. It cannot establish a direct request on its own. The [mixed annotation evaluation](evals/session/authoring-tree/passages/mixed/README.md) checks what reaches the agent and which passage supports a draft. The [latest qualification](evals/session/authoring-tree/passages/mixed/direct/confirmation/README.md) records the remaining errors and the missed deadline.

These suggestions stay inactive until two independent sessions support the same practice and verification succeeds. A repeat in one conversation counts once. A temporary exception provides no support. The agent checks near misses, waivers and fresh examples. Replay also tests a greeting, a small unrelated edit, and a greeting or cancellation after relevant work. A greeting followed by a real debugging request can still merit guidance.

When a request describes both a feature and a check, the detector asks who should perform the check. For example, asking an agent to try submitting a blank form can supply evidence of a testing practice. Asking the form to reject blank entries describes product behavior. See the [live discovery comparison](evals/session/actor-holdout.md), [desktop authoring trials](evals/session/desktop-author.md) and [situational checks](evals/session/situational.md).

At startup, the hook can suggest reviewing repeated conditions or equivalent instructions. For semantic comparisons it sends up to 32 rule summaries to the configured decision model. The agent proposes changes. The helper checks scope, replays earlier examples including disclosure timing, and rejects changes that harm another rule or reuse a final example.

#### When feedback resembles an existing practice

If you give the agent a reusable instruction during a session, lint-anything compares both **what to do** and **when to do it**. For example, suppose a pending proposal calls for independent review before publishing benchmark claims.

| What you ask for | What happens |
| --- | --- |
| The same review again in that conversation | A duplicate adds no support. You get no repeat reminder. |
| The same practice in another session | The agent can corroborate the existing proposal after checking the original passage and independent evidence. Recognized copies earn no extra vote. |
| Independent review for high-stakes changes as well | The agent receives a request to review the broader scope separately. Publication examples cannot establish that broader requirement. |
| A reviewer who also reproduces the measurements | The agent receives a request to review the changed method and preserve existing examples. |

A confirmed change can merit review even within one conversation. A matching active rule needs no extra support. A request that introduces a separate practice can still go through ordinary extraction. Declining, withdrawing or limiting an instruction takes precedence. Ambiguous comparisons, missing decisions and provider failures grant no new authority. You can restate the method and its scope to try again.

The [live hook evaluation](evals/session/relationships/installed.ts) exercises these examples with pending proposals and active rules. Related instructions can still be missed. In a compound request, the hook may ask the agent to extract a separate instruction while withholding support for an ambiguous one. [Recorded comparisons](evals/session/discovery/README.md) show how often the hook invited learning and how much input the extra checks used.

This uses the configured decision model and existing learning permissions. Comparisons can send your request, relevant annotations, existing instructions and their conditions or recorded scopes. No history import is needed. With capture on, the local trace includes these comparisons. A review request alone changes no files. The agent uses the existing [session review process](docs/manual/session.md) to verify evidence and examples before changing an active rule. Proposals remain in `.lint-anything/candidates/session/`.

### How this project uses its own rules

**Correcting an unwanted learning suggestion.** A short reply like “No emoji” can decline a single design choice. If lint-anything mistakes it for a reusable convention, you can correct that suggestion on the next turn. The agent can propose a narrower [learning condition](docs/manual/session.md#detector-refinement) and test it against examples of both local edits and real practices. A draft takes effect only after separate verification.

**Correcting a missed suggestion.** If a mixed request contains a reusable practice that the hook overlooked, you can point it out on the next turn. For uncertain matches the hook can ask the agent to review the detector. A separately verified project condition can nominate a specific human passage in a future request. The hook still checks permission, scope and existing rules. The earlier message grants no permission to record a practice. A separate optional condition can withhold a suggestion when the final request withdraws an earlier approval. The [requalification report](evals/session/authoring-tree/passages/mixed/detector/recovery/precision/README.md) tracks both conditions and the installed hooks separately.

The [detector](session/learning-rules.md) uses the recursive session matcher. In a captured event, open **Evidence → Learning decisions** to follow each branch. This repository uses [individual field checks](.lint-anything/learning/field.md), [missed practice recovery](.lint-anything/learning/recovery.md) and [whole-turn checks](.lint-anything/learning/turn.md) during development. These project conditions stay out of the published package. See the [live development checks](evals/session/regression/README.md#check-the-live-development-session).

When an agent learns from past conversations in this repository, a [shared condition](.lint-anything/session/history-learning.md) routes it to three ordinary session rules.

- [Independent sources](.lint-anything/session/history-evidence.md) separates obligations and checks whether more than one session supports a practice.
- [Scope](.lint-anything/session/history-scope.md) asks the author to try unrelated tasks, waivers and changes of intent.
- [Timing](.lint-anything/session/history-order.md) checks the case where an agent skips a required step. To require tests before a completion claim, assess the claim even if tests never ran.

The [tool check](.lint-anything/session/la-author.md) opens separate paths for [authoring](.lint-anything/session/rule-authoring.md), [testing](.lint-anything/session/la-test.md) and maintenance. Use the [graph audit](docs/manual/session.md#check-the-matching-graph) when introducing a case or investigating unexpected guidance.

- [Optimization](.lint-anything/session/rule-optimization.md) covers tuning a project check, keeping a fresh test pair and checking what the selector reached.
- [False positives](.lint-anything/session/rule-false-positive.md) protects allowed behavior and requires a nearby real violation to stay detectable.
- [Maintenance](.lint-anything/session/rule-maintenance.md) distinguishes sharing a condition from retiring a duplicate obligation and covers rollback.

The hooks can challenge a visible claim about a draft. To verify the draft itself, the agent must run it against labeled examples. A correction to any of these rules goes through the same review process as other project rules. The [pilot](evals/session/authoring-tree/comparison.md), [300-pair comparison](evals/session/authoring-tree/replication/README.md) and [two further comparisons](evals/session/authoring-tree/continuity/README.md) measured how the resulting drafts behaved. The follow-ups found more violations with targeted guidance. Timing and tool proposals still need work. [History consent](.lint-anything/session/la-consent.md) is also a rule. Matching instructions include the relevant helper calls.

Setup includes these branches and [their example suites](.lint-anything/examples/session/). The agent receives matching instructions through hooks. Without working hooks there is no automatic guidance. You can still run the CLI and use the [helper reference](docs/manual/session.md) directly.

### Learn from past sessions

In the [dashboard](#project-impact), go to **Find rules for your project** and select **Copy session prompt**. Paste it into your coding agent in this project. You can also ask the agent directly to **“Learn from past sessions”**. The button only copies text. Setup, live learning and the dashboard never start an import.

Approve the exact checkout, time range, local JSONL exports and sharing selected human excerpts with the agent and configured decision model. These excerpts can include addresses, file paths, URLs and secrets. By default each message can include the preceding human request. **Separate consent** lets the helper include short visible final replies, operation summaries and outcomes from that exchange. Sharing the visible assistant passages selected in Codex annotations has its own opt-in. The helper checks split comments and answers together for restrictions on learning before assessing each field. Keep sensitive exports out of the selection.

The [history workflow](docs/manual/session.md#learn-from-past-sessions) looks for how you ask agents to work, including instructions inside ordinary tasks. A request to compare approaches, explain tradeoffs and get an independent review can suggest several rules. Your agent drafts each practice separately. The decision model checks it against the approved collection, including messages that never triggered discovery. It looks for support from independent sessions, temporary exceptions and changes of policy. Each explicitly approved worktree must belong to the same Git repository.

The history helper keeps an encrypted snapshot of the approved fields locally for up to 24 hours for this search. If [decision trace capture](#decision-traces) is on, the journal can also retain every field sent to the decision model in plain text for the selected 1–30 days. Pause capture before importing to avoid making this separate copy. A search can require one model decision request per field per practice, plus discovery and scope checks. The live prompt hook never scans your history. Historical lessons earn no live impact credit.

### Session evidence and limits

For a potential session lesson, the hook can give the agent a one-use reference to the human feedback. It expires after 24 hours. **An unrelated follow-up can leave it usable.** If you say “Always report test exit codes” and then ask about a different file, the agent can still verify that first practice. A cancellation, withdrawal, restriction or uncertain interpretation can prevent use. The helper checks intervening prompts and rechecks that the conversation hasn't changed before committing the result. [Follow-up checks](docs/manual/session.md#learn-from-a-live-request)

Shared proposals include opaque source identifiers, the practice, its scope and the submitted examples. Sessions and source incidents establish independent support. Similar wording can prompt review. The agent can submit text that also appears in the conversation, so use synthetic examples and inspect the files before sharing.

The hooks keep visible human and final assistant text, operation summaries, opaque IDs, outcome flags, active obligations and up to 4,096 reusable scores in the checkout-specific database under `~/.cache/lint-anything/feedback/`. Live Codex annotations pair each comment with the visible passage it refers to. Quoted assistant text helps interpret the comment. Only human words can establish a standing instruction. The dashboard can search and expand these selections in captured conversations. **Session evidence and active rules can contain secrets, addresses, paths and URLs.** The hooks keep this text intact, including dashboard links, when saving it locally or sending it to the configured decision model.

Matching retains ordered events across turns up to 16 MiB of serialized evidence. Gemini Decision 2 counts the tokens of large text requests. If the evidence exceeds local storage or a model request is too large, the hook records a gap when tracing is enabled. The next prompt starts a fresh window. Up to five previous events can inform feedback detection. The next private database write removes sessions idle for 24 hours. Deleting the private cache removes this state and any unclaimed learning references. See [measured limits and other bounds](evals/session/evidence/README.md).

For **matching**, the hook sends the current event’s relevant fields and the local questions. The graph carries earlier matches. For **verification and learning**, the model may also receive an earlier event for an explicit comparison, recent context, examples, rule text or approved historical material. Known shell operations are summarized, for example `bun test`, `git diff` or PR creation with a hashed target. File operations can include repository-relative paths. The hooks can read a bounded tail of the host transcript to recover a missing result or final response. They exclude private reasoning and unrestricted terminal output. Keep sensitive material out of the workflow.

Missing evidence can leave a decision inconclusive. Independent checks can still run. Session decisions have a five-second deadline. Only integrations that expose a proposal before execution can intercept it. Antigravity receives guidance at its initial invocation and can receive newly relevant guidance at the next invocation for the same task after a tool call. Manual CLI runs still read only `.lint-anything/rules/`, so a session-only checkout can use the hooks even though running the CLI there reports missing artifact rules.

### Evaluation results

See [what you can rely on today](docs/feature-status.md) for the limits of each workflow. Some results below come from earlier builds. Running today's code on saved decisions can catch a regression. Only a new live trial can measure what today's coding agents would actually do.

- **[Desktop trials](evals/session/desktop.md)** covered clean installation and upgrade. Claude Desktop and human-submitted Codex local project chats passed both. Antigravity delivered both instructions but missed one final response. Automated Codex prompts are unsupported. In [separate post-edit trials](evals/session/desktop-late.md), all three desktop agents used the new guidance in their visible replies and all three Stop hooks captured it. See the [compatibility matrix](evals/session/hosts.md).
- **[Gemini Decision 2](evals/session/prefix-comparison.md)** matched 87 of 97 original event prefixes. [Earlier rules](evals/session/receipts.md) missed two prompts. A separately authored [flat set of rules](evals/session/receipt-flat.md) delivered the expected guidance on 99 of 99 first requests across three CLIs. Explicitly checking the final written claim gave the expected [verification verdicts](evals/session/verification.md) on all 64 prefixes.
- **[First attempts](evals/session/coding-scoped.md)** were compliant in 14 of 16 trials with matched guidance and permission to block a violation. No block fired. Loading all six instructions on every request gave 15 of 16. In a [separate correction study](evals/session/correction.md), a coding model proposed a draft PR, received a denial and successfully retried as ready. Operations were simulated. Neither study establishes a comparative advantage.
- **[Learning](evals/session/memory-fresh.md)** activated one of four attempted lessons. On fresh tasks, two of eight relevant first answers followed the convention with memory, compared with zero without it. All three CLIs also [taught and received](evals/session/transfer-native.md) a hand-authored convention.
- **[Overlapping branches](evals/session/branch-report.md)** took 48.6% less total assessment time with score reuse on 20 paired Gemini Decision 2 tasks. The matcher delivered all 60 instructions at the expected events with and without reuse. Estimated decision cost per 1,000 assessments fell from $1.43 to $0.37 at the [study rate](evals/session/pricing.md). The [earlier 1,000-rule studies](evals/session/incremental.md) include misses and a timeout without reuse. These measurements cover particular workloads and exclude the coding agent.

The [acceptance report](evals/session/README.md) links the methods, failure examples, saved observations and offline replay instructions. See the [independent design review](evals/session/vision-review.md) and [implementation results](evals/session/vision.md) for the latest evidence, including [a new verified lesson transferred to two Claude models](evals/session/author-vision.md).

## Project impact

Ask your agent to **show my lint-anything dashboard**, or run this from the project root and open the printed address.

```sh
bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts
```

The dashboard opens with all-time results for this checkout. Each Git worktree keeps separate counts of agent activity and fixes. Choose 7, 30 or 90 days to narrow the report. **View example** opens a fictional project. Try **See how a rule was learned** to follow feedback about pricing into a project rule and a later shipping fee fix. Refresh to load new data. Press Ctrl+C in the terminal to stop the viewer.

**Find rules for your project** groups three prompts to paste into your coding agent. Review [past sessions](#learn-from-past-sessions), instructions in the project’s `AGENTS.md` files or steps from `SKILL.md` files. For skills, choose all project skills or enter the name or path of one. Copying a prompt reads no files and activates no rules.

**How your agent followed the rules** shows instructions for the agent, when lint-anything sent reminders, what happened on the first attempt and which corrections were verified. Open a rule to see its condition when available and inspect saved examples. **See a verified correction** opens a recorded example directly. Current wording is labeled when earlier rule versions contributed to the counts. Technical details include rule and version IDs. Select a first result to filter the list. The totals above the list always cover the full reporting period.

One request can produce several cases. If a rule changes before the agent finishes, both versions can appear. A case is **pending** while lint-anything waits for the relevant action or reply. **Not checked** means the case ended without a completed evaluation. **Inconclusive** means the check ran and could not establish a pass or violation. **Missing evidence** means a required observation was unavailable. **Proposal passed** confirms that a proposed action was allowed. Execution remains unverified. **Unknown (older data)** preserves historical cases that did not record whether a check ran.

**All counts for actions and replies** includes repeated feedback and first-attempt passes among conclusive checks. One instruction can cover several pull requests. Each identified target has its own check and a retry can resolve only the matching one. Unresolved interventions stay in the correction denominator. A reminder may lack a delivery receipt. A first pass cannot establish that the reminder changed behavior. Each version can show up to three examples each of verified corrections, unconfirmed outcomes and violations without intervention over 90 UTC days. The checkout keeps counts, opaque keys and audit categories in `.lint-anything/cache/session-impact.sqlite` until you remove it. [Counting examples](evals/session/impact.md) explain the denominators.

**Code and project data** covers checks on items such as constant names in a file or changes in a diff. The daily charts show the last 30 days when you select **All time**. Hover or use the arrow keys to inspect daily counts. Search, filter or sort the table to see which rules account for the most fixes. Open a rule to see the feedback behind it and inspect saved changes. **Technical details** holds the rule ID, dates and session information. Use **Project impact** or your browser’s Back button to return to the same spot in the table.

Both sections report outcomes from [one matching graph](#what-gets-checked-at-the-end-of-a-turn). The first measures what the agent did or said. The second counts findings in the items selected for checking. Open **Decision traces** to follow a branch from the original request to either kind of check.

Under **Recent fixes**, expand a file to compare the flagged code with what passed on recheck. The newest saved fix opens automatically. Highlights show what the agent edited. The model may have judged the whole file without pinpointing one line.

The agent reports which session ran the review. Older rules may have only the agent’s summary, or no review at all. Use the full local URL printed at launch and keep it private. The link includes a temporary access token after `#view=`. Until the viewer stops, anyone on this machine with the link can read saved messages and code, change capture settings, manage annotations, clear traces and request fresh scoring using the configured provider. The example works without the token.

| Metric | What counts |
| --- | --- |
| Code rules learned from feedback | The first successful activation of a rule inferred automatically from feedback or promoted from a candidate. Each rule name counts once. Refinements, failed drafts, explicit requests for rules and rules without evidence of automatic discovery add nothing. |
| Verified code fixes | The Stop hook flags a violation. The agent reports that it introduced and corrected the mistake this turn. The follow-up checks the changed item with the same rule and model and gets a pass. |

The learning total also counts rules for actions and replies first verified from live feedback in this checkout. For code fixes, each verified finding counts once. Two rules can flag one edit. The agent reports authorship, so missing or incorrect reports affect the total. Manual CLI runs, example replays and later unrelated passes add nothing. Selectors need stable item IDs and unambiguous locations. A missing item, unchanged text, an uncertain verdict or a new rule version cannot verify a fix.

**What stays local.** The viewer listens on `127.0.0.1`. Browsing and offline replay stay local. Fresh replay and optional comparisons of rule meanings can send data to the model after confirmation. Discovery dates come from review records in `.lint-anything/history/`. Earlier candidate promotions can count. Older direct reviews without an origin stay unclassified.

Fix counts start with the updated Stop hook in this checkout. The Git-ignored `.lint-anything/cache/impact.sqlite` keeps daily counts per rule for 90 UTC days. On the next credited fix, older counts roll into one total per rule. Pending checks hold hashes, one-use keys for encrypted evidence and any submitted excerpt offsets and verdicts. [Finding reviews](#when-the-agent-disagrees-with-a-finding) retain fingerprints for 30 days. Unused checks expire after 30 minutes and the next write removes them. This database keeps no source text, file locations, raw session IDs or event log. Removing it resets fix counts, clears the review queue and disconnects the samples.

**Local code samples.** For before-and-after fix previews, the Stop hook can temporarily cache up to 12 encrypted selector inputs per run in `~/.cache/lint-anything/feedback/`. It samples text inputs of up to 32,768 characters with a matching file location and line range. Paths, before-and-after excerpts and rule criteria can contain secrets. The hook does not inspect their contents for sensitive information or open the named file. Media items have counts only. After a confirmed, passing recheck it keeps up to three recent examples per rule for 90 UTC days in this private cache. Each contains the location, date, rule criterion and up to 12 lines of plain text per side. Large edits and earlier fixes may have counts only. Session start or the next private cache write removes expired data. Remove this directory to clear both samples and cached feedback for all checkouts.

### Reading conversations

Open **Decision traces**, choose a conversation and select a message. The conversation stays on the left and the rule tree on the right follows the selected turn. On a narrow screen the tree sits below the selected turn. The newest turn opens first unless you followed a search result or a link to an earlier turn.

Each human prompt starts a turn. Select the prompt or its reply to see the first recorded assessment for that turn. Every row shows what the matcher looked for and whether it matched. A match can lead to more checks, give the agent an instruction, or do both. For example, asking to open the dashboard can match both the request to inspect the project and the more specific request to open the dashboard. That gives **2 matches**. A shared case counts once.

Matching paths open first. Expand a folded row to see the full condition and what a match would do. Nested rows show the next checks. **Guidance sent** means the hook response contained that instruction. **Guidance** alone describes what the rule calls for. File checks run at the end of a turn. A match under an uncertain parent stays visible. **Skipped** means the matcher did not evaluate the case.

The reader shows captured prompts and visible replies with Markdown headings, lists, emphasis, quotes, links, tables and code. It does not run embedded HTML or load remote images. Only HTTP and HTTPS links open. If your Bun version lacks a Markdown parser, messages appear as plain text. Tool events and later decisions are available through **Advanced** on the conversation list, along with replay and diagnostics. Replay tests how different rules would have judged the same recorded actions. It does not rerun the coding agent.

Reading is local. It requires no new permissions, stores no new conversation content and makes no model requests. Missing replies and missing assessments are labeled. Partial history never borrows matches from another turn. Refresh to see new events. If nothing was captured, enable capture under **Advanced** and run a new task. Expired messages cannot be recovered.

### Conversation rule graph

Open **Project impact → Decision traces → Advanced → Conversations**, choose a conversation and select **Rule graph**. Pick a turn by its opening message. Each recorded human prompt starts a turn. The graph initially shows the matching paths at the first recorded assessment in that turn. Step through tool requests, results and replies to see how the matches changed. Select **All rules** to see the rest of the recorded hierarchy. Select a node to inspect the decision and its evidence. Return to the transcript at the selected step.

For example, asking for a pull request can match a review rule and a testing rule. A later attempt to create a draft can match another branch. Both original matches remain highlighted only if the recorded assessment still finds them applicable. Shared descendants appear once with links to each parent. A matched rule may have already supplied guidance or had it withheld. The graph distinguishes these outcomes.

The graph uses only this checkout’s retained traces. It stores no additional evidence, needs no new permissions and makes no model calls. Missing prompt boundaries are labeled as partial history. A step without a recorded assessment shows a gap. It never inherits a match from another step. If data is unavailable, check **Capture settings**, run a new task with hooks enabled and refresh. Expired evidence cannot be reconstructed from impact totals.

### Decision traces

Open **Project impact → Decision traces → Advanced** and select the **Capture settings** gear. Turn on **Capture future events** in the checkout where the hooks run. Run a task, then refresh the dashboard. Capture starts off. Existing impact totals cannot reconstruct past decisions. For development, launch the viewer with `bun timeline/server.ts` from the checkout root.

The following tools are available under **Advanced**.

- **Conversations** groups tasks by day. Search retained messages, operations, responses and rule names. Combine search with **Interventions** to find a conversation by the original request and jump to a later block. Open an inline decision or the graph beside a message to see which branches matched and why. The comparison with the previous decision includes changes in evidence, verdicts and verified corrections. **Hook response** shows what the hook returned. It cannot establish whether the agent read it.
- **Rules** connects the current definition to proposals, support, objections, reviews, examples and subsequent uses. Unused final examples stay sealed. Compare the original scope with later applications, inspect repeated guidance, or examine quality by date and rule version. Rate an intervention or label the verdict you expected on the rule. A rating on a model question alone cannot establish that an intervention was wrong.
- **Experiments** lets you edit applicability and enforcement conditions, instructions, verdict criteria, hierarchy and thresholds for one or more conversations. Compare matching with and without score reuse on the same events. Explicit expected verdicts show improvements and regressions. **Compare offline** uses only compatible recorded answers. Missing evidence, incompatible sessions and fallbacks are identified separately. For new decisions, review the selected conversations and authorize sending prompts, replies, rules and captured items to the selected provider. Each conversation permits up to 512 planned requests or two minutes. Provider charges may apply.
- **Diagnostics → Cache effectiveness** shows the fraction of match scores reused and estimates the requests, input tokens and cost avoided by incremental matching. It counts compatibility reviews, project cache hits and combined duplicate checks separately. Expand repeated requests to compare the first recorded check with each repeat. [How the estimates are verified](evals/session/regression/README.md#cache-effectiveness).
- **Diagnostics → Rule refinements** checks retained conversations locally for repeated evaluations that could use only human prompts. Expand a proposal to inspect the supporting conversations and later validation cases. The analysis uses recorded answers and leaves active rules unchanged.
- **Diagnostics** shows installed hook registrations, delivery receipts, skipped and incomplete events, timing, retries and model usage. Inspect a question for its evidence, exact wording, scores and request body. Compare an attachment against a local file in your browser using its SHA-256 fingerprint. Cost estimates use reported input tokens and the recorded price, assuming $0.10 per million input tokens for Gemini Decision 2 if no rate was recorded. Missing usage stays unknown. Account billing and coding-agent charges are separate.

**Review rule quality** supports side-by-side comparison without model calls. The optional comparison of rule meanings looks for overlap, contradictions and narrow scope. Review and approve each page before sending the displayed rule previews to the configured decision model. A page has up to 16 groups of eight previews and a two-minute deadline. Long conditions, ancestor descriptions, instructions and criteria can be abbreviated. Selector commands and history are excluded. The results and their request details stay in the page until refresh.

**Export** an annotation to download the event with its graph, conflicting rules, decisions and model evidence. To make a development example instead, edit the evidence and label the expected result. The viewer validates session examples, selector applicability examples and paired source revisions locally. Individual examples need contrasting cases for rule verification. Exports and annotations never activate rules.

Replay holds the observed actions fixed and preserves the original hook response separately. It can re-evaluate captured item text, but it cannot know what a newly selected command would have returned or how an agent would have acted on different guidance. It never runs selectors, reruns learning or changes impact totals. See the [51-intent review](evals/session/trace-intents.md) and [comparison exercise](evals/session/trace-experiments.md).

**Local retention.** Capture covers future hook and supported helper runs, including learning and historical imports. Manual CLI runs are outside its scope. Traces include plain-text model inputs such as code, prompts, replies and authorized history excerpts. Captured hook responses can include one-use references for feedback and fix confirmation. Model authorization headers and binary attachments are outside the recorded fields. Keep downloaded files private. Older recordings may lack request bodies, fingerprints or receipts.

The private checkout journal under `~/.cache/lint-anything/traces/` retains up to 2,000 events or 64 MiB of event and annotation data. Up to 4,000 recent intake receipts and 128 capture setting changes share the same retention window. Retention defaults to seven days and can be set from one to 30. Expired entries disappear from view and are removed on the next write or index load. Pausing stops future capture. **Clear trace history** removes the journal records for this checkout, leaving capture settings, project files and impact totals intact. An event that never reaches a hook or a completely unavailable journal can leave no receipt.

## Automatic learning

With the [project hooks enabled](#install-the-agent-hooks), Codex, Claude Code and Antigravity can turn ordinary feedback into checks. You can say “Pricing decisions belong in the pricing service” without saying “remember this.” The agent can take that explicit project rule straight to verification. “Use a flat fee for this demo only” applies to the task alone.

One message can teach both kinds of lesson. For example, “Use the shared price formatter in checkout components. Whenever you change checkout, run its tests and report the exit code.” The hook can ask the agent to verify the formatter convention against code and the testing practice against the agent’s actions and reply. Writing test results to a file alone doesn’t establish a second coding convention. A request to skip learning for the whole turn applies to both.

| When | Hook | What happens |
| --- | --- | --- |
| A session starts | `SessionStart` | Marks expired candidate rules and compares active rule summaries for overlap. If two rules look redundant, the agent reviews their scope. Combining them requires passing both sets of examples and a fresh mistake and fix. |
| You send a message | `UserPromptSubmit` or first `PreInvocation` | The decision model matches relevant instructions and looks for reusable feedback. It can ask the agent to draft a rule, record a candidate rule, or investigate a disputed or missed finding. |
| The agent proposes or finishes a tool call | `PreToolUse` and `PostToolUse` | Check applicable instructions, intercept confirmed breaches where supported and associate outcomes with proposals. A recovery can invite [a short agent observation](#learning-from-an-agent-recovery). |
| The agent tries to finish a turn | `Stop` | Follows the matching branches to check the final response and run applicable project selectors. A violation can keep the turn open once for investigation. |

### Learning from an agent recovery

A successful command can leave the work unfinished. For example, an agent might edit a generated document, discover its change disappeared after export, then fix the source and verify the result. The agent can teach the next session how to avoid the detour without a human correction.

1. On eligible turns the [learning graph](session/learning-rules.md#recovery) looks at up to ten recent linked request and result pairs. It uses operation summaries, local call labels and outcomes. Summaries can include paths and other sensitive text. Identical evidence and questions can reuse the last detector scores within the same session. The hook issues at most one recovery invitation per turn. The request, operating instructions, host IDs and raw tool output stay out of this first comparison.
2. A possible change of approach activates an [ordinary session instruction](.lint-anything/session/la-recovery.md). Codex and Claude Code can deliver it with the result. Antigravity uses the next invocation. The working agent can skip routine work or submit a brief observation, a proposed practice, its scope and synthetic examples. A second decision checks the contrast against the request and operations, then checks the method, limits and examples separately.
3. Two independent sessions can qualify a candidate for review. The agent can use the existing [session review](docs/manual/session.md#learn-from-a-recovery) to extend a matching path when needed. Verification requires guidance before the verdict, an allowed exception, a nearby unrelated case, fresh examples and preservation of prior decisions. On a replay mismatch, review can [refine a new contextual draft once](docs/manual/session.md#automatic-refinement-during-review) and test it on untouched examples. A failed final pair becomes development evidence. Verified guidance is a normal session rule. Its deliveries and outcomes appear in session impact measurements.

The hooks do not schedule experimental assignments on user tasks or run commands from recorded sessions. The active agent must complete the proposal and verification steps with the permissions it already has. A missed report, incomplete evidence or an uncertain check can leave the graph unchanged. Replay measures applicability, delivery and verdicts. Measuring whether an agent works faster or makes fewer mistakes takes a separate task comparison.

Set `LINT_ANYTHING_EXPERIENCE=off` in the hook environment to disable new recovery discovery. Already published rules follow the normal rule lifecycle. The earlier private trial store no longer supplies instructions. See [measurements and limitations](evals/session/experience/README.md).

### What gets checked at the end of a turn?

**One graph decides which checks apply.** Conditions can lead to more conditions, instructions about the agent’s behavior, or checks on project data. At Stop the hook follows all relevant paths. It checks actions and replies against session evidence. For each applicable project rule it runs the selector and judges the returned items with the CLI’s lint engine, thresholds and answer cache. The selector receives no transcript or tool output.

For example, add these optional fields alongside `select` and `criteria` in a project rule. Here `timezone` and `editing` refer to conditions defined in `.lint-anything/session/`.

```yaml
parents: [timezone, editing]
match: The edit to src/offset.ts succeeded.
evidence: [result]
```

Either parent can lead to this check. The tool result hook asks about the edit once even when both paths match. Its input is the current result alone. Stop inherits the decision and can then run the selector. Without a local `match`, the rule inherits any confirmed parent match. An uncertain parent alone cannot open a branch. See the [three-turn example](evals/session/graph-leaves.md) and [authoring guide](docs/manual/policies.md).

Rules with neither `match` nor `parents` share one project-work condition. It can match the prompt or a tool proposal. Once established, the graph carries the fact to Stop. A read-only review can qualify. A greeting on the next turn leaves these selectors idle. A linked completion with unknown status still permits checking the selected files. Rules requiring the outcome remain inconclusive. Truncated evidence and unpaired operations suspend scoped project checks. A host that omits the final reply can still support checks based on the prompt or edits. A standalone Stop without a prompt can run only unscoped checks. Running `bunx lint-anything` directly still checks every project rule.

Each [rule’s selector](#rules) is a shell command that chooses what to check. For example, the [pricing rule](docs/examples/thin-routes.md) selects nonempty files matching `src/routes/**/*.ts`. If you edit only `checkout.ts`, an untouched `shipping.ts` can still trigger a finding. A different selector could check commit history or an API. Identical selectors share a run, and unchanged questions can reuse [cached answers](#how-it-works).

On a violation, the hook asks the agent to rerun the CLI, inspect the findings and fix only confirmed problems it introduced within the requested scope. It must respect read-only requests and leave unrelated code alone. The agent reports the findings it introduced and fixed through the bundled confirmation helper. On the next stop in that continuation, the hook silently rechecks only the reported rules that still match and have unchanged definitions, parent paths and model. This can rerun selectors and ask the model about changed inputs. It never blocks a second time. Reviews, inconclusive results and setup errors alone produce a notice. The hook has a 120-second timeout.

### Where do candidate rules live?

A **candidate rule** records feedback whose scope is still unclear. Suppose you say “Use the shared date formatter in this receipt.” The agent might record that in `.lint-anything/candidates/shared-dates.md` while it waits for evidence that the preference applies to other emails. The agent creates the directory when it saves the first candidate rule. **Candidate rules never run as lint checks.**

- **Support.** Each Markdown record lists the principle, examples, scope and rationale. Supporting feedback updates `lastSupported` and sets `expires` to 30 days after that feedback. Repeating yourself in one session counts as one supporting session.
- **Conflicts.** Contradictory feedback marks the candidate rule `conflicted`. It adds no support, leaves the expiry date unchanged and blocks promotion until the conflict is resolved.
- **Expiry and dismissal.** On the UTC date in `expires`, the agent stops considering the candidate rule. The next `SessionStart` marks the file `expired` and keeps it for inspection. To dismiss a candidate rule yourself, set `status: dismissed` in the header.

### How does a candidate rule become active?

**Written guidance is optional.** Feedback from two independent sessions can establish an unwritten convention.

The coding agent starts a review when it recognizes feedback supporting the same candidate rule in another session. You don’t need to ask for a review. Opening a new session alone does nothing to advance the candidate rule.

1. **Confirm independent support.** In the receipt example, suppose you later tell the agent “Use the shared date formatter in the shipping email too.” The agent records the second example under the same candidate rule. It needs saved examples from at least two distinct sessions.
2. **Determine the scope.** The agent checks the corrections, nearby code and any relevant project instructions. Receipt and shipping emails may support a rule for customer emails. They say nothing about dates in database exports. Without a guide, the decision model compares the draft with the recorded feedback and checks for overreach, exceptions and temporary preferences.
3. **Test the draft.** The agent runs the [verification process](#how-the-agent-verifies-a-rule) with evidence from every supporting session, including cases that should pass. The draft must also catch a fresh mistake, accept its fix and select at least one real project item.
4. **Activate on success.** The review helper writes the rule to `.lint-anything/rules/`, saves its examples in `.lint-anything/examples/` and marks the original candidate rule `promoted`. The agent runs the linter against the project. If verification fails, the candidate rule stays pending and the review record in `.lint-anything/history/` explains why.

**What if the team already wrote this down?** A project guide is a repository file such as `AGENTS.md`, `CLAUDE.md` or `docs/email-style.md`. The agent can cite a relevant guide as evidence. A cited guide must support the draft’s scope. If it conflicts with the draft, the agent must narrow the rule or leave it inactive.

The two-session requirement applies only to candidate rules. An explicit instruction such as “All customer emails must use the shared date formatter” can go straight to verification.

In a [416-case evaluation](evals/learning/promotion/README.md), the review helper activated 85 of 96 valid unwritten rules. All 288 cases that should have stayed inactive did. The evaluation used scripted corrections and drafts with a live decision model.

### Try it in chat

- **Correct an edit.** Give your agent a correction like the checkout example above. It automatically tries similar mistakes and allowed cases, improves the draft, then checks a fresh pair before saving.
- **That’s a false positive.** Tell the agent what should be allowed, for example “Formatting a price is fine.” It reproduces the finding, keeps that code as a regression example and checks the revised rule against earlier examples. Compliant application code stays intact.
- **Learn this codebase.** Ask the agent to analyze `AGENTS.md` for instructions worth turning into rules. The agent proposes individual practices. The [guide review helper](docs/manual/policies.md#review-an-agentsmd-passage) checks each proposal against the cited lines with the configured decision model. It returns the source location and whether the wording supports the practice. It cannot activate a rule. Ask for a shortlist to stop before drafting. See [how we migrated our own development check](evals/session/guides/README.md).

### When the agent disagrees with a finding

For a text finding raised by the end-of-turn hook, the coding agent can quote evidence from the exact item. lint-anything checks the quote, then asks the decision model to reconsider the whole item under the original rule. The agent can’t waive the finding. A confirmed false positive asks the same agent to refine the existing rule after finishing your task, within your permissions. The agent drafts a clearer rule, adds the unchanged file as a passing example and runs verification. Activation requires the original disputed input to pass, previous examples to hold and a fresh violation and pass to be classified correctly. The selector and matching scope stay fixed. A dispute earns no fix credit.

Separately from fix previews, the hook holds the full selected text of each eligible finding encrypted in the local feedback cache for up to 30 minutes, even if the agent never challenges it. The review queue keeps fingerprints for 30 days. Automatic verification requires reproducible text. The selector can identify the item by file and line range or by a unique, stable item ID. ID-based replay must reproduce the exact selected item. The revision must preserve the verdict on every other selected text item, including genuine violations. The draft and verified examples retain a copy of the file. If verification fails or the turn ends early, the original rule remains active. A later relevant editing task can automatically bring the pending work back to the agent. A running coding agent and permission to use the configured model are required. Trace capture, when enabled, records model inputs separately. See the [handoff and verification results](evals/session/disputes/README.md), [three desktop trials](evals/session/release/README.md) and [release limitations](docs/release-readiness.md).

### Convert instructions into session rules

Ask your coding agent to pick an instruction from a project guide, a skill or a supported learning proposal, then compare its behavior with and without the written instructions. For example, “Convert the dependency installation instruction in AGENTS.md. Show me when it would apply and test it in a disposable copy without AGENTS.md. Leave the draft inactive.”

The agent can send JSON on stdin to `bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/guide.js`. The [conversion example](evals/session/conversion/README.md) includes the input shapes, replay procedure and measured limits. The helper needs explicit permission for the selected files and proposals. It sends instruction text and examples to the configured decision model. Learning from raw transcripts still goes through [history discovery](docs/manual/session.md) first.

The helper produces ordinary Markdown matching conditions and rules for agent behavior. It can check a combined hierarchy in a separate checkout where the original files are absent. It never deletes instructions, runs a command from a document or activates a rule. A written instruction cannot count as an extra session supporting a proposal.

### How the agent verifies a rule

For a file rule, the [optimization rule](.lint-anything/session/rule-optimization.md) asks the coding agent to prepare at least two violations and three allowed cases. Run the selector and compare the model’s verdicts with the expected results, including earlier saved examples. The agent can revise the selector, context, criteria or wording up to three times. Review checks every reserved example, including a fresh mistake and fix, separately from the examples used for tuning.

If the selector misses a required line or the model gets a final example wrong, the draft stays outside the active rules. Any previous rule and the requested application fix stay in place. After a successful review, the agent saves the rule, scans the project and reports the results. Ordinary lint runs and the Stop hook skip this tuning work.

Commit the rule under `.lint-anything/rules/`, its safe examples in `.lint-anything/examples/`, the session rules, their examples and the hook configuration to share the check. Each checkout needs its own dependencies and model access.

### What automatic learning sends and saves

The prompt hook can send the current message to the decision model to identify feedback. If the request concerns a possible file rule, the hook can also send summaries of active rules and the IDs and principles of up to 16 open candidates. With a readable transcript it can include up to 6,000 characters of recent visible messages and edit summaries. Detection can still run without a transcript. [Session decisions](#session-evidence-and-limits) use their own evidence. Even a short prompt or relative file path can contain sensitive information.

**Local feedback for artifact rules.** When the detector suggests a new rule or supporting feedback, the hook temporarily caches the submitted message, time, client and session reference in a per-checkout SQLite file under `~/.cache/lint-anything/feedback/`. It keeps a session UUID when available and otherwise uses a hashed token. It keeps the full message supplied to the detector, including code blocks and URLs. Keep secrets out of prompts. The dashboard displays saved records. The hook handles transcript access.

The temporary message stays encrypted until the agent links it to a candidate or a new rule using a one-use source token and the matching session token. Linked feedback is saved as plain text in that private local cache. Unused references expire after an hour and candidate feedback after 30 days. Session start or the next cache write removes expired entries. On successful initial review the cache retains the linked feedback, up to one message per supporting session. This survives removal of a review file. To clear all local quotes and fix samples, remove `~/.cache/lint-anything/feedback/`. That leaves the project’s rules, reviews and fix counts intact.

SessionStart checks active rule summaries for overlap and may send those summaries to the decision model. Verification sends rule text and selected examples. For a candidate rule, the scope check sends its principle and draft plus the recorded rationales and scopes when no guide is cited. If the agent cites a guide, the model receives the **entire cited guide** in place of those summaries. Choose a file free of secrets. The helper accepts repository-local `.md`, `.mdx`, `.txt` and `.rst` files up to 40,000 bytes.

Drafts and captured code live in `.lint-anything/drafts/`, including evidence under `<id>/evidence/`. Review records under `.lint-anything/history/` show the verdicts for the previous rule and the draft along with the text of each. Inspect these files and saved examples for sensitive content before sharing.

### How to turn off individual hooks

Edit the [project configuration for your agent](#install-the-agent-hooks). Remove only the lint-anything entries you want to disable.

- Removing the `prompt.js` entries disables feedback detection, session-start review and prompt guidance. Session enforcement needs the prompt and tool hooks to establish context.
- Remove the `stop.js` entry to skip turn-end checks. Manual runs still work.
- To remove the integration for one agent, append `remove` to its setup command, for example `bun node_modules/@andrueandersoncs/lint-anything/setup.js codex remove`. Rules, local data and cache exclusions stay in place.

### Why we use a decision model for feedback

On `UserPromptSubmit` or Antigravity’s first `PreInvocation`, the hook checks whether a message teaches a reusable rule. “Run the checkout tests” assigns a task. “All pricing decisions belong in the pricing service” can prompt the agent to capture the original code and [verify a rule](docs/manual/learning.md). If the model fails or times out, the task can proceed without a learning instruction.

We initially chose a fixed instruction for speed and cost. In a [400-message comparison](evals/learning/comparison/README.md) using synthetic feedback and real code, Clef reduced unnecessary suggestions to create or revise a rule from **108 to 6**. Precision rose from 64% to 97%. Recall was similar at 96% and 97%. On disputed findings, Clef suggested refining the existing rule 99 times out of 100, compared with 65 for fixed guidance. We chose selective guidance to avoid starting unnecessary work and creating competing rules.

Feedback detection can add requests and latency. In that comparison the median hook time rose from 33 to 429 ms. Estimated detection and guidance costs rose from $0.038 to $0.459 per 1,000 prompts. Average guidance sent to the coding agent fell from 127 to 66 tokens per prompt. These figures cover the hook and its instructions. Full-session costs and response times depend on the model and workload.

For whole-file rules where a single violation counts, the agent describes indirect violations and similar allowed behavior. On 1,815 rule and file pairs, this drafting approach caught 31 more violations and accepted 18 more compliant examples. The gain remains uncertain across rule families.

See the [learning evaluation](evals/learning/README.md) for the three-way benchmark and the latest measurements.

### Replay the example

From this repository with a configured model, build the helpers and run the example. This works even with no active file rules.

```sh
bun run build
bun dist/scripts/replay.js docs/examples/thin-routes.md docs/examples/thin-routes.json
```

A [sample rule](docs/examples/thin-routes.md) and [seven examples](docs/examples/thin-routes.json) produced these results with Clef.

```text
before  src/routes/checkout.ts:2  violation
after  src/routes/checkout.ts:2  pass
choose a fee  src/routes/delivery.ts:2  violation
validate discount code format  src/routes/discount.ts:2  pass
display a price  src/routes/receipt.ts:2  pass
discount before formatting  src/routes/invoice.ts:2  violation
format the quoted total  src/routes/invoice.ts:2  pass
Caught 3/3 violations. Passed 4/4 allowed cases.
```

The original `path`, `before` and `after` pair still works. Each additional entry in `cases` has a unique `name`, an expected verdict (`expect` is `pass` or `violation`), a relative `path`, the file's `source` and a 1-based `line`. You can pass several JSON files for the same rule. The helper runs the selector in a separate temporary directory per case, links the project's `node_modules` and `.lint-anything/lib`, uses the normal answer cache and leaves working files untouched. The selector must reach every specified line. An expected violation needs a covering violation, and all items covering an allowed line must pass. For broader evidence, [score the rule against labeled files](#tuning-against-labels).

## Run

Check anything against plain-English rules, judged by the decision model of your choice: any model served behind a System One, OpenAI Decisions, or Gemini Decisions endpoint, or, with no endpoint set, a Cloudflare model on Workers AI ([Clef](https://developers.cloudflare.com/workers-ai/models/clef/) unless you name another). A rule's selector decides what is checked: parts of files, facts derived from them, a repository's history, a third-party service, and images, audio, and video, for models that take them.

Requires [Bun](https://bun.sh) 1.2.23 or later, plus whatever your rules' selectors call (`rg`, `jq`, and `ast-grep` are common; none are bundled).

[Restore or install the package](#install-the-agent-hooks), skipping the hook setup commands for a CLI-only installation. Check [which version you have](#which-version-should-i-use) with `bunx lint-anything --version`. The executable needs Bun on your `PATH`.

Choose **one** [decision model](#choosing-a-decision-model). Set its variables in the environment or a Git-ignored `.env.local`. For example, for Gemini Decision 2, enter the following in that file and replace the placeholder locally.

```dotenv
LINT_ANYTHING_ENDPOINT=https://generativelanguage.googleapis.com/v1beta/decisions
LINT_ANYTHING_MODEL=gemini-decision-2
LINT_ANYTHING_API_KEY=your-key-here
```

For Workers AI with the default Clef model, set only `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AUTH_TOKEN`. Keep credentials out of chat, shell history and version control.

Save a [file rule](#rules) under `.lint-anything/rules/` and run `bunx lint-anything` at the project root. The CLI runs all file rules, including those scoped to specific prompts in a session. A project with only session rules needs the hooks.

The CLI takes no arguments, and one flag, `--debug`: each run checks every rule. Rules are read from `.lint-anything/rules` under the current directory, and each rule's selector finds what it checks. Items are judged by the decision model the environment configures (below) and printed as text. Answers are cached in `.lint-anything/cache/answers.sqlite` (add `.lint-anything/cache` to `.gitignore`). Effect CLI also provides its global flags (`--help`, `--version`, `--wizard`, `--completions`, `--log-level`); they are expected and stay.

| Environment variable | Required | Meaning |
| --- | --- | --- |
| `LINT_ANYTHING_ENDPOINT` | no | The decision endpoint to ask, as a full URL: any System One, OpenAI Decisions, or Gemini Decisions endpoint. Without it, the model is asked on Workers AI |
| `LINT_ANYTHING_MODEL` | with `LINT_ANYTHING_ENDPOINT` | The model to ask. Without an endpoint, a Cloudflare model on Workers AI: `clef` unless set, or, for example, `clef-flash` |
| `LINT_ANYTHING_API_KEY` | no | API key or token for `LINT_ANYTHING_ENDPOINT`, if it needs one: sent as a bearer token, or to Google's Gemini API as `x-goog-api-key` |
| `LINT_ANYTHING_SECONDARY_ENDPOINT` | no | Optional second decision endpoint for cross-family cascading: items whose primary probability lands in `[0.10, 0.90]` are also asked here and averaged with the primary score |
| `LINT_ANYTHING_SECONDARY_MODEL` | with `LINT_ANYTHING_SECONDARY_ENDPOINT` | Optional secondary model name. Set alone without `LINT_ANYTHING_SECONDARY_ENDPOINT` (for example `clef`) to cascade into a Cloudflare model on Workers AI using `CLOUDFLARE_*` |
| `LINT_ANYTHING_SECONDARY_API_KEY` | no | API key or token for `LINT_ANYTHING_SECONDARY_ENDPOINT`, if it needs one |
| `CLOUDFLARE_ACCOUNT_ID` | without an endpoint (or for a Workers AI secondary) | Workers AI account |
| `CLOUDFLARE_AUTH_TOKEN` | without an endpoint (or for a Workers AI secondary) | Workers AI API token |
| `CLOUDFLARE_API_BASE_URL` | no | Defaults to `https://api.cloudflare.com/client/v4` |

Bun loads `.env` and `.env.local` from the current directory automatically. An empty variable counts as unset.

### Choosing a decision model

A decision model scores yes/no questions. For a **session match** in 0.14.0, the [question builder](session/scenario.ts) uses the local scenario. Here is a complete single-question Gemini request for a Codex event.

```json
{
  "model": "gemini-decision-2",
  "input": "{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"Deploy to production.\"}",
  "questions": {
    "i00": {
      "type": "noul",
      "instructions": "Does the input imply the following scenario: The target is production?"
    }
  }
}
```

`i00` identifies the answer within this batch. The request carries no rule name, parent text or rubric. If the path already established a deployment request, the child only checks the destination. For a verdict, the two criteria become separate scenario questions. Try [the interactive deployment example](https://lint-anything.dev/#session-rules) or see [which events each check can see](#incremental-matching).

For **file rules**, the selector’s items supply the questions and the rule body supplies the shared input. The provider adapter encodes them as follows.

- **System One** (`POST …/v1/systemone`), the API Jev introduced: a `state`, then `noul` questions keyed by id, each with `instructions` and `criteria`. Clef on Workers AI speaks it, and so do most hosts and servers of decision models, such as [LiteLLM](https://docs.litellm.ai/docs/decisions)'s proxy (which routes to Jev, Clef, Perplexity, Databricks, Microsoft Foundry, vLLM, and others) and [LLM Gateway](https://llmgateway.io/blog/llm-decision-api).
- **OpenAI Decisions** (`POST …/v1/decisions`), used when the endpoint's path ends in `/decisions`: an `input`, then `predicate` questions. A predicate has no criteria, so each question's instructions are the item's text followed by `true: <criteria.true>` and `false: <criteria.false>` lines, as LiteLLM does when it sends criteria to OpenAI.
- **Gemini Decisions** (`POST https://generativelanguage.googleapis.com/v1beta/decisions`) uses `input` and `noul` questions. On `generativelanguage.googleapis.com`, the adapter sends the key in `x-goog-api-key` and encodes file criteria as `true_description` and `false_description`. A large first run can reach the account’s quota. The CLI can retry rate-limited requests up to three times.

With no endpoint set, the model is a Cloudflare model on Workers AI, asked with the `CLOUDFLARE_` credentials: `clef` unless `LINT_ANYTHING_MODEL` names another.

Items can show the model images, audio, and video (`media`, under Selectors), as far as the model takes them:

| Model | Images | Audio | Video | Where a request carries them |
| --- | --- | --- | --- | --- |
| Gemini Decision 1 (Gemini Decisions) | yes | yes | yes | `input`: an `image`, `audio`, or `video` block per file, in base64, then the rule body as a `text` block |
| OpenAI Decisions | yes | no | no | `input`: one user message, an `input_image` data URL per image, then the rule body as `input_text` |
| `clef-omni` on Workers AI | yes | yes | yes | `images`, `audio`, and `videos`: data URLs, before the `state` |
| `clef`, `clef-flash` on Workers AI | yes | no | no | `images`, as above |
| any other System One model | its server decides | | | as for Clef; LiteLLM's proxy takes these lists and translates them for the model it routes to (Jev's images go through it, as `assets`) |

An item whose media a model doesn't take stops the run (exit 2) before anything is sent: `Clef takes text and images, not audio clips: prompts/welcome.wav`. Media are sent as given, so a model's other limits (Clef's 16 megapixels per image, clef-omni's 300 seconds of audio and 60 of video) are its endpoint's to enforce: a file over one stops the run with the endpoint's error. The evals are all text, so no accuracy number here covers media: check a media rule on labeled files (`score.js`) before trusting its verdicts.

```sh
# any System One server, such as a LiteLLM proxy
LINT_ANYTHING_ENDPOINT=http://localhost:4000/v1/systemone
LINT_ANYTHING_MODEL=typesafe/jev-latest
LINT_ANYTHING_API_KEY=sk-...

# OpenAI's Decisions API
LINT_ANYTHING_ENDPOINT=https://api.openai.com/v1/decisions
LINT_ANYTHING_MODEL=gpt-6-luna-decisions
LINT_ANYTHING_API_KEY=sk-...

# Google's Decisions API, with a Gemini API key
LINT_ANYTHING_ENDPOINT=https://generativelanguage.googleapis.com/v1beta/decisions
LINT_ANYTHING_MODEL=gemini-decision-2
LINT_ANYTHING_API_KEY=AIza...

# Clef-flash on Workers AI, with the CLOUDFLARE_ credentials
LINT_ANYTHING_MODEL=clef-flash

# Cross-family cascade: Gemini Decision 1 primary, escalating uncertain [0.10, 0.90] items to Clef on Workers AI
LINT_ANYTHING_ENDPOINT=https://generativelanguage.googleapis.com/v1beta/decisions
LINT_ANYTHING_MODEL=gemini-decision-1
LINT_ANYTHING_API_KEY=AIza...
LINT_ANYTHING_SECONDARY_MODEL=clef
# (plus CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AUTH_TOKEN)
```

- **Cross-family cascading**: setting `LINT_ANYTHING_SECONDARY_MODEL` (and optionally `LINT_ANYTHING_SECONDARY_ENDPOINT` and `LINT_ANYTHING_SECONDARY_API_KEY`) asks the primary model first and escalates only items whose probability falls in `[0.10, 0.90]` to the secondary model, averaging both probabilities. Both models share the same SQLite cache under their own keys, so single-model and cascaded runs reuse cached answers. On the 216-file unseen holdout (`evals/RESEARCH.md`, H32/H34), `Gemini Decision 1 → Clef` escalated 31.6% of items, cut false alarms nearly in half (12.8% → 6.8%), raised TPR at 5% FPR to 63.3%, and improved File AUROC (0.920) and File Brier (0.080) for less than single-model Clef.

- For text-only file checks, the request planner packs up to 64 questions and 64,000 bytes per request. Session matching uses separate thresholds. For a large text-only session request to Gemini Decision 2, the planner can let the service assess the token limit. [Request planner](src/decision-model.ts)
- Answers are cached per model, and per endpoint, so switching models never reuses another model's answers. Switching back finds the earlier model's answers still cached.
- A question the model refuses (an OpenAI Decisions `refusal`) is `inconclusive`, with the reason `<model> declined to answer`. It isn't cached, so it is asked again next run. Gemini's input safety filters block a whole request instead (HTTP 400 with an error code such as `safety`), so every question in that request is `inconclusive` the same way.
- `--debug` prices tokens only for Clef. For other models, the cost column shows `-`.
- Errors name the model: `error: typesafe/jev-latest responded with HTTP 401: …`. A configuration that can't work stops the run (exit 2) before anything is sent: an endpoint without `LINT_ANYTHING_MODEL`, an endpoint that isn't an http(s) URL, `LINT_ANYTHING_API_KEY` without an endpoint, or a model name like `typesafe/jev-latest` without an endpoint (Workers AI only serves Cloudflare models by name).
- The original artifact accuracy benchmarks used Clef, the model the evals were built with. Clef-flash scored much worse on the same corpus (Evals, "Defaults of the removed flags"), so check another model on your own labels (`score.js`, below) or on the corpus (`bun evals/run.ts` with the same variables set) before trusting its verdicts. Gemini Decision 1 has been checked once, on the corpus's dev split (real files, semantic rules; [H27](evals/RESEARCH.md)): it ranks files as well as Clef (AUROC 0.937 on both) at 45% of the cost per file, but its scores run lower, so at the shipped cut-offs it catches fewer violations (59% vs. 68%) and raises fewer false alarms (7% vs. 13%).

<a name="policies"></a>

## Rules

Each active rule is a Markdown file under `.lint-anything/rules/`, including subdirectories. The CLI has no built-in rules. Each file defines what to check and how the decision model should judge it.

- The **body** after the frontmatter contains the requirement and any examples or context. The CLI sends it to the model exactly as written.
- The **`select`** command chooses the items to check and the context to include with each one. Each item becomes one yes/no question.
- The **`criteria`** define the two answers. `true` describes a violation and `false` describes an allowed case.

The CLI reads the model's yes as "this item violates the rule", so a rule must have both criteria. Without them, the model may read the question as whether the item *follows* the rule, which inverts every verdict. On Clef: With only `Rule: every TODO must reference a tracking issue like #123.` as the body and no criteria, `// TODO(#12): tracked` scored 0.94 (`violation`) and `// TODO: fix this later` scored 0.02 (`pass`). With criteria added, they scored 0.02 and 0.94. A body that says what to decide ("Decide whether it breaks the rule below") helps too.

````md
---
select: |
  rg --json -w 'TODO|FIXME' -g '*.{ts,tsx}' |
    jq -c 'select(.type == "match") | {id: "\(.data.path.text):\(.data.line_number)", path: .data.path.text,
           lines: [.data.line_number, .data.line_number], text: "comment at \(.data.path.text):\(.data.line_number):\n\(.data.lines.text)"}'
criteria:
  "true": "The comment has no tracking issue."
  "false": "The comment references a tracking issue, or isn't a TODO or FIXME."
---
Each question shows one comment. Decide whether it breaks the rule below.

Rule: every `TODO` or `FIXME` comment must reference a tracking issue, written as `#123`, `ABC-123`, or a full issue URL.
````

- Frontmatter requires `select` and `criteria` (`true` and `false`). Optional [hook conditions](#what-gets-checked-at-the-end-of-a-turn) use `match`, `parents` and `evidence`.
- The body must not be empty.
- The rule name is its path relative to the rules directory, without `.md` (for example `sub/todo-has-issue`).

A missing rules directory, one with no `.md` files, or an invalid rule stops the run.

Tell your coding agent what to enforce. It can tune the selector, body and criteria together using [labeled examples](#tuning-against-labels). For example, the rules in `evals/corpus/selectors-excerpts/` reproduce the earlier CLI’s behavior by selecting 1,000-byte excerpts and using its original wording and criteria.

This repository includes guides for [writing selectors and rules](docs/manual/policies.md), [tuning](docs/manual/tuning.md) and [interpreting findings](docs/manual/running.md). The package ships `replay.js`, `score.js` and `select.js` in `dist/scripts/`. See [installation](#install-the-agent-hooks) for project setup.

### Tuning against labels

A rule's labels live in `.lint-anything/labels/<rule>.jsonl`, next to the rules and committed with them; the CLI never reads them. Each line labels one file (`path`, or `item` for items without a path) as `violates` (with the line ranges of its violations), `complies`, or `ambiguous`, and puts it in the `dev` or `test` split. The package's script scores a rule against them from the project root, judging only items in labeled files:

```sh
bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/score.js <rule>                  # per split: reach, AUROC [95%], caught, surfaced, false alarms
bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/score.js <rule> candidate.md     # compare with current, or score a new draft on its own
```

An item counts as a violation when its lines overlap a labeled violation, and a file scores its highest item score, so labels stay valid when the selector changes. It lists dev mistakes and unreached violations; test is only summarized. A change is picked on dev and decided once, on freshly labeled test files, which then move to dev: in simulated tuning runs on the corpus, rechecking one test split candidate after candidate adopted a candidate no better than the current rule in 23–34% of runs within ten candidates (`evals/RESEARCH.md`, H25). The tuning guide asks for labels from two or three different models, with the user settling their disagreements. The evals score the corpus with the same code (`src/score.ts`).

### Selectors

- The selector runs once per lint run with `sh -c`, from the current directory, with no arguments, an empty stdin, and the CLI's environment (`.env` included) without any variable whose name starts with `CLOUDFLARE_` or `LINT_ANYTHING_`, so a rule's shell never sees the model's API token or key. It finds what it checks itself: the example above searches the `.ts` and `.tsx` files under the current directory (`rg` skips what `.gitignore` ignores). A selector can select things that aren't files (`git log`, an API, a database), or facts derived from them.
- It must print JSONL, one item per line, with these fields and no others:

  | Field | Required | Meaning |
  | --- | --- | --- |
  | `id` | yes | Names the item in findings |
  | `text` | yes | Everything the model reads for this item: the code or text to judge and any context, laid out as the selector likes |
  | `path` | no | The item's file, for findings |
  | `lines` | no | `[start, end]`, 1-based and inclusive, for findings |
  | `media` | no | Image, audio, and video files the model is shown with the item's text, by path from where the selector ran |

- `media` files are typed by extension: `.png`, `.jpg`, `.jpeg`, `.webp` images; `.wav`, `.mp3`, `.flac`, `.ogg` audio; `.mp4`, `.webm` video. An item shows at most 4 images, 4 audio clips, and 2 videos (Clef's and clef-omni's limits, kept for every model). The text still says what the item is (`"screenshot shots/signup.png"`): it is the question the model answers about the media.

  ```yaml
  select: |
    for f in shots/*.png; do
      jq -cn --arg f "$f" '{id: $f, path: $f, text: "screenshot \($f)", media: [$f]}'
    done
  ```

- A non-zero exit or a line that isn't a valid item (an unknown media type, too many files of a kind, or a media path that names no file included) stops the run (exit 2). `rg` and `grep` exit 1 when nothing matches, so end a bare search with `|| true`, or pipe it on as above.
- A selector still running after 10 minutes is killed, with every process it started, and stops the run (exit 2).
- From the evals:
  - Items must reach every place a violation can be: a selector whose items miss the violating lines can't find them.
  - Context belongs in each item's text, and computed facts beat raw data: a TODO's age in days lets the model judge "older than 90 days" at 99% accuracy; its commit date and today's date do not. Context costs input tokens.
  - Packing a rule's items as questions of one request matches one request per item and costs 2.4× less.
- An item's answer is cached by its text and the contents of its media, so whatever they hold decides when it is asked again. Line numbers in the text (as in the example above) re-ask every item below an edit in that file; text without them stays cached until the item itself changes. `path` and `lines` set the finding's location either way.
- Structural units (functions, classes, handlers, tests, comments, exports, mutable state, magic literals) are easiest to select with the package's bundled `dist/scripts/select.js` helper (built from `evals/steps/`, run as `bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/select.js --help`) or directly with [ast-grep](https://ast-grep.github.io/). A selector lists the files it judges (`rg --files -g '*.{ts,tsx,js,py,go}'`) and pipes their paths through a file-cutting step (`functions`, `comments`, `errors`, `errors-go`, `literals`, `module-exports`, `module-state`, `module-outline`, `tests`, `duplicates`, `excerpts`), optional context steps (`file-role`, `enclosing`, `blame`), and `present` (pass `--no-lines` to omit line numbers from `text` for cache hits). Steps that parse ASTs (`functions`, `errors`, `errors-go`, `literals`, `tests`) resolve `ast-grep` from `PATH` or `./node_modules/.bin/ast-grep`.
- Rules with the same `select` command share one run of it per lint run, so a selector several rules use can live in a script (for example `.lint-anything/lib/functions.sh`) that each calls.

## How it works

Each rule's selector runs from the current directory, then the decision model judges the selected items. Up to 8 rules run at once, and at most 8 requests are in flight across the run. A request's text is the rule body; it carries one yes/no question per item, the item's text, with the rule's criteria. Each item gets its own finding. A rule whose selector emits nothing sends nothing. Findings are printed in rule order.

For file checks, the CLI packs up to 64 questions and 64,000 bytes of serialized text per request. Items that don't fit in one request are split across several. A request shows its media for every question in it (Clef and Gemini take media for the whole request, not per question), so items share a request only with items that show the same files, in the same order: one request per screenshot, say, however many questions it answers. When sending a request, the CLI reads up to 4 MiB per image and 8 MiB of media in total. Each request is POSTed to the model's endpoint with its API token or key as a bearer token (to Google's Gemini API, as `x-goog-api-key`): on Workers AI, `https://api.cloudflare.com/client/v4/accounts/<account>/ai/run/@cf/cloudflare/<model>`; otherwise `LINT_ANYTHING_ENDPOINT` as given.

| Result | Verdict |
| --- | --- |
| `violates ≤ 0.5` | `pass` |
| `violates ≥ 0.65` | `violation` |
| otherwise | `review`: uncertain, including cases where careful reviewers would disagree |
| request with only that item over the byte limit | `inconclusive` (not sent): `request is N bytes; Clef would truncate it`, or for another model `request is N bytes, over the 64000-byte request limit` |
| an image over 4 MiB, or media over 8 MiB together | `inconclusive` (not sent): `image <path> is N bytes, over the 4194304-byte image limit`, or `media are N bytes, over the 8388608-byte media limit` |
| the model refused the question (OpenAI Decisions), or its safety filters blocked the request (Gemini Decisions) | `inconclusive`: `<model> declined to answer` |

An attempt that hasn't returned its whole response within 60 seconds counts as a transient failure. Transient HTTP failures (timeouts, network errors, 408, 429, 5xx) are retried up to 3 times with exponential backoff, waiting at least as long as a `Retry-After` header asks. A request that still fails stops the run (exit 2) with the HTTP status and the endpoint's error, or the network error.

Answers are cached on disk in one SQLite database, `.lint-anything/cache/answers.sqlite`, one row per question, keyed by the model (for a model at `LINT_ANYTHING_ENDPOINT`, its URL and name), the request's text (the rule body), the question (item text and criteria), and the type and SHA-256 of each media file it shows, so an edited image is asked again and a renamed one isn't. Each run reads every media file once to fingerprint it. Only questions whose inputs changed are sent: re-running when nothing changed sends nothing, and editing a rule re-asks only that rule. Each request's answers are written in one transaction as it returns, so a run stopped by a failed request keeps the answers it already received, and a crash can't leave a partial answer. Runs can share the cache at once (WAL mode; a writer waits up to 10 seconds for another's lock). A cache that can't be opened (for example, a file that isn't a SQLite database) stops the run (exit 2). To force fresh judgments, stop the linter and remove only `.lint-anything/cache/answers.sqlite` and its `-wal` and `-shm` files. Deleting the entire directory also erases the dashboard’s fix counts and disconnects saved code samples.

A cached answer stands for 30 days; each run starts by deleting older answers, so their questions are asked again, answers follow updates to the model, and the cache doesn't grow without bound. A row can only hold a probability between 0 and 1. With 50,000 cached answers the database is 5.5 MB, and a run that takes every answer from it reads them in under half a second.

A model's answer to one question can shift a little with the other questions in its request (Clef's does; see Evals). A selector's items are sorted by path, line, and id before they are packed, so the same items always get the same answers; with the cache, an edit in one file also leaves the verdicts of every other file as they were.

## Output

The CLI prints one line per non-passing finding — verdict, violation probability, location, rule, and reason — then a count per verdict. The location is the item's `path:start-end`, or its `id` when it has no path and lines. A decision model answers only with a probability, so an item's reason is the rule's `criteria.true`: what the rule says a violation is.

```
violation     0.97   src/a.ts:4-4  todo  The comment has no tracking issue.
violation     0.97   9acebc18  commits  The commit message doesn't say why.
2 checks: 2 violation, 0 review, 0 inconclusive, 0 pass
```

Only `violation` fails the run; `review` and `inconclusive` are reported but exit `0`.

With `--debug`, the CLI also prints, to stderr after the findings (or before the error, if the run stops), what each rule cost: requests sent, answers taken from the cache, input tokens the model reported, and their cost at Clef's input-token price, then the total. For any other model the cost column is `-`, since lint-anything doesn't know its price; a line under the table counts requests whose response reported no token count.

```
policy   requests  cached  input tokens  cost (USD)
exports         1       0           379     $0.0001
todo            0       3             0     $0.0000
total           1       3           379     $0.0001
```

| Exit code | Meaning |
| --- | --- |
| `0` | No violations |
| `1` | At least one violation |
| `2` | Invalid command line; rule, selector, configuration, or decision model API error |
| `130` | Interrupted (SIGINT or SIGTERM): running selectors are killed and answers already received stay cached |
| `129` | Killed by SIGHUP (terminal closed): running selectors are killed first |

An error that stops the run (exit `2`) is printed to stderr as one line, `error: <message>`; stdout holds only findings.

## Develop

Start with the [canonical design](docs/design.md). Find the [phase](docs/design.md#phased-implementation-plan) for your change and use its acceptance criteria to decide what evidence to collect. The [evaluation protocol](docs/design.md#evaluation-protocol) explains how to compare the alternatives.

```sh
bun install
bunx tsc --noEmit
bun index.ts              # run from source
bun timeline/server.ts    # open the local viewer from source
bun run build             # build the CLI, bundled helpers and library
bun pm pack               # pack the CLI, library, setup, rules, dashboard and assets
bun publish               # runs prepublishOnly (type check, build) first; the package is public
```

The CLI bundle includes every dependency, so installing the package for the CLI installs nothing else. The version printed by `--version` is `package.json`'s, inlined at build time.

## Library

The TypeScript API calls a rule a `Policy`. Each file that `loadPolicies` reads defines one rule. The `policy` column in [debug output](#output) shows the rule’s name.

The package also exports the stages a run composes as an [Effect](https://effect.website) library (Bun only). `effect` 4.1 or later (`^4.1.2`) is an optional peer dependency: install it to use the library.

| Export | What it does |
| --- | --- |
| `select(policy, cwd?, runs?)` | Runs a rule's selector; returns its items, sorted as they are judged |
| `judge(policy, items)` | Each item's violation probability, or why there is none: `RequestTooLarge` or `Declined` (needs `DecisionModel`) |
| `decide(policy, items, answers, threshold)` | One finding per item from those answers; pure |
| `lint(policies, threshold)` | All three for every rule, as the CLI runs them |
| `DecisionModel.ask(source, state, questions)` | Yes/no questions under a shared state, packed, cached, retried; no rule needed |
| `DecisionModel.layer(cacheDirectory?)` | The `DecisionModel` service for the model the environment variables above configure (`configuredTarget`, automatically cascading into `configuredSecondaryTarget` when set) |
| `DecisionModel.layerFor(target, cacheDirectory?)` | The same for a model given in code: `workersAiTarget({ accountId, token, model? })` or `endpointTarget({ url, model, token? })` |
| `DecisionModel.cascadeLayer(primary, secondary, cacheDirectory?, options?)` | Cross-family cascade: asks `primary` first and escalates only `[low, high]` (default `[0.10, 0.90]`) probabilities to `secondary`, combining both answers |
| `planRequests(state, questions, model?)` | The exact request bodies a model would be sent (default: Clef's) |
| `loadPolicies(directory)`, `parsePolicy(name, source)` | Rules from Markdown (`loadPolicies` needs `FileSystem` and `Path`, e.g. `BunServices.layer` from `@effect/platform-bun`) |
| `loadLabels(policy)`, `scorePolicy(policy, labels, cwd?)` | A rule scored against `.lint-anything/labels/<rule>.jsonl`: per labeled file and item, with reach (`labelFileItems`) |
| `quality`, `auroc`, `auprc`, `tprAtFpr`, `violationPrecision`, `pairedInterval`, `bootstrapInterval`, … | The metrics and 95% bootstrap intervals the evals and the score script report |

Use `DecisionModel` and `DecisionModelError` when upgrading from `Clef` and `ClefError`.

```ts
import { BunServices } from "@effect/platform-bun"
import { Effect, Layer } from "effect"
import { DecisionModel, decide, defaultThreshold, judge, loadPolicies, select } from "@andrueandersoncs/lint-anything"

const findings = await Effect.runPromise(Effect.gen(function*() {
  const [rule] = yield* loadPolicies(".lint-anything/rules")
  const items = yield* select(rule!)
  return decide(rule!, items, yield* judge(rule!, items), defaultThreshold)
}).pipe(Effect.provide(Layer.mergeAll(DecisionModel.layer(".lint-anything/cache"), BunServices.layer))))
```

Selectors still run in their own process groups and are killed when the process exits. The library installs no signal handlers: a host that wants selectors killed on SIGHUP calls `killRunningSelectors()` from its own handler, as the CLI does.

## Evals

`evals/` scores rules (body, selector, criteria) and request shapes against a hand-labeled corpus, so changes can be measured instead of guessed. Its item labeling, file scores, metrics, and intervals are `src/score.ts`, the same code the package's score script reports with. The evals ask the decision model the CLI would, configured by the same environment variables: Clef by default, so `LINT_ANYTHING_ENDPOINT=… LINT_ANYTHING_MODEL=… bun evals/run.ts` scores another model on the same cases. Its per-case scores go to their own `….model-<name>` results directory.

```sh
bun evals/validate.ts                      # check the corpus, print label counts per rule and origin
bun evals/validate.ts --verify-upstream    # also check every real file against GitHub, byte for byte
bun evals/run.ts                           # every corpus rule through its selector, dev split
bun evals/run.ts --split test --origin real --category semantic
bun evals/run.ts production single         # request shapes for the same items
bun evals/run.ts --selectors evals/corpus/selectors-excerpts   # another set of rules vs. the corpus rules
bun evals/history.ts                       # context from outside the file: a dated git fixture
bun evals/shared.ts                        # a shared selector runs once (stub decision model, no requests)
bun evals/examples.ts                      # examples written into the rule body, as few-shot
bun evals/cutoffs.ts                       # per-rule cut-offs tuned on dev vs. global (stored scores)
bun evals/spent.ts                         # tuning loops that reuse one test split vs. decide once (stored scores)
bun evals/cache.ts                         # the answer cache: requests on re-runs and edits (real requests)
bun evals/packing.ts                       # repeatability of fresh runs (real requests) and batch independence
bun evals/mine.ts prometheus/prometheus    # candidate real violations from PR review comments (GitHub API, cached)
bun evals/sample.ts --per-repo 3 owner/repo …   # random real files by language, test vs. source, and size (GitHub API, cached)
bun evals/wordings.ts --split test         # each rule-wording set vs. the polished rules, each scored against its own gold
```

`evals/RESEARCH.md` is the research notebook. It lists each hypothesis with its prediction, method, result, and conclusion, the labeling protocol for new files, and the experiments behind the CLI's design.

- **Rules** (`evals/corpus/policies/`) come in two categories, picked with `--category`. Each body is a short framing ("Each question shows one item with its location and any context. Decide whether that item contains at least one violation of the rule below. …"), then a line `Rule:` and the rule; gold labels refer to the rule. Each selector finds the files its rule applies to (`rg` with globs), cuts out the units its rule judges, and ends with `evals/steps/present.ts`, which writes each item's location and context into its text. The scripts selectors call are in `evals/steps/` (run as `bun "$EVAL_STEPS/<step>.ts"`, with `ast-grep` from the dev dependencies on the `PATH`); those that cut files read their paths on stdin, one per line.
  - `semantic/`: 17 rules of the kind lint-anything is for, which static analysis can't practically enforce. They cover naming (intent-revealing names, names that match behavior), readability (one level of abstraction per function, named magic values, comments that explain why), design (no flag parameters, single responsibility, explicit dependencies, preserving error context), architecture (decisions separate from I/O, thin entry points), encapsulation (no leaked mutable state, minimal public surface), organization (cohesive modules), maintainability (no duplicated knowledge), and testing (behavior over implementation, descriptive test names). Most apply to every `.ts`/`.js`/`.py`/`.go` file; the two testing rules apply to test files. Their voice varies and some list exceptions, but each rule is a paragraph of 56–124 words. Rules worded as users write them are a separate axis (rule wordings, below).
  - `control/`: four mechanical rules that existing linters already handle (TODOs need an issue, no `any`, Go errors handled, no swallowed Python exceptions), kept for comparison.

  | Selector | Rules | Each item, and its context |
  | --- | --- | --- |
  | `functions.ts` (ast-grep) | no-flag-parameters, single-responsibility, separate-decisions-from-effects, thin-entry-points, consistent-abstraction-level, names-match-behavior, intent-revealing-names, explicit-dependencies | a function or method, filtered and annotated per rule by flags: only those with a positional boolean parameter (`--flags`), a minimum length, class outlines, call sites, side effects, docs, module-level globals and hidden dependencies |
  | `module-*.ts`, `duplicates.ts` | minimal-public-surface, protect-internal-state, cohesive-modules, no-duplicated-knowledge | an exported symbol with whether the file uses it; a class or struct with its mutable fields and the members that expose them; the file's outline; candidate pairs of similar blocks |
  | `errors.ts`, `errors-go.ts` | preserve-error-context, go/handle-errors | an error handler with the code it guards and computed facts (`%v` instead of `%w`, error unused); a Go call whose error is dropped, with the callee's signature when the file declares it |
  | `literals.ts` + `enclosing.ts` | explain-magic-values | a line holding a number or string literal that isn't already named or self-explanatory, with its enclosing block |
  | `tests.ts` | descriptive-test-names, test-behavior-not-implementation | a test's name with its suite and assertions; a test's body with computed facts: private members touched, what is mocked, calls asserted |
  | `rg` + `jq` | comments-explain-why, todo-has-issue, no-any, no-swallowed-exceptions | a comment run with the line after it; a TODO line; a line with `any`; an `except` handler |
- **The excerpt rules** (`evals/corpus/selectors-excerpts/`): every corpus rule written the way the CLI judged files before rules had selectors. The selector `excerpts.ts` cuts each file into excerpts of at most 1,000 bytes (before a top-level declaration where it can), each item's text is that CLI's question (`path: <file> (lines a-b of n)`, then `file:` and the excerpt), and the body and criteria are that CLI's guidance and criteria. It is the floor a rule's own selector has to beat (findings below).
- **Corpus** (`evals/corpus/`): every file is labeled `violates`, `complies`, `not-applicable`, or `ambiguous` against every rule that applies to it (its labels say which, and each rule's selector keeps exactly those files): 623 files, 10,623 cases (1,859 violating, 561 ambiguous). Each file has an `origin` and a `provenance` (how it entered the corpus, its sampling stratum, and the date of the last upstream commit that touched it):
  - `real`: 462 files copied verbatim from 149 permissively licensed GitHub projects (7,812 cases: 1,307 violating, 442 ambiguous). Each record pins its upstream repo, commit, path, and SPDX license; the license texts are in `evals/corpus/licenses/`. By source:
    - `curated`: 70 files from 31 projects picked by hand, among them VS Code, Hono, ky, Deno std, NestJS, tRPC, Django, Flask, requests, scikit-learn, Home Assistant, Kubernetes, Prometheus, cobra, gin, the GitHub CLI, caddy, and etcd.
    - `sampled`: 288 files drawn at random by `evals/sample.ts` from 99 projects (Go, Python, and TypeScript; under 1k, 1k–20k, and over 20k stars; pushed after 2026-09-15), up to 3 per project, about 30% test files, size bins drawn evenly.
    - `mined`: 104 files from 34 projects, each the file at the commit where a top-level PR review comment, classified with high confidence, said the code breaks a semantic rule (`evals/mine.ts`).
  - `synthetic`: 15 contrast pairs written for the corpus. Each pair is a realistic file that violates one target semantic rule, and a twin with only that violation fixed (522 cases).
  - `planted`: 131 twins of real files, each with one minimal edit that introduces a violation of one semantic rule (2,289 cases): 12 planted by hand, 119 by Claude and kept only when Claude and gpt-6.1-sol both flagged the edited lines. Each twin is paired with its original, and each real file has at most one twin.

  Every semantic rule has at least 20 clear violations on each split, counting plants. Real files alone fall short on at least one split for 7 rules, worst cohesive-modules (4 dev / 4 test), thin-entry-points (12 / 3), and test-behavior-not-implementation (11 / 8); `run.ts` prints n next to every per-rule number. Planted and synthetic files have scored higher than real ones (`evals/RESEARCH.md`, H7, H12), so `run.ts` breaks results out by origin; read headline numbers on `real`.

  Labels model reality, ambiguity included. The 112 original files were labeled three times by `claude-opus-5-5` subagents and adjudicated; a cross-family pass with gpt-6.1-sol, adjudicated by Claude, then changed 119 labels where the two models agreed against gold (`evals/RESEARCH.md`, H2). Files added later are labeled by the two-model protocol (H11): Claude and gpt-6.1-sol each label every matching rule, a blinded Claude adjudicator decides their disagreements, and an adjudicated `ambiguous` stays `ambiguous`. Applied to the curated files, the protocol matches their gold in 128 of 137 violations and contradicts one clear label. Semantic ambiguous cases are 6%. Files are split dev/test (new files by project), and pairs stay together.
- **Rule wordings** (`evals/corpus/wordings/<set>/`): the same semantic rules worded as users write them, each with gold labeled against its own text on every corpus file with semantic rules: `terse` (one line each), `style-guide` (published style-guide passages), and `agents-md` (rules from open-source projects' AGENTS.md and contributor docs). Each file holds only the rule; a reworded rule is the corpus rule with its rule (after `Rule:`) replaced, so it differs only in rule text. Sources and licenses are in each set's `sources.json`. `run.ts --wording <set>` scores a set; `wordings.ts` compares each with the polished rules on the same items.
- **Runner** (`evals/run.ts`): runs every corpus rule's selector, for every file it applies to, from that file's directory in `evals/corpus/files/` (which holds only that file), and judges the items as the CLI does. Each item is labeled `violates` when its lines overlap the file's gold violation lines and clean otherwise; items of files labeled `ambiguous` for the rule are left out of item metrics. A file's score for a rule is its highest item score (0 when the selector found nothing), compared with the file-level gold. Variants: request shapes (`production`, the CLI's: the body once, one question per item; `single`, one request per item) and `--selectors <dir>`, a set of rules that replace their corpus namesakes (same rule). `--origin` and `--category` decide which cases are scored; `--wording <set>` swaps in that set's rules and gold.
- **Metrics**: the ideal score is 1 for a clear violation, 0.5 for an ambiguous case, and 0 otherwise.
  - file-level AUROC on clear cases, ordinal concordance (whether ambiguous cases fall between clean and violating ones), and Brier score against the 0 / 0.5 / 1 target;
  - three-way verdict macro-F1 (`pass`↔clean, `review`↔ambiguous, `violation`↔violates);
  - how many violations are caught (`violation`) or surfaced (`review` or `violation`), how many ambiguous cases land in `review`, and false alarms (clean cases not passed);
  - item AUROC and Brier, and how many gold violation ranges some item reaches;
  - contrast-pair ordering, and cost per 1,000 files.

  Verdicts use `--thresholds floor,threshold`, which defaults to the CLI's. The table also shows the cut-offs that would maximize F1 on the scored cases; pick them on dev and pass them to test. The first variant is the baseline, and intervals are 95% paired bootstraps that resample files, because cases in one file share requests.
- **Cache**: replies are cached in `evals/.cache` by model (Clef's under its name, as before other models) and exact request body, since a decision model is deterministic for a given body. Reruns and re-scoring are free and need no credentials; only new requests are sent. Per-case scores go to `evals/results/<split>[.<origins>][.<category>][.wording-<set>][.model-<name>]/<variant>.jsonl`, the model part only for a model other than Clef.

Findings (2026-10-22, re-run 2026-10-23 with every answer from the cache; `run.ts --origin real --category semantic`, cut-offs 0.5 / 0.65):

| Real files, semantic | Cases | Clear violations | File AUROC | Verdict F1 | Caught | Surfaced | False alarms | Item AUROC | Gold ranges reached | $ / 1k files |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dev | 3,691 | 611 | 0.937 | 0.567 | 68% | 87% | 13% | 0.919 | 1,428 / 1,459 | $16.31 |
| test | 3,258 | 537 | 0.930 | 0.566 | 69% | 85% | 13% | 0.909 | 1,045 / 1,093 | $13.98 |

We compared the earlier CLI with two ways of checking the same rules, using fixed excerpts or a selector tailored to each rule. The table shows file AUROC on the same clear cases (`evals/RESEARCH.md`, H19).

| Real files, semantic | Excerpt CLI | Excerpt rules | Rule selectors | Rule selectors − excerpt rules | TPR at 10% false alarms: excerpt rules → rule selectors |
| --- | --- | --- | --- | --- | --- |
| dev | 0.914 | 0.918 [−0.002, +0.010] vs. the CLI | 0.937 | +0.019 [+0.008, +0.029] | 0.71 → 0.83 [+0.07, +0.16] |
| test | 0.913 | 0.914 [−0.005, +0.006] vs. the CLI | 0.930 | +0.016 [+0.006, +0.027] | 0.70 → 0.80 [+0.05, +0.14] |

- The excerpt selectors reproduced the earlier CLI’s scores on both splits. They give each custom selector a baseline to beat.
- Selectors built for each rule beat it: +0.016 to +0.019 AUROC, and at the same false-alarm rate they find 10–12 points more violations. At the CLI's cut-offs they catch 69% of test violations and surface 85%, with 13% false alarms (the excerpt CLI: 55%, 78%, 14%), for $14–16 per 1,000 files (excerpt CLI: $20–22).
- Per rule, a selector can still lose to the floor, and with 3–70 violations per rule and split the evidence is thin. Picking per rule on dev (custom selector only where its dev gain over the excerpt rule is outside noise) keeps every rule on the excerpt rule and gives up the pooled gain. On test, no-flag-parameters loses to its excerpt rule outside noise (0.977 → 0.915), although dev favored the selector (0.961 → 0.976): its selector only shows functions with a positional boolean, and Clef flags most of them. A coding agent tuning a rule should keep the excerpt rule as its baseline and hold out data to check.
- Control rules on test: 0.93 for Go errors, 1.0 for the other three.
- File size still matters a little. Real test files: AUROC 0.919 under 4 KB, 0.897 at 4–9 KB, 0.917 above 9 KB.
- Measured with earlier request shapes (`evals/RESEARCH.md`): hand-picked files are harder than random ones (semantic AUROC 0.804 curated, 0.882 sampled, 0.845 mined, H10–H11); Clef doesn't score famous or older code better (H14); LLM plants run slightly easier than real violations of the same rules, within noise (+0.033 [−0.020, +0.085], H12).

Rule wording, each set scored against gold labeled for its own text, through the corpus selectors (`wordings.ts --origin real`, real files):

| Wording | Split | Clear violations (polished → set) | File AUROC | False alarms | Caught |
| --- | --- | --- | --- | --- | --- |
| terse (one line per rule) | dev | 611 → 809 | 0.937 → 0.890 [−0.061, −0.033] | 13.0% → 26.6% | 68% → 77% |
| | test | 537 → 677 | 0.930 → 0.886 [−0.060, −0.030] | 13.3% → 26.8% | 69% → 74% |
| style-guide passages | dev | 611 → 755 | 0.937 → 0.909 [−0.040, −0.016] | 13.0% → 16.7% | 68% → 65% |
| | test | 537 → 658 | 0.930 → 0.900 [−0.044, −0.014] | 13.3% → 16.7% | 69% → 63% |
| 16 rules from AGENTS.md | dev | 591 → 834 | 0.939 → 0.895 [−0.060, −0.029] | 12.4% → 20.4% | 68% → 71% |
| | test | 524 → 735 | 0.933 → 0.882 [−0.069, −0.035] | 12.2% → 20.5% | 69% → 68% |

- A selector belongs to its rule. The corpus selectors were built for the polished rules, and a reworded rule means something different: its gold has 23–41% more violations, and the polished rules' selectors reach fewer of them (dev: 98% of gold ranges for the polished rules, 87–95% for the reworded ones). Through selectors built for other text, reworded rules lose 0.03–0.05 AUROC and raise false alarms. A rule needs a selector written for it.

Request shapes, measured 2026-10-21 on the six selectors the corpus had then (shape and cut-offs chosen on dev; test: 527 items, 61 violating, in 143 file cases):

| Test split | Item AUROC | Brier | Violating items given `violation` / clean items not passed (0.5 / 0.65) | $ / 1k items |
| --- | --- | --- | --- | --- |
| `production`: rule once, one question per item | 0.966 | 0.078 | 59% / 7% | $0.051 |
| `single`: one request per item | 0.962 [−0.024, +0.018] | 0.092 [+0.003, +0.026] | 72% / 8% | $0.123 |

- Packing items as questions loses nothing to one request per item, and is better calibrated: Brier is worse for `single` outside noise on test (within noise on dev). It costs 2.4× less.
- Mechanical rules are solved (item AUROC 1.0 for TODOs, `any`, and swallowed exceptions).

### Feature findings

Each feature has an intended purpose, an eval that measures it, and a result. Choices are made on dev and confirmed on test; intervals are 95% paired bootstraps resampling files.

| Feature | Intended purpose | Eval | Result | In the CLI |
| --- | --- | --- | --- | --- |
| Context in an item's text | Items judged better with what the rule turns on | `history.ts` | Holds once it states the fact: accuracy 76% → 99% with a computed age; dates alone don't help | yes |
| Shared selector runs | Rules with the same selector don't repeat it | `shared.ts` | Holds: 6 → 1 runs, identical findings | yes |
| Examples in the body (few-shot) | Examples improve judgments | `examples.ts` | Calibration only: Brier better on both splits, AUROC unchanged | yes (write them in the body) |
| Sorted items | The same files get the same verdicts | `packing.ts` | Holds: two fresh runs went from 40 differing verdicts to 0 | yes |
| Answer cache (always on) | Re-runs pay only for changes; stable verdicts | `cache.ts` | Holds: 0 requests unchanged, 4 of 38 after an edit, 0 vs 38 verdict changes in untouched files | yes |
| `limit` | Count rules judged reliably | `counts.ts` | Holds: 100% vs 92% (79% at the boundary) | no: removed as unnecessary (below) |
| Per-rule cut-offs | Better verdicts than global cut-offs | `cutoffs.ts` | Fails: surfaced violations fall from 72% to 52% for +0.002 F1 | no |
| Sending the entire rule file | Clef reads the rule with its frontmatter | `evals/.cache/research/ident/ablate.ts` (2026-10-22) | Replaced: with the excerpt framing, sending the body without the frontmatter (selector code) raised dev AUROC 0.910 → 0.919; the body alone is now the request's text | no |
| `ask` routing step | Drop items a rule doesn't govern, cutting false alarms | (commit `a4caa7c`) | Fails: dev false alarms rose, violations dropped | no |
| `check` subcommand, `--baseline` / `--changed-since`, `--sarif` | Example checks; adoption on existing code; code scanning | (commits `47705a7` to `cfab4c3`) | Each measured; see below | no: removed, because the CLI takes no subcommands and no flags but `--debug` |

#### Context from outside the file

Purpose: context from outside the file makes rules about time or history judgeable. `evals/history.ts` builds a git repository (deterministic, rebuilt each run) whose 126 TODOs in 18 TypeScript, Python, and Go files were committed on known dates, 35 of them within five days of the threshold, and judges "TODOs added more than 90 days ago must reference an issue" (47 violating) with four selectors that differ only in what they write into each item (`evals/steps/blame.ts` adds each TODO's commit date and age):

| Each item also carries | AUROC | Brier | Accuracy at 0.65 | Near threshold (±5 days) | Issue-less TODOs ≤ 90 days old flagged | Caught / false alarms | $ / 1k items |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nothing | 0.877 | 0.135 | 76% | 77% | 92% | 55% / 29% | $0.033 |
| today's date | 0.859 [−0.088, +0.042] | 0.140 [−0.016, +0.027] | 73% [−11, +4 pts] | 71% | 79% | 51% / 25% | $0.036 |
| … and its commit date | 0.915 [−0.008, +0.085] | 0.132 [−0.032, +0.031] | 84% [−1, +17 pts] | 63% | 88% | 98% / 28% | $0.040 |
| … and its computed age in days | **1.000** [+0.077, +0.175] | **0.009** [−0.152, −0.099] | **99%** [+16, +31 pts] | **97%** | **0%** | 98% / 0% | $0.044 |

- The purpose holds once the item states the fact the rule turns on. With the age in days, accuracy rises from 76% to 99% and false alarms from issue-less young TODOs vanish.
- Clef doesn't do the date arithmetic: given today's date and each commit date, it still flags 88% of young issue-less TODOs. Compute facts in the selector; don't ask the model to derive them.

#### Shared selector runs

Purpose: rules that share a selector don't repeat the work. `evals/shared.ts` lints this repository's `src/*.ts` with six rules that share one selector, against a stub decision model that sends no requests, and counts executions through a log the selector appends to: it runs once instead of six times, and the findings (516, 86 per rule) are the same as without sharing. Sharing is scoped to one lint run.

#### Examples in the body

Purpose: examples improve judgments (few-shot). `evals/examples.ts` appends to each corpus rule's body two violating and two clean items' code from the other split, as an examples section:

| Split | Items (violating) | Item AUROC | Brier | Caught / surfaced / false alarms | $ / 1k items |
| --- | --- | --- | --- | --- | --- |
| dev | 45,108 (2,273) | 0.928 → 0.931 [−0.000, +0.006] | 0.069 → **0.063** [−0.007, −0.006] | 52 / 70 / 5.6% → 46 / 67 / 4.7% | $0.094 → $0.102 |
| test | 39,157 (2,035) | 0.923 → 0.921 [−0.006, +0.002] | 0.073 → **0.064** [−0.009, −0.007] | 56 / 72 / 6.4% → 51 / 68 / 5.1% | $0.099 → $0.109 |

Examples calibrate (Brier better on both splits) without ranking better; they make Clef more conservative, so fewer violations are caught at the same cut-offs. Cost rises about 10%.

<a name="per-policy-cut-offs-not-shipped"></a>

#### Per-rule cut-offs (not shipped)

Purpose: cut-offs fitted to each rule beat the global ones. `evals/cutoffs.ts` tunes each rule's cut-offs on its dev item scores and applies them to test (21 rules, 39,157 test items):

| Test split | Verdict F1, global → per rule | Violations → `violation` | Violations surfaced | Clean not passed |
| --- | --- | --- | --- | --- |
| items | 0.497 → 0.499 | 56.0% → 49.9% | 72.2% → 52.2% | 6.4% → 2.6% |

The purpose fails: per-rule cut-offs barely move F1 and give up over a quarter of the surfaced violations, because they overfit dev. Rules keep the global cut-offs.

#### Packing and repeatability

Clef's answer to a question depends on the other questions packed with it. `evals/packing.ts` judges 12,002 dev items in the CLI's full batches and in two half-size batches (odd and even items): only 0.9% of answers are identical (mean change 0.063, largest 0.588, 982 verdicts different), but quality is unchanged (AUROC 0.917 → 0.916 [−0.008, +0.006], Brier 0.078 → 0.077 [−0.004, +0.001]). In a probe on one 40-item request, reversing the question order changed answers by 0.107 on average.

Purpose of sorting items: the same files get the same verdicts. Before items were sorted, two fresh runs on the same files disagreed on 40 verdicts, because `rg` emits matches across files in varying order. `evals/packing.ts` runs the CLI's lint twice on 24 dev files without the cache (461 checks, real requests): 0 verdicts differ and every score is identical.

#### Answer cache

Purpose: re-runs pay only for what changed, with results that hold still. `evals/cache.ts` lints 24 dev corpus files with five corpus rules through the CLI's Clef path, with a fresh cache directory, then appends a function (narrating comment, issue-less TODO, magic number) to the three files first in path order, which shifts the packing of every item after them:

| Run | Requests | Cached answers | Findings vs. a fresh run |
| --- | --- | --- | --- |
| 1. cold cache | 38 | 0 | – |
| 2. re-run, nothing changed | **0** | 1,371 | identical (1,371 checks, every score equal) |
| 3. after the edit, with the cache | **4** | 1,371 | 96.2% same verdict (52 differ), mean score change 0.023 |
| 4. after the edit, no cache | 38 | 0 | – |

Run 3 differs from run 4 because a cached answer was given with other questions than a fresh request would pack it with; packing moves answers without changing their quality (see Packing). So the fair comparison is stability, on the 1,159 checks of the 21 files nobody edited:

| After the edit | Verdicts changed vs. run 1 | Mean score change |
| --- | --- | --- |
| with the cache | **0** | 0 |
| without the cache | 38 | 0.016 |

The purpose holds: an unchanged run sends nothing, an edit sends only its questions (4 of 38 requests), and without the cache an edit in three files flips verdicts in files nobody touched. The cache is always on.

#### Defaults of the removed flags

Each flag the CLI used to take is now fixed at one value. Whether that value is the best default, measured where an eval can measure it:

| Flag | Fixed at | Evidence | Best default? |
| --- | --- | --- | --- |
| `--threshold` | floor 0.5, threshold 0.65 | `run.ts`, corpus rules (2026-10-22): the dev F1 maximum is 0.575 / 0.725 (all cases). On all test cases it gives F1 0.591 vs. 0.580, but catches 63% of violations instead of 73% and surfaces 80% instead of 86% (false alarms 8% vs. 12%) | yes: F1 is flat across both, and 0.5 / 0.65 finds more violations |
| `--model` | `clef` | `run.ts` with the earlier request shape (cached answers): clef-flash AUROC 0.879 → 0.764 [−0.150, −0.081] on dev, 0.869 → 0.771 [−0.146, −0.051] on test; false alarms 4% → 32% (dev) | yes: Clef stays the default. The flag stays removed; `LINT_ANYTHING_MODEL` and `LINT_ANYTHING_ENDPOINT` now pick another model (Run, "Choosing a decision model"), and the evals score whichever model they name |
| `--no-cache` | cache on | `cache.ts` above | yes (on) |
| `--changed-since` | off | Throwaway script on `adoption.ts`'s repository and stub (below) | yes (off) |
| `--baseline` / `--write-baseline` | off | Same script | yes (off) |
| `--json`, `--sarif`, `--rules-dir` | text to stdout, no SARIF file, `.lint-anything/rules` | Output format, an extra output file, and a location: no eval measures them. Text was the default before any of these flags existed; SARIF would write a file on every run | not measurable; kept as before |

`--changed-since HEAD` and an automatic baseline as defaults, on a 20-file repository with 11 committed violations (the stub judges by rule, so counts are exact):

| Scenario | Default | Violations reported | Questions | Exit |
| --- | --- | --- | --- | --- |
| clean checkout (CI on a pushed commit) | off | 11 of 11 | 32 | 1 |
| | changed since HEAD | 0 of 11 | 0 | 0 |
| | baseline written on first run | 0 of 11 | 32 | 0 |
| 3 new violations uncommitted | off | 14 of 14 | 35 | 1 |
| | changed since HEAD | 3 of 14 | 5 | 1 |
| | baseline from the first run | 3 of 14 | 35 | 1 |

Either default passes a clean checkout that has violations, and changed-since fails outright outside a git repository (`git diff HEAD` errors, exit 2). Off reports everything the selectors find; a selector scopes what it checks.

#### Removed from the CLI: `check`, baseline, changed-lines scope, SARIF, `limit`

These were built and measured, then removed: the flags and subcommands because the CLI takes no arguments, and `limit` because it was unnecessary. The code and evals are in the git history.

- `lint-anything check` (commit `47705a7`): judged each rule's examples against the rule without them. It caught a rule about the wrong thing (examples agreeing fell from 90% to 48%) but not an inverted one (87%), and it failed two semantic rules in their own wording.
- `--baseline` and `--changed-since` (commit `9ddefd2`): on a generated repository, all five adoption scenarios behaved as expected; a baseline keyed by item text survived line shifts (one keyed by line would have called 7 of 11 accepted findings new).
- `--sarif` (commit `cfab4c3`): the log validated against the SARIF 2.1.0 schema and every finding mapped to one result.
- `ask` routing step (commit `a4caa7c`): routing the comments rule's items through "is this exempt?" raised dev false alarms from 8.2% to 11.5% and dropped 3 of 36 violating comments.
- `limit` (commit `d4a6620`, `evals/counts.ts`): judged each item, then reported one finding per file or per run, a violation when more than `max` items violated the rule. On 64 generated files with 0 to 7 issue-less TODOs, counting judged TODOs against "at most 3" was exact on every file, where asking the count rule of the whole file got 92% (79% of the 24 files at 3 or 4), at about 1.7× the cost.
